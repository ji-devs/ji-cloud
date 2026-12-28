// Answer This's body: its modes and steps, play settings, when its questions are complete, and its BodyExt.
//
// Copies shared/rust/src/domain/module/body/find_answer.rs and find_answer/play_settings.rs. Used by: index.ts and
// module/kinds/find-answer.
// Checked by: module-body.test.ts against contract/generated/fixtures/module-body.json.
import {
  bodyToBodyByKind,
  findAnswerBody,
  type FindAnswerContent,
  type FindAnswerMode,
  type FindAnswerModuleData,
  type FindAnswerPlaySettings,
  type FindAnswerQuestion,
  type FindAnswerStep,
  type GroupsDesignSticker,
  type QuestionField,
  type Text,
  type Transform,
} from "../../contract/index";
import { contentBodyExt, modeExt, stepExt, type BodyExt, type ModeExt, type StepExt } from "./body";
import { defaultDesignBaseContent, textFromValue } from "./design";

/** Default (placeholder) text of the question field sticker added to new modules (find_answer.rs:20). */
export const DEFAULT_QUESTION_FIELD_TEXT =
  "Questions appear here / \u05e9\u05d0\u05dc\u05d5\u05ea \u05de\u05d5\u05e4\u05d9\u05e2\u05d5\u05ea \u05db\u05d0\u05df";

/** Default limit for attempts a student can make on an answer before a trace is highlighted (play_settings.rs:5). */
export const DEFAULT_ATTEMPTS_LIMIT = 3;

/** `impl ModeExt for Mode` */
export const FIND_ANSWER_MODES: ModeExt<FindAnswerMode> = modeExt<FindAnswerMode>("MultipleChoice", {
  Scene: ["scene", "Spot It"],
  MultipleChoice: ["multiple-choice", "Find the Answers"],
  Text: ["text", "Find the Text"],
  Differences: ["differences", "Find the Differences"],
  Map: ["map", "Where on the Map?"],
  Family: ["family", "Family Tree"],
});

/** `impl StepExt for Step` */
export const FIND_ANSWER_STEPS: StepExt<FindAnswerStep> = stepExt({ One: "Design", Two: "Content", Three: "Interaction", Four: "Settings", Five: "Preview" });

/** PlaySettings::default() */
export function defaultFindAnswerPlaySettings(): FindAnswerPlaySettings {
  return { ordering: "InOrder", n_attempts: DEFAULT_ATTEMPTS_LIMIT, time_limit: null };
}

/** QuestionField::is_dynamic */
export function isDynamicQuestionField(field: QuestionField): field is { Dynamic: Transform | null } {
  return "Dynamic" in field;
}

/** The question's place; broken data can name a sticker that is no text, and the banner shows the question then. */
export function textFieldOf(field: QuestionField, stickers: readonly GroupsDesignSticker[]): QuestionField {
  if (!("Text" in field)) return field;
  const sticker = stickers[field.Text];
  return sticker !== undefined && "Text" in sticker ? field : { Dynamic: null };
}

/** Question::is_valid: it has an answer area. */
export function isFindAnswerQuestionValid(question: Pick<FindAnswerQuestion, "traces">): boolean {
  return question.traces.length > 0;
}

/** Content::is_valid: there are questions, and each has an answer area. */
export function isFindAnswerContentValid(content: Pick<FindAnswerContent, "questions">): boolean {
  return content.questions.length > 0 && content.questions.every(isFindAnswerQuestionValid);
}

/** The text sticker a new module shows its questions in, 35% above the middle. */
function questionFieldText(): Text {
  const text = textFromValue(`{"version":"0.1.0","content":[{"children":[{"text":"${DEFAULT_QUESTION_FIELD_TEXT}","element":"P2"}]}]}`);
  text.transform.translation[1] = -0.35;
  return text;
}

/** `impl BodyExt<Mode, Step> for ModuleData`, BodyConvert (converts to nothing) and TryFrom<Body> */
export const findAnswerBodyExt: BodyExt<FindAnswerModuleData, FindAnswerMode, FindAnswerStep> = contentBodyExt<
  FindAnswerContent,
  FindAnswerMode,
  FindAnswerStep
>({
  kind: "FindAnswer",
  modes: FIND_ANSWER_MODES,
  steps: FIND_ANSWER_STEPS,
  asBody: findAnswerBody,
  tryFromBody: (body) => {
    const value = bodyToBodyByKind(body);
    return value.kind === "FindAnswer" ? { ok: true, value: value.data } : { ok: false, error: "cannot convert body to Answer This!" };
  },
  newContent: (mode, themeId) => {
    const base = defaultDesignBaseContent(themeId);
    base.stickers.push({ Text: questionFieldText() });
    return {
      base,
      editor_state: { step: FIND_ANSWER_STEPS.default, steps_completed: [] },
      mode,
      questions: [],
      question_field: { Text: base.stickers.length - 1 },
      play_settings: defaultFindAnswerPlaySettings(),
    };
  },
  mode: (content) => content.mode,
  themed: (content) => content.base,
  isContentComplete: isFindAnswerContentValid,
});
