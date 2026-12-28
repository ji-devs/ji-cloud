// The state of a Drag & Drop module while it is edited: its stickers, its areas, where the items belong, its settings.
//
// Owns: entry/module/drag-drop/edit/src/base/state.rs.
// Consumers: init.ts, actions.ts, main and sidebar. Cases: state.test.ts.
import type {
  AssetId,
  Audio,
  DragDropPlaySettingsHint,
  DragDropPlaySettings,
  Interactive as RawInteractive,
  Item as RawItem,
  ModuleAssist,
  ModuleId,
  TargetArea,
  ThemeId,
  Transform,
} from "../../../../../contract/index";
import { panic, unwrapJi } from "../../../../../lib/crash";
import { isInteractive } from "../../../../../lib/module-body/drag-drop";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import type { DesignExt } from "../../../../groups/design/edit/design-ext";
import { createContinueNext, type ContinueNext } from "../../../../groups/design/edit/kind/base/continue-next";
import type { BaseExt, BaseInitFromRawArgs } from "../../../../shell/edit/entry/strategy";
import type { HistoryState } from "../../../../shell/edit/history/state";
import { createBackgrounds, type Backgrounds } from "../../../../systems/backgrounds/state";
import { ImageTag } from "../../../../systems/image-search/tag";
import { addText, leaveCurrentText, setCurrentTextValue } from "../../../../systems/stickers/actions";
import { createSticker, createStickers, getStickerRaw, replaceAll, stickerToRaw, type AsSticker, type Sticker, type Stickers } from "../../../../systems/stickers/state";
import { createTextEditor, type TextEditor } from "../../../../systems/text/state";
import { createTracesEditState, type TracesEditState } from "../../../../systems/traces/edit/state";
import { dragDropBody, type Mode, type RawData, type Step } from "../../body";
import { DEFAULT_TIME_LIMIT } from "../../config";
import { settings as debugSettings } from "../debug";
import { onItemsChange, onTraceAdded, onTraceChanged, onTraceDeleted } from "./actions";

export interface Base extends BaseExt<Step>, DesignExt {
  readonly history: HistoryState<RawData>;
  readonly step: Pick<Mutable<Step>, "get" | "signal">;
  readonly instructions: Mutable<ModuleAssist>;
  readonly feedback: Mutable<ModuleAssist>;
  readonly continueNextFn: ContinueNext;
  readonly themeId: Mutable<ThemeId>;
  readonly backgrounds: Backgrounds;
  readonly stickers: Stickers<Item>;
  /** Where the items are placed, as the Place tab shows it when it opens. */
  readonly stickerTargets: Mutable<readonly StickerTarget[]>;
  readonly traces: TracesEditState;
  /** The areas an item can be dropped into. */
  readonly targetAreas: Mutable<readonly TargetArea[]>;
  readonly textEditor: TextEditor;
  readonly playSettings: PlaySettings;
  /** The item that the Audio tab is about. */
  readonly dragItemSelectedIndex: Mutable<number | null>;
  /** The Select tab is open: a click makes an item one that can be dragged. */
  readonly choosesItems: Mutable<boolean>;
}

export interface StickerTarget {
  readonly traceIdx: number;
  readonly stickerIdx: number;
  readonly item: Item;
}

export interface PlaySettings {
  readonly hint: Mutable<DragDropPlaySettingsHint>;
  /** Seconds; kept while the limit is off. */
  readonly timeLimit: Mutable<number>;
  readonly hasTimeLimit: Mutable<boolean>;
}

/** A sticker and whether students can drag it. */
export interface Item {
  readonly sticker: Sticker;
  readonly kind: Mutable<ItemKind>;
}

export type ItemKind = "Static" | Interactive;

export interface Interactive {
  readonly audio: Mutable<Audio | null>;
  readonly targetTransform: Mutable<Transform | null>;
}

// ---------- items ----------

export function createInteractive({ audio, target_transform }: RawInteractive): Interactive {
  return { audio: createMutable(audio), targetTransform: createMutable(target_transform) };
}

/** Item::new. */
export function createItem(stickers: Stickers<Item>, raw: RawItem): Item {
  return {
    sticker: createSticker(stickers, raw.sticker),
    kind: createMutable<ItemKind>(isInteractive(raw.kind) ? createInteractive(raw.kind.Interactive) : "Static"),
  };
}

/** Item::to_raw. */
export function itemToRaw(item: Item): RawItem {
  const kind = item.kind.get();
  return {
    sticker: stickerToRaw(item.sticker),
    kind: kind === "Static" ? kind : { Interactive: { audio: kind.audio.get(), target_transform: kind.targetTransform.get() } },
  };
}

/** Item::get_interactive_unchecked. */
export function getInteractiveUnchecked(item: Item): Interactive {
  const kind = item.kind.get();
  return kind === "Static" ? panic("failed to get interactive data!") : kind;
}

/** AsSticker for Item. */
const ITEM_AS_STICKER: AsSticker<Item> = {
  sticker: (item) => item.sticker,
  newFromSticker: (sticker) => ({ sticker, kind: createMutable<ItemKind>("Static") }),
  duplicateWithSticker: (item, sticker) => {
    const { kind } = itemToRaw(item);
    return { sticker, kind: createMutable<ItemKind>(isInteractive(kind) ? createInteractive(kind.Interactive) : "Static") };
  },
};

