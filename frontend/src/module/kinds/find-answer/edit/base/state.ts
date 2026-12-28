// The state of a Find the Answer module while it is edited: its stickers, its questions, the sticker that shows the
// question, and whether areas are traced.
//
// Owns: entry/module/find-answer/edit/src/base/state.rs.
// Consumers: ../state.ts, actions.ts, main and sidebar.
// Cases: state.test.ts.
import type { Audio, FindAnswerPlaySettings, FindAnswerQuestion, ModuleAssist, Ordering, QuestionField, ThemeId, Trace, TraceKind } from "../../../../../contract/index";
import { panic, unwrapJi } from "../../../../../lib/crash";
import { DEFAULT_ATTEMPTS_LIMIT, textFieldOf } from "../../../../../lib/module-body/find-answer";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import type { DesignExt } from "../../../../groups/design/edit/design-ext";
import { createContinueNext, type ContinueNext } from "../../../../groups/design/edit/kind/base/continue-next";
import type { BaseExt, BaseInitFromRawArgs } from "../../../../shell/edit/entry/strategy";
import type { HistoryState } from "../../../../shell/edit/history/state";
import { createBackgrounds, type Backgrounds } from "../../../../systems/backgrounds/state";
import { ImageTag } from "../../../../systems/image-search/tag";
import { addText, leaveCurrentText, setCurrentTextValue } from "../../../../systems/stickers/actions";
import type { StickerIndexChange } from "../../../../systems/stickers/callbacks";
import { createPlainStickers, createSticker, replaceAll, stickerToRaw, type Sticker, type Stickers, type TextSticker } from "../../../../systems/stickers/state";
import { createTextEditor, type TextEditor } from "../../../../systems/text/state";
import { createTracesEditState, type TracesEditState } from "../../../../systems/traces/edit/state";
import { findAnswerBody, type Mode, type RawData, type Step } from "../../body";
import { settings as debugSettings } from "../debug";
import { onTraceAdded, onTraceChanged, onTraceDeleted } from "./actions";

export interface Base extends BaseExt<Step>, DesignExt {
  readonly history: HistoryState<RawData>;
  readonly step: Pick<Mutable<Step>, "get" | "signal">;
  readonly themeId: Mutable<ThemeId>;
  readonly instructions: Mutable<ModuleAssist>;
  readonly feedback: Mutable<ModuleAssist>;
  readonly phase: Mutable<Phase>;
  readonly backgrounds: Backgrounds;
  readonly stickers: Stickers<Sticker>;
  readonly questions: Mutable<readonly Question[]>;
  /** The text sticker that shows the question, or Dynamic: a banner does. */
  readonly questionField: Mutable<QuestionField>;
  /** The own text of that sticker, kept before a question's text is first written over it. */
  readonly questionStickerText: Mutable<{ readonly sticker: TextSticker; readonly value: string } | null>;
  /** The open question. */
  readonly currentQuestion: Mutable<number | null>;
  readonly textEditor: TextEditor;
  readonly playSettings: PlaySettings;
  /** What the last Continue or "Add a question" found; set back when its tooltip closes. */
  readonly isValid: Mutable<IsValid>;
  readonly continueNextFn: ContinueNext;
}

export interface PlaySettings {
  readonly ordering: Mutable<Ordering>;
  readonly hasAttemptsLimit: Mutable<boolean>;
  readonly nAttempts: Mutable<number>;
  readonly hasTimeLimit: Mutable<boolean>;
  readonly timeLimit: Mutable<number>;
}

const DEFAULT_TIME_LIMIT = 20;

/** PlaySettings::new. */
function createPlaySettings(settings: FindAnswerPlaySettings): PlaySettings {
  return {
    ordering: createMutable(settings.ordering),
    hasAttemptsLimit: createMutable(settings.n_attempts !== null),
    nAttempts: createMutable(settings.n_attempts ?? DEFAULT_ATTEMPTS_LIMIT),
    hasTimeLimit: createMutable(settings.time_limit !== null),
    timeLimit: createMutable(settings.time_limit ?? DEFAULT_TIME_LIMIT),
  };
}

export interface Question {
  readonly title: Mutable<string | null>;
  readonly questionText: Mutable<string | null>;
  readonly questionAudio: Mutable<Audio | null>;
  readonly incorrectAudio: Mutable<Audio | null>;
  readonly correctAudio: Mutable<Audio | null>;
  readonly traces: Mutable<readonly Trace[]>;
  readonly isEditingTitle: Mutable<boolean>;
  readonly confirmDelete: Mutable<boolean>;
}

function questionOf(title: string | null, questionText: string | null, raw: Pick<FindAnswerQuestion, "question_audio" | "incorrect_audio" | "correct_audio" | "traces">): Question {
  return {
    title: createMutable(title),
    questionText: createMutable(questionText),
    questionAudio: createMutable(raw.question_audio),
    incorrectAudio: createMutable(raw.incorrect_audio),
    correctAudio: createMutable(raw.correct_audio),
    traces: createMutable<readonly Trace[]>(raw.traces),
    isEditingTitle: createMutable(false),
    confirmDelete: createMutable(false),
  };
}

/** Question::default, with a text. */
export function createQuestion(questionText: string | null): Question {
  return questionOf(null, questionText, { question_audio: null, incorrect_audio: null, correct_audio: null, traces: [] });
}

