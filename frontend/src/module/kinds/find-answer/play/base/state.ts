// The state of a Find the Answer activity: its questions and the current one, the failed tries, and what the shell asks of it.
//
// Owns: entry/module/find-answer/play/src/base/state.rs.
// Consumers: base.tsx, ../index.ts and everything below base/. Cases: state.test.ts.
import {
  moduleAssistToModuleAssistUi,
  type Backgrounds,
  type FindAnswerPlaySettings,
  type FindAnswerQuestion,
  type GroupsDesignSticker,
  type JigPlaySessionFindAnswerItem,
  type ModuleAssist,
  type ModuleAssistUi,
  type QuestionField,
  type StableModuleId,
  type ThemeId,
} from "../../../../../contract/index";
import { unwrapJi, unwrapOkJi } from "../../../../../lib/crash";
import { postToJigPlayer } from "../../../../../lib/iframe";
import { textFieldOf } from "../../../../../lib/module-body/find-answer";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import { random } from "../../../../../lib/random";
import { setPlayPhase, type InitFromRawArgs, type PlayBase } from "../../../../shell/play/entry/state";
import type { WysiwygOutputRendererHandle } from "../../../../systems/text/wysiwyg-output-renderer";
import type { RawData } from "../../body";

export interface CurrentQuestion {
  readonly index: number;
  readonly question: FindAnswerQuestion;
}

/** The shown text of a sticker and the invisible copy its size is measured from; there once the sticker is. */
export interface StickerRefs {
  renderer: WysiwygOutputRendererHandle | undefined;
  measurer: WysiwygOutputRendererHandle | undefined;
}

export interface Base extends PlayBase {
  readonly themeId: ThemeId;
  readonly settings: FindAnswerPlaySettings;
  readonly backgrounds: Backgrounds;
  readonly stickers: readonly GroupsDesignSticker[];
  /** For every sticker; only a text's are ever set. */
  readonly stickerRefs: readonly StickerRefs[];
  /** In the order they are played. */
  readonly questions: readonly FindAnswerQuestion[];
  readonly questionField: QuestionField;
  /** A new object starts the question again. null: there is none. */
  readonly currentQuestion: Mutable<CurrentQuestion | null>;
  /** Shown when the activity is over, before the player moves on. */
  readonly endFeedback: ModuleAssist;
  readonly feedback: Mutable<ModuleAssist | ModuleAssistUi | null>;
  /** The numbers of the questions that were done: each gives its points once. */
  readonly finishedQuestions: Set<number>;
  /** The report goes to the player once. */
  isReported: boolean;
  readonly playReport: { readonly stable_module_id: StableModuleId; readonly items: JigPlaySessionFindAnswerItem[] };
}

/** Goes to the question and starts its time; nothing happens for one that is not there. */
export function moveToQuestion({ questions, currentQuestion, settings }: Pick<Base, "questions" | "currentQuestion" | "settings">, index: number): void {
  const question = questions[index];
  if (question === undefined) return;
  currentQuestion.set({ index, question });
  // Legacy behavior: play/src/base/state.rs:113-126 (PB-Q-find-answer-10): not for the first question, which the shell starts.
  if (settings.time_limit !== null) unwrapOkJi(postToJigPlayer({ ResetTimer: settings.time_limit }));
}

/** Base::new. */
export function createBase(args: InitFromRawArgs<RawData>): Base {
  const { moduleId, stableModuleId, playPhase, themeId } = args;
  const content = unwrapJi(args.raw.content);
  const settings = content.play_settings;
  const questions = settings.ordering === "Randomize" ? random.shuffle([...content.questions]) : content.questions;
  const currentQuestion = createMutable<CurrentQuestion | null>(null);
  const instructions: ModuleAssistUi = { ...moduleAssistToModuleAssistUi(content.base.instructions), always_show: true };

  /** One step back or on; past the first or last question the JIG player moves. */
  const navigate = (to: "Previous" | "Next"): void => {
    const index = (currentQuestion.get()?.index ?? 0) + (to === "Previous" ? -1 : 1);
    if (index >= 0 && index < questions.length) moveToQuestion({ questions, currentQuestion, settings }, index);
    // Legacy behavior: play/src/base/state.rs:180-182 (PB-C11-fa-next-self-loop): a player in no frame is its own parent, so it
    // hears this message and posts it again.
    else unwrapOkJi(postToJigPlayer(to));
  };

  return {
    moduleId,
    stableModuleId,
    playPhase,
    themeId,
    settings,
    backgrounds: content.base.backgrounds,
    stickers: content.base.stickers,
    stickerRefs: content.base.stickers.map(() => ({ renderer: undefined, measurer: undefined })),
    questions,
    questionField: textFieldOf(content.question_field, content.base.stickers),
    currentQuestion,
    endFeedback: content.base.feedback,
    feedback: createMutable<ModuleAssist | ModuleAssistUi | null>(null),
    finishedQuestions: new Set(),
    isReported: false,
    playReport: { stable_module_id: stableModuleId, items: questions.map(() => ({ failed_tries: 0 })) },
    getModuleAssist: () => instructions,
    handleModuleAssistEnded: (type) => {
      if (type === "Feedback") setPlayPhase(playPhase, { Ending: "Next" });
    },
    handleNavigation: (message) => {
      if (message === "Previous" || message === "Next") navigate(message);
    },
    getModuleConfig: () => ({ navigation_handler: "Module", timer: settings.time_limit }),
  };
}
