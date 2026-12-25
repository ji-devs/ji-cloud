// The state of a tracing module while it is edited: its stickers, where its items come from, the items, the stroke tool, the
// open dialogs, and what the board on the stage shows.
//
// Owns: entry/module/tracing/edit/src/base/state.rs.
// Consumers: ../state.ts, actions.ts, strokes.ts, alphabets.ts, main, overlay and sidebar.
// Cases: state.test.ts, actions.test.ts, strokes.test.ts, alphabets.test.ts.
import type { ImageId, ModuleAssist, Selection, ThemeId, TracingAlphabet, TracingAlphabetId, TracingAlphabetSummary } from "../../../../../contract/index";
import { getUser } from "../../../../../lib/auth";
import { unwrapJi } from "../../../../../lib/crash";
import { validateItem } from "../../../../../lib/module-body/tracing/validation";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import type { DesignExt } from "../../../../groups/design/edit/design-ext";
import { createContinueNext, type ContinueNext } from "../../../../groups/design/edit/kind/base/continue-next";
import { assetTheme } from "../../../../shell/edit/entry/choose/state";
import { isPublished } from "../../../../shell/edit/entry/base/actions";
import type { BaseExt, BaseInitFromRawArgs } from "../../../../shell/edit/entry/strategy";
import type { HistoryState } from "../../../../shell/edit/history/state";
import { createBackgrounds, type Backgrounds } from "../../../../systems/backgrounds/state";
import { addText, leaveCurrentText, setCurrentTextValue } from "../../../../systems/stickers/actions";
import { createPlainStickers, createSticker, replaceAll, stickerToRaw, type Sticker, type Stickers } from "../../../../systems/stickers/state";
import { createTextEditor } from "../../../../systems/text/state";
import { tracingBody, type ItemSource, type RawData, type Step, type TraceItem, type TracingContent, type TracingPlaySettings } from "../../body";
import type { BoardInk } from "../../common/board";
import type { Point } from "../../common/geometry";
import { DEFAULT_LANE_WIDTH } from "../../common/items";
import { loadAlphabet, loadAlphabets } from "./alphabets";
import { refreshBoard } from "./strokes";

/** The tabs of the Content step. */
export type ContentTab = "letters" | "numbers" | "shapes" | "upload";

/** ContentTab::for_source */
export function tabForSource(source: ItemSource): ContentTab {
  if (source === "Upload") return "upload";
  if ("SharedAlphabet" in source) return "letters";
  if (source.BuiltIn.set === "Numbers") return "numbers";
  return source.BuiltIn.set === "Shapes" ? "shapes" : "letters";
}

/** The shared alphabet that a source is. */
export function sharedId(source: ItemSource): TracingAlphabetId | undefined {
  return typeof source === "object" && "SharedAlphabet" in source ? source.SharedAlphabet.id : undefined;
}

export type ToolMode = "draw" | "edit";

/** The stroke tool: for uploaded shapes, "Edit stroke order" and the letters of a shared alphabet. */
export interface StrokeTool {
  readonly mode: Mutable<ToolMode>;
  readonly selected: Mutable<number | null>;
  /** The points of the stroke that is being drawn. */
  drawing: Point[];
  /** The stroke that is being drawn, for the board. */
  readonly preview: Mutable<readonly BoardInk[]>;
}

/** Drawing the strokes of a shared alphabet, one letter at a time. */
export interface AlphabetEditor {
  readonly alphabet: Mutable<TracingAlphabet>;
  readonly index: Mutable<number>;
  readonly error: Mutable<string | null>;
}

/** A change that waits for an answer: it takes `itemCount` items away. */
export type PendingChange = { readonly itemCount: number } & ({ readonly source: ItemSource } | { readonly mode: "one" | "range" });

export interface UploadedPicture {
  readonly id: ImageId;
  readonly url: string;
}

export interface AddLanguageState {
  /** In the order they were uploaded. */
  readonly pictures: Mutable<readonly UploadedPicture[]>;
  readonly uploading: Mutable<boolean>;
  readonly saving: Mutable<boolean>;
  readonly error: Mutable<string | null>;
}

