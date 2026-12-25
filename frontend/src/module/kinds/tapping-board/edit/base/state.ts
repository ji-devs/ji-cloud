// The state of a Listen & Learn module while it is edited: its stickers, its areas with their previews, its settings.
//
// Owns: entry/module/tapping-board/edit/src/base/state.rs.
// Consumers: ../state.ts, actions.ts, main and sidebar.
// Cases: state.test.ts.
import type { ModuleAssist, PlaySettingsNext, TappingBoardPlaySettingsHint, ThemeId } from "../../../../../contract/index";
import { unwrapJi } from "../../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import type { DesignExt } from "../../../../groups/design/edit/design-ext";
import { createContinueNext, type ContinueNext } from "../../../../groups/design/edit/kind/base/continue-next";
import type { BaseExt, BaseInitFromRawArgs } from "../../../../shell/edit/entry/strategy";
import type { HistoryState } from "../../../../shell/edit/history/state";
import { createBackgrounds, type Backgrounds } from "../../../../systems/backgrounds/state";
import { ImageTag } from "../../../../systems/image-search/tag";
import { addText, setCurrentTextValue, stopCurrentTextEditing } from "../../../../systems/stickers/actions";
import { createPlainStickers, createSticker, replaceAll, stickerToRaw, type Sticker, type Stickers } from "../../../../systems/stickers/state";
import { createTextEditor, type TextEditor } from "../../../../systems/text/state";
import type { TraceBubbleState } from "../../../../systems/traces/bubble/state";
import { createTracesEditState, type TracesEditState } from "../../../../systems/traces/edit/state";
import { tappingBoardBody, type Mode, type RawData, type Step } from "../../body";
import { settings as debugSettings } from "../debug";
import { onTraceAdded, onTraceChanged, onTraceDeleted } from "./actions";

export interface Base extends BaseExt<Step>, DesignExt {
  readonly history: HistoryState<RawData>;
  readonly step: Pick<Mutable<Step>, "get" | "signal">;
  readonly themeId: Mutable<ThemeId>;
  readonly instructions: Mutable<ModuleAssist>;
  readonly backgrounds: Backgrounds;
  readonly stickers: Stickers<Sticker>;
  readonly traces: TracesEditState;
  /** One for each trace, in the same order. */
  readonly tracesMeta: Mutable<readonly TraceMeta[]>;
  readonly textEditor: TextEditor;
  readonly playSettings: PlaySettings;
  readonly continueNextFn: ContinueNext;
}

export interface PlaySettings {
  readonly hint: Mutable<TappingBoardPlaySettingsHint>;
  readonly next: Mutable<PlaySettingsNext>;
}

export interface TraceMeta {
  /**
   * The preview of the trace, until it ends.
   * Legacy behavior: edit/src/base/state.rs:75-87 (PB-Q-tapping-board-09): it stays when the step is left before its end, and
   * then shows and sounds again when the step is opened again.
   */
  readonly bubble: Mutable<TraceBubbleState | null>;
}

export function createTraceMeta(): TraceMeta {
  return { bubble: createMutable<TraceBubbleState | null>(null) };
}

const IMAGE_TAG_PRIORITIES: Readonly<Record<Mode, readonly ImageTag[]>> = {
  Words: [ImageTag.Boards],
  Images: [],
  Talk: [],
  Read: [ImageTag.Book],
  Scene: [],
  PhotoAlbum: [ImageTag.PhotoAlbum],
  Comic: [ImageTag.Comix],
  Timeline: [ImageTag.Timeline],
  FamilyTree: [ImageTag.PhotoAlbum],
};

/** Base::new. */
export function createBase(args: BaseInitFromRawArgs<RawData, Step>): Base {
  const { history, step, themeId, assetId, moduleId } = args;
  const content = unwrapJi(args.raw.content);

  const textEditor = createTextEditor(themeId.signal, null, {
    onNewText: (value) => addText(stickers, value),
    onChange: (value) => setCurrentTextValue(stickers, value),
    onBlur: () => stopCurrentTextEditing(stickers),
  });

  const stickers: Stickers<Sticker> = createPlainStickers(textEditor, {
    onChange: (list) => modifyContent(history, (raw) => void (raw.base.stickers = list.map(stickerToRaw))),
  });
  replaceAll(stickers, content.base.stickers.map((sticker) => createSticker(stickers, sticker)));

  const base: Base = {
    history,
    step,
    themeId,
    instructions: createMutable(content.base.instructions),
    backgrounds: createBackgrounds(content.base.backgrounds, themeId.signal, {
      onChange: (backgrounds) => modifyContent(history, (raw) => void (raw.base.backgrounds = backgrounds)),
    }),
    stickers,
    traces: createTracesEditState(content.traces, debugSettings().drawKind ?? "Regular", {
      onAdd: (trace) => onTraceAdded(base, trace),
      onDelete: (index) => onTraceDeleted(base, index),
      onChange: (index, trace) => onTraceChanged(base, index, trace),
    }),
    tracesMeta: createMutable<readonly TraceMeta[]>(content.traces.map(createTraceMeta)),
    textEditor,
    playSettings: { hint: createMutable(content.play_settings.hint), next: createMutable(content.play_settings.next) },
    continueNextFn: createContinueNext(),

    allowedStepChange: () => true,
    canContinueNext: () => true,
    continueNext: () => (["Two", "Three", "Four"].includes(step.get()) ? base.continueNextFn.run() : false),
    getAssetId: () => assetId,
    getModuleId: () => moduleId,

    getBackgrounds: () => base.backgrounds,
    getTheme: () => themeId,
    setTheme: (theme) => {
      themeId.set(theme);
      history.pushModify((raw) => tappingBoardBody.setTheme(raw, theme));
    },
    getImageTagPriorities: () => {
      const mode = tappingBoardBody.mode(history.getCurrent());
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
