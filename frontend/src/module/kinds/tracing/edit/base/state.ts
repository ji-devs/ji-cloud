// The state of a tracing module while it is edited: its stickers, where its items come from, the items, the stroke tool, the
// open dialogs, and what the board on the stage shows.
//
// Owns: entry/module/tracing/edit/src/base/state.rs.
// Consumers: ../state.ts, actions.ts, strokes.ts, alphabets.ts, main, overlay and sidebar.
// Cases: state.test.ts, actions.test.ts, strokes.test.ts, alphabets.test.ts.
import type { ImageId, ModuleAssist, Selection, ThemeId, TracingAlphabet, TracingAlphabetSummary } from "../../../../../contract/index";
import { getUser } from "../../../../../lib/auth";
import { unwrapJi } from "../../../../../lib/crash";
import { validateItem } from "../../../../../lib/module-body/tracing/validation";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import type { DesignExt } from "../../../../groups/design/edit/design-ext";
import { createContinueNext, type ContinueNext } from "../../../../groups/design/edit/kind/base/continue-next";
import { assetTheme } from "../../../../shell/edit/entry/choose/state";
import type { BaseExt, BaseInitFromRawArgs } from "../../../../shell/edit/entry/strategy";
import type { HistoryState } from "../../../../shell/edit/history/state";
import { createBackgrounds, type Backgrounds } from "../../../../systems/backgrounds/state";
import { addText, setCurrentTextValue, stopCurrentTextEditing } from "../../../../systems/stickers/actions";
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

/** A change of source that waits for "Replace the N items?" */
export interface PendingSource {
  readonly source: ItemSource;
  readonly itemCount: number;
}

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
  readonly themeId: Mutable<ThemeId>;
  readonly instructions: Mutable<ModuleAssist>;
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
  /** The first tap of a range, which set From; the next tap sets To. */
  rangeAnchor: string | null;
  /** "Edit stroke order" is open for a built-in item. */
  readonly editingStrokes: Mutable<boolean>;
  readonly strokeTool: StrokeTool;
  readonly alphabetEditor: Mutable<AlphabetEditor | null>;
  readonly pending: Mutable<PendingSource | null>;
  readonly dialog: Mutable<Dialog | null>;
  readonly board: Mutable<BoardProps>;
  readonly isAdmin: boolean;
}

function canContinue(step: Step, items: readonly TraceItem[]): boolean {
  return step !== "Two" || (items.length > 0 && items.every((item) => validateItem(item).ok));
}

/** Base::new. */
export function createBase(args: BaseInitFromRawArgs<RawData, Step>): Base {
  const { history, step, themeId, assetId, moduleId, asset } = args;
  let raw = args.raw;
  if (raw.content === null) {
    // Legacy behavior: edit/src/base/state.rs:217-223 (PB-Q-tracing-13): a new activity has no mode to choose, so opening it makes
    // its content and saves it; an undo to before that makes it again.
    raw = tracingBody.newWithModeAndTheme(null, assetTheme(asset));
    const { content } = raw;
    history.pushModify((current) => {
      current.content = content;
    });
    themeId.set(assetTheme(asset));
  }
  const content = unwrapJi(raw.content);

  const textEditor = createTextEditor(themeId.signal, null, {
    onNewText: (value) => addText(stickers, value),
    onChange: (value) => setCurrentTextValue(stickers, value),
    onBlur: () => stopCurrentTextEditing(stickers),
  });
  const backgrounds = createBackgrounds(content.base.backgrounds, themeId.signal, {
    onChange: (changed) => modifyContent(history, ({ base: design }) => void (design.backgrounds = changed)),
  });
  const stickers: Stickers<Sticker> = createPlainStickers(textEditor, {
    onChange: (list) => modifyContent(history, ({ base: design }) => void (design.stickers = list.map(stickerToRaw))),
  });
  replaceAll(stickers, content.base.stickers.map((sticker) => createSticker(stickers, sticker)));

  const items = createMutable<readonly TraceItem[]>(content.items);
  const base: Base = {
    history,
    step,
    themeId,
    instructions: createMutable(content.base.instructions),
    continueNextFn: createContinueNext(),
    backgrounds,
    stickers,
    source: createMutable(content.source),
    selection: createMutable(content.selection),
    items,
    current: createMutable(0),
    playSettings: createMutable(content.play_settings),
    tab: createMutable(tabForSource(content.source)),
    alphabets: createMutable<readonly TracingAlphabetSummary[]>([]),
    alphabet: createMutable<TracingAlphabet | null>(null),
    rangeAnchor: null,
    editingStrokes: createMutable(false),
    strokeTool: { mode: createMutable<ToolMode>("draw"), selected: createMutable<number | null>(null), drawing: [], preview: createMutable<readonly BoardInk[]>([]) },
    alphabetEditor: createMutable<AlphabetEditor | null>(null),
    pending: createMutable<PendingSource | null>(null),
    dialog: createMutable<Dialog | null>(null),
    board: createMutable(EMPTY_BOARD),
    isAdmin: getUser()?.scopes?.includes("Admin") ?? false,

    allowedStepChange: () => true,
    canContinueNext: () => canContinue(step.signal(), items.signal()),
    // Legacy behavior: edit/src/base/state.rs:311-322 (PB-Q-tracing-01): Continue follows the step that it opens itself, so one click
    // on it can go on twice.
    continuesAgain: () => canContinue(step.get(), items.get()),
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

  refreshBoard(base);
  // After the tasks that wait already: a new activity is saved before the alphabets are read.
  setTimeout(() => {
    void loadAlphabets(base);
    if (typeof content.source === "object" && "SharedAlphabet" in content.source) void loadAlphabet(base, content.source.SharedAlphabet.id);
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