// ---------- the base ----------

const IMAGE_TAG_PRIORITIES: Readonly<Record<Mode, readonly ImageTag[]>> = {
  SettingTable: [ImageTag.Table],
  Sorting: [ImageTag.DragAndDrop],
  WordBuilder: [ImageTag.Boards, ImageTag.Book],
  SentenceBuilder: [ImageTag.Boards, ImageTag.Book],
  Matching: [ImageTag.DragAndDrop],
  DressUp: [ImageTag.Wardrobe],
  SceneBuilder: [],
};

function createPlaySettings({ hint, time_limit }: DragDropPlaySettings): PlaySettings {
  return {
    hint: createMutable(hint),
    timeLimit: createMutable(time_limit ?? DEFAULT_TIME_LIMIT),
    hasTimeLimit: createMutable(time_limit !== null),
  };
}

/** Base::new. */
export function createBase(args: BaseInitFromRawArgs<RawData, Step>): Base {
  const { history, step, themeId, assetId, moduleId } = args;
  const content = unwrapJi(args.raw.content);

  const textEditor = createTextEditor(themeId.signal, null, {
    onNewText: (value) => addText(stickers, value),
    onChange: (value) => setCurrentTextValue(stickers, value),
    onBlur: () => leaveCurrentText(stickers),
  });

  const stickers: Stickers<Item> = createStickers<Item>(
    textEditor,
    {
      onChange: (items) => {
        const before = savedItems;
        savedItems = items;
        onItemsChange(base, before, items);
      },
    },
    ITEM_AS_STICKER,
  );
  replaceAll(stickers, content.items.map((item) => createItem(stickers, item)));
  /** The items as they were last saved: the targets name them by their place in this list. */
  let savedItems = stickers.list.get();

  // A target of a sticker that is gone is not shown; it stays in the module until the next change of a target.
  const stickerTargets = (content.item_targets ?? []).flatMap(({ sticker_idx, trace_idx, transform }): StickerTarget[] => {
    const sticker = getStickerRaw(stickers, sticker_idx);
    if (sticker === null) return [];
    return [{ stickerIdx: sticker_idx, traceIdx: trace_idx, item: createItem(stickers, { sticker, kind: { Interactive: { audio: null, target_transform: transform } } }) }];
  });

  const base: Base = {
    history,
    step,
    instructions: createMutable(content.instructions),
    feedback: createMutable(content.feedback),
    continueNextFn: createContinueNext(),
    themeId,
    backgrounds: createBackgrounds(content.backgrounds, themeId.signal, {
      onChange: (backgrounds) => modifyContent(history, (raw) => void (raw.backgrounds = backgrounds)),
    }),
    stickers,
    stickerTargets: createMutable<readonly StickerTarget[]>(stickerTargets),
    traces: createTracesEditState(content.target_areas.map((area) => area.trace), debugSettings().drawKind ?? "Regular", {
      onAdd: (trace) => onTraceAdded(base, trace),
      onDelete: (index) => onTraceDeleted(base, index),
      onChange: (index, trace) => onTraceChanged(base, index, trace),
    }),
    targetAreas: createMutable<readonly TargetArea[]>(content.target_areas),
    textEditor,
    playSettings: createPlaySettings(content.play_settings),
    dragItemSelectedIndex: createMutable<number | null>(null),
    choosesItems: createMutable(true),

    allowedStepChange: () => true,
    canContinueNext: () => true,
    continueNext: () => (["Two", "Three", "Four"].includes(step.get()) ? base.continueNextFn.run() : false),
    getAssetId: (): AssetId => assetId,
    getModuleId: (): ModuleId => moduleId,

    getBackgrounds: () => base.backgrounds,
    getTheme: () => themeId,
    setTheme: (theme) => {
      themeId.set(theme);
      history.pushModify((raw) => dragDropBody.setTheme(raw, theme));
    },
    getImageTagPriorities: () => {
      const mode = dragDropBody.mode(history.getCurrent());
      return mode === undefined ? null : IMAGE_TAG_PRIORITIES[mode];
    },
  };
  return base;
}

type Content = NonNullable<RawData["content"]>;

function inContent(modify: (content: Content) => void): (raw: RawData) => void {
  return ({ content }) => {
    if (content !== null) modify(content);
  };
}

/** Changes the module's content, as a step of the history that is also saved. */
export function modifyContent(history: HistoryState<RawData>, modify: (content: Content) => void): void {
  history.pushModify(inContent(modify));
}

/** Changes and saves the content without a step of the history. */
export function saveContent(history: HistoryState<RawData>, modify: (content: Content) => void): void {
  history.saveCurrentModify(inContent(modify));
}

/** selected_item_kind_signal: reactive. A new object for every change, also when the same item is selected again. */
export function selectedItemKind(base: Base): { readonly index: number; readonly kind: ItemKind } | null {
  const index = base.dragItemSelectedIndex.signal();
  const item = index === null ? undefined : base.stickers.list.signal()[index];
  return index === null || item === undefined ? null : { index, kind: item.kind.signal() };
}