export function createAddLanguage(): AddLanguageState {
  return {
    pictures: createMutable<readonly UploadedPicture[]>([]),
    uploading: createMutable(false),
    saving: createMutable(false),
    error: createMutable<string | null>(null),
  };
}

/** The Manage languages dialog, for admins. */
export interface ManageLanguagesState {
  readonly list: Mutable<readonly TracingAlphabetSummary[]>;
  readonly error: Mutable<string | null>;
}

export type Dialog = { readonly kind: "add"; readonly add: AddLanguageState } | { readonly kind: "manage"; readonly manage: ManageLanguagesState };

/** What the board on the stage shows. */
export interface BoardProps {
  readonly strokes: readonly string[];
  readonly laneWidth: number;
  readonly guideImage: string | null;
  readonly guideOutline: string | null;
  readonly label: string;
  readonly handles: readonly (readonly number[])[];
  /** The stroke tool is open: the board takes the drawing. */
  readonly toolOpen: boolean;
  readonly editPoints: boolean;
  /** The highlighted stroke, or -1. */
  readonly highlight: number;
  /** Nothing to show yet. */
  readonly empty: boolean;
}

const EMPTY_BOARD: BoardProps = {
  strokes: [],
  laneWidth: DEFAULT_LANE_WIDTH,
  guideImage: null,
  guideOutline: null,
  label: "",
  handles: [],
  toolOpen: false,
  editPoints: false,
  highlight: -1,
  empty: false,
};

export interface Base extends BaseExt<Step>, DesignExt {
  readonly history: HistoryState<RawData>;
  readonly step: Mutable<Step>;
  readonly stepsCompleted: BaseInitFromRawArgs<RawData, Step>["stepsCompleted"];
  readonly themeId: Mutable<ThemeId>;
  readonly instructions: Mutable<ModuleAssist>;
  readonly feedback: Mutable<ModuleAssist>;
  readonly continueNextFn: ContinueNext;
  readonly backgrounds: Backgrounds;
  readonly stickers: Stickers<Sticker>;
  readonly source: Mutable<ItemSource>;
  readonly selection: Mutable<Selection>;
  readonly items: Mutable<readonly TraceItem[]>;
  readonly current: Mutable<number>;
  readonly playSettings: Mutable<TracingPlaySettings>;
  readonly tab: Mutable<ContentTab>;
  readonly alphabets: Mutable<readonly TracingAlphabetSummary[]>;
  /** The shared alphabet that the source points at, once it is loaded. */
  readonly alphabet: Mutable<TracingAlphabet | null>;
  /** The alphabet of the source could not be read. */
  readonly alphabetFailed: Mutable<boolean>;
  /** The first tap of a range, which set From; the next tap sets To. */
  rangeAnchor: string | null;
  /** "Edit stroke order" is open for a built-in item. */
  readonly editingStrokes: Mutable<boolean>;
  readonly strokeTool: StrokeTool;
  readonly alphabetEditor: Mutable<AlphabetEditor | null>;
  readonly pending: Mutable<PendingChange | null>;
  readonly dialog: Mutable<Dialog | null>;
  readonly board: Mutable<BoardProps>;
  readonly isAdmin: boolean;
  readonly isPublished: boolean;
}

/** Undo and redo make the editor again over the same history: it goes on where the last one was. */
const openBases = new WeakMap<HistoryState<RawData>, Base>();

/** Where the item that was open is now, or the nearest place to it. */
function placeOf(before: Base | undefined, items: readonly TraceItem[]): number {
  if (before === undefined) return 0;
  const [at, open] = [before.current.get(), before.items.get()[before.current.get()]];
  const index = items.findIndex(({ id }) => id === open?.id);
  return index === -1 ? Math.max(Math.min(at, items.length - 1), 0) : index;
}

function canContinue(step: Step, items: readonly TraceItem[]): boolean {
  return step !== "Two" || (items.length > 0 && items.every((item) => validateItem(item).ok));
}