/** From<&RawQuestion>. */
export function questionFromRaw(raw: FindAnswerQuestion): Question {
  return questionOf(raw.title, raw.question_text, raw);
}

export type IsValid = { readonly kind: "Valid" } | { readonly kind: "Empty" } | { readonly kind: "Index"; readonly index: number };

/** There are questions, and each has an answer that can be found; else the first one without. */
export function isValid(questions: readonly Question[]): IsValid {
  if (questions.length === 0) return { kind: "Empty" };
  const index = questions.findIndex(({ traces }) => !traces.get().some(({ kind }) => kind === "Correct"));
  return index === -1 ? { kind: "Valid" } : { kind: "Index", index };
}

/**
 * What lies over the stickers.
 * Legacy behavior: edit/src/base/main/dom.rs:59-61 (PB-Q-find-answer-27): the stickers under the areas stay the ones to edit.
 */
export type Phase = { readonly kind: "Layout" } | { readonly kind: "Trace"; readonly traces: TracesEditState };

export const LAYOUT: Phase = { kind: "Layout" };

/** Phase::new_trace_unchecked: the areas of the open question as they are saved; a new one is of `traceKind`. */
export function createTracePhase(base: Base, traceKind: TraceKind): Phase {
  const content = unwrapJi(base.history.getCurrent().content);
  const saved = content.questions[unwrapJi(base.currentQuestion.get())]?.traces ?? [];
  return {
    kind: "Trace",
    traces: createTracesEditState(saved, debugSettings().drawKind ?? traceKind, {
      onAdd: (trace) => onTraceAdded(base, trace),
      onDelete: (index) => onTraceDeleted(base, index),
      onChange: (index, trace) => onTraceChanged(base, index, trace),
    }),
  };
}

const IMAGE_TAG_PRIORITIES: Readonly<Record<Mode, readonly ImageTag[]>> = {
  Family: [ImageTag.PhotoAlbum],
  Map: [ImageTag.Map],
  MultipleChoice: [ImageTag.MultipleChoice],
  Scene: [],
  Text: [ImageTag.Boards, ImageTag.Book],
  Differences: [],
};

/**
 * The question's sticker after a sticker was deleted or moved; undefined when it is where it was.
 * Legacy behavior: edit/src/base/state.rs:239-287 (PB-Q-find-answer-15): a sticker that is added below it is not looked at.
 */
function fieldAfter(change: StickerIndexChange, field: number): QuestionField | undefined {
  if (change.kind === "RemoveAt") {
    if (change.index === field) return { Dynamic: null };
    return change.index < field ? { Text: field - 1 } : undefined;
  }
  const { oldIndex, newIndex } = change;
  if (oldIndex === field) return { Text: newIndex };
  if (oldIndex < field && newIndex >= field) return { Text: field - 1 };
  return oldIndex > field && newIndex <= field ? { Text: field + 1 } : undefined;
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

  const questionField = createMutable(textFieldOf(content.question_field, content.base.stickers));
  const stickers: Stickers<Sticker> = createPlainStickers(textEditor, {
    onChange: (list) => modifyContent(history, (raw) => void (raw.base.stickers = list.map(stickerToRaw))),
    onIndexChange: (change) => {
      const field = questionField.get();
      const moved = "Text" in field ? fieldAfter(change, field.Text) : undefined;
      if (moved === undefined) return;
      questionField.set(moved);
      modifyContent(history, (raw) => void (raw.question_field = moved));
    },
  });
  replaceAll(stickers, content.base.stickers.map((sticker) => createSticker(stickers, sticker)));

  // Legacy behavior: edit/src/base/state.rs:311 (PB-Q-find-answer-19): a module of any other asset is a crash.
  if (!("jigId" in assetId)) return panic("explicit panic");

  const base: Base = {
    history,
    step,
    themeId,
    instructions: createMutable(content.base.instructions),
    feedback: createMutable(content.base.feedback),
    phase: createMutable<Phase>(LAYOUT),
    backgrounds: createBackgrounds(content.base.backgrounds, themeId.signal, {
      onChange: (backgrounds) => modifyContent(history, (raw) => void (raw.base.backgrounds = backgrounds)),
    }),
    stickers,
    questions: createMutable<readonly Question[]>(content.questions.map(questionFromRaw)),
    questionField,
    questionStickerText: createMutable<{ readonly sticker: TextSticker; readonly value: string } | null>(null),
    currentQuestion: createMutable<number | null>(null),
    textEditor,
    playSettings: createPlaySettings(content.play_settings),
    isValid: createMutable<IsValid>({ kind: "Valid" }),
    continueNextFn: createContinueNext(),

    allowedStepChange: (from, to) => (from === "Four" || from === "Five" || (to !== "Four" && to !== "Five") ? true : isValid(base.questions.get()).kind === "Valid"),
    canContinueNext: () => true,
    continueNext: () => (["Two", "Three", "Four"].includes(step.get()) ? base.continueNextFn.run() : false),
    getAssetId: () => assetId,
    getModuleId: () => moduleId,

    getBackgrounds: () => base.backgrounds,
    getTheme: () => themeId,
    setTheme: (theme) => {
      themeId.set(theme);
      history.pushModify((raw) => findAnswerBody.setTheme(raw, theme));
    },
    getImageTagPriorities: () => {
      const mode = findAnswerBody.mode(history.getCurrent());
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