/** Base::new. */
export function createBase(args: BaseInitFromRawArgs<RawData, Step>): Base {
  const { history, step, stepsCompleted, themeId, assetId, moduleId, asset } = args;
  let raw = args.raw;
  if (raw.content === null) {
    // A new activity has no mode to choose, so opening it makes its content and saves it. That is no step to undo.
    raw = tracingBody.newWithModeAndTheme(null, assetTheme(asset));
    const { content } = raw;
    history.saveCurrentModify((current) => {
      current.content = content;
    });
    themeId.set(assetTheme(asset));
  }
  const content = unwrapJi(raw.content);

  const textEditor = createTextEditor(themeId.signal, null, {
    onNewText: (value) => addText(stickers, value),
    onChange: (value) => setCurrentTextValue(stickers, value),
    onBlur: () => leaveCurrentText(stickers),
  });
  const backgrounds = createBackgrounds(content.base.backgrounds, themeId.signal, {
    onChange: (changed) => modifyContent(history, ({ base: design }) => void (design.backgrounds = changed)),
  });
  const stickers: Stickers<Sticker> = createPlainStickers(textEditor, {
    onChange: (list) => modifyContent(history, ({ base: design }) => void (design.stickers = list.map(stickerToRaw))),
  });
  replaceAll(stickers, content.base.stickers.map((sticker) => createSticker(stickers, sticker)));

  const items = createMutable<readonly TraceItem[]>(content.items);
  const before = openBases.get(history);
  const knownAlphabet = before?.alphabet.get();
  const current = placeOf(before, content.items);
  const isSameItem = before !== undefined && content.items[current] !== undefined && before.items.get()[before.current.get()]?.id === content.items[current].id;
  const base: Base = {
    history,
    step,
    stepsCompleted,
    themeId,
    instructions: createMutable(content.base.instructions),
    feedback: createMutable(content.base.feedback),
    continueNextFn: createContinueNext(),
    backgrounds,
    stickers,
    source: createMutable(content.source),
    selection: createMutable(content.selection),
    items,
    current: createMutable(current),
    playSettings: createMutable(content.play_settings),
    tab: createMutable(tabForSource(content.source)),
    alphabets: createMutable<readonly TracingAlphabetSummary[]>(before?.alphabets.get() ?? []),
    alphabet: createMutable<TracingAlphabet | null>(sharedId(content.source) === knownAlphabet?.id ? (knownAlphabet ?? null) : null),
    alphabetFailed: createMutable(false),
    rangeAnchor: null,
    editingStrokes: createMutable(isSameItem && before.editingStrokes.get()),
    strokeTool: { mode: createMutable<ToolMode>(isSameItem ? before.strokeTool.mode.get() : "draw"), selected: createMutable<number | null>(null), drawing: [], preview: createMutable<readonly BoardInk[]>([]) },
    alphabetEditor: createMutable<AlphabetEditor | null>(before?.alphabetEditor.get() ?? null),
    pending: createMutable<PendingChange | null>(null),
    dialog: createMutable<Dialog | null>(null),
    board: createMutable(EMPTY_BOARD),
    isAdmin: getUser()?.scopes?.includes("Admin") ?? false,
    isPublished: isPublished(asset),

    allowedStepChange: () => true,
    canContinueNext: () => canContinue(step.signal(), items.signal()),
    continueNext: () => (step.get() === "Three" ? base.continueNextFn.run() : false),
    getAssetId: () => assetId,
    getModuleId: () => moduleId,

    getBackgrounds: () => backgrounds,
    getTheme: () => themeId,
    setTheme: (theme) => {
      themeId.set(theme);
      history.pushModify((data) => tracingBody.setTheme(data, theme));
    },
    getImageTagPriorities: () => null,
  };

  openBases.set(history, base);
  refreshBoard(base);
  // After the tasks that wait already: a new activity is saved before the alphabets are read.
  setTimeout(() => {
    void loadAlphabets(base);
    const id = sharedId(content.source);
    if (id !== undefined) void loadAlphabet(base, id);
  });
  return base;
}

function inContent(modify: (content: TracingContent) => void): (raw: RawData) => void {
  return ({ content }) => {
    if (content !== null) modify(content);
  };
}

/** Changes the module's content, as a step of the history that is also saved. */
export function modifyContent(history: HistoryState<RawData>, modify: (content: TracingContent) => void): void {
  history.pushModify(inContent(modify));
}

/** Changes and saves the content without a step of the history. */
export function saveContent(history: HistoryState<RawData>, modify: (content: TracingContent) => void): void {
  history.saveCurrentModify(inContent(modify));
}
