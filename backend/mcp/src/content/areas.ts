// Pictures with areas to tap: Listen & Learn, and Answer This.
import * as z from "zod/v4";
import type { FindAnswerContent, FindAnswerMode, FindAnswerQuestion, Ordering, PlaySettingsNext, QuestionField, TappingBoardMode, TappingBoardPlaySettingsHint, Trace, TraceKind } from "../../../../frontend/src/contract/index";
import { findAnswerBodyExt, isDynamicQuestionField } from "../../../../frontend/src/lib/module-body/find-answer";
import { tappingBoardBodyExt } from "../../../../frontend/src/lib/module-body/tapping-board";
import { ToolError } from "../errors";
import { readRecording, recordingField, writeRecording } from "../recordings";
import { DESIGN_FIELDS, readDesign, writeDesign, type DesignInput } from "./design";
import { savedAt } from "./elements";
import { defineKind, modeNames, namesOf, seconds } from "./kind";
import { areaSchema, readArea, writeArea } from "./stage";

/** An area needs a place, unless it's there already. */
function checkPlaced({ from, x, y }: z.infer<typeof areaSchema>): void {
  if (from === undefined && (x === undefined || y === undefined)) throw new ToolError("Each area needs `x` and `y`, the place of its middle.");
}

// ---------- Listen & Learn ----------

const HINTS = { none: "None", highlight: "Highlight" } as const satisfies Record<string, TappingBoardPlaySettingsHint>;
const BOARD_NEXT = { any: "Continue", "all-places": "SelectAll" } as const satisfies Record<string, PlaySettingsNext>;
const hints = namesOf<keyof typeof HINTS, TappingBoardPlaySettingsHint>(HINTS);
const boardNext = namesOf<keyof typeof BOARD_NEXT, PlaySettingsNext>(BOARD_NEXT);
const boardModes = modeNames<TappingBoardMode>(tappingBoardBodyExt.modes);

const placeSchema = z.strictObject({ ...areaSchema.shape, text: z.string().max(500).optional(), recording: recordingField });

async function writePlaceToTap(input: z.infer<typeof placeSchema>, saved: readonly Trace[]): Promise<Trace> {
  checkPlaced(input);
  const old = savedAt(saved, input.from, "place");
  const trace = writeArea(input, "Regular", old);
  const isSameText = input.text === undefined || input.text === (old?.text ?? "");
  const audio = await writeRecording(trace.audio, input.recording, isSameText);
  return isSameText ? { ...trace, audio } : { ...trace, text: input.text === "" ? null : (input.text ?? null), audio };
}

export const listenAndLearn = defineKind({
  ext: tappingBoardBodyExt,
  schema: z.strictObject({
    ...DESIGN_FIELDS,
    mode: boardModes.schema.optional(),
    places: z.array(placeSchema).max(40).optional(),
    hint: hints.schema.optional(),
    continueAfter: boardNext.schema.optional(),
  }),
  modeOf: ({ mode }) => boardModes.mode(mode, "Scene"),
  apply: async (content, input, isNew) => {
    content.mode = boardModes.mode(input.mode, content.mode);
    await writeDesign(content.base, input, isNew);
    if (input.places !== undefined) content.traces = await Promise.all(input.places.map((place) => writePlaceToTap(place, content.traces)));
    if (input.hint !== undefined) content.play_settings.hint = HINTS[input.hint];
    if (input.continueAfter !== undefined) content.play_settings.next = BOARD_NEXT[input.continueAfter];
  },
  read: async ({ base, traces, mode, play_settings }) => ({
    ...(await readDesign(base)),
    mode: tappingBoardBodyExt.modes.asStrId(mode),
    places: traces.map((trace, i) => ({ ...readArea(trace, i), ...(trace.text ? { text: trace.text } : {}), ...readRecording(trace.audio) })),
    hint: hints.name(play_settings.hint),
    continueAfter: boardNext.name(play_settings.next),
  }),
});

// ---------- Answer This ----------

const ORDERS = { "in-order": "InOrder", random: "Randomize" } as const satisfies Record<string, Ordering>;
const orders = namesOf<keyof typeof ORDERS, Ordering>(ORDERS);
const questionModes = modeNames<FindAnswerMode>(findAnswerBodyExt.modes);

const answerSchema = z.strictObject({ ...areaSchema.shape, recording: recordingField });
const questionSchema = z.strictObject({
  from: z.int().min(0).optional(),
  question: z.string().max(500).optional(),
  recording: recordingField,
  title: z.string().max(100).optional(),
  correct: z.array(answerSchema).max(20).optional(),
  correctRecording: recordingField,
  wrong: z.array(answerSchema).max(20).optional(),
  wrongRecording: recordingField,
});
type QuestionInput = z.infer<typeof questionSchema>;

const NEW_QUESTION: FindAnswerQuestion = { title: "", question_text: "", question_audio: null, incorrect_audio: null, correct_audio: null, traces: [] };

async function writeQuestion(input: QuestionInput, saved: readonly FindAnswerQuestion[]): Promise<FindAnswerQuestion> {
  const old = savedAt(saved, input.from, "question");
  if (old === undefined && (input.question === undefined || !input.correct?.length)) {
    throw new ToolError("Each question needs `question`, and at least one area in `correct`.");
  }
  const before = old ?? NEW_QUESTION;
  // `from` of an area counts within its own list
  const areas = async (inputs: QuestionInput["correct"], kind: TraceKind): Promise<Trace[]> => {
    const ofKind = before.traces.filter((trace) => (trace.kind === "Wrong") === (kind === "Wrong"));
    if (inputs === undefined) return ofKind;
    return Promise.all(
      inputs.map(async (area) => {
        checkPlaced(area);
        const trace = writeArea(area, kind, savedAt(ofKind, area.from, "area"));
        return { ...trace, audio: await writeRecording(trace.audio, area.recording) };
      }),
    );
  };
  const isSameText = input.question === undefined || input.question === before.question_text;
  return {
    ...before,
    title: input.title ?? before.title,
    question_text: input.question ?? before.question_text,
    question_audio: await writeRecording(before.question_audio, input.recording, isSameText),
    correct_audio: await writeRecording(before.correct_audio, input.correctRecording),
    incorrect_audio: await writeRecording(before.incorrect_audio, input.wrongRecording),
    traces: [...(await areas(input.correct, "Correct")), ...(await areas(input.wrong, "Wrong"))],
  };
}

const readAnswer = (trace: Trace, from: number): object => ({ ...readArea(trace, from), ...readRecording(trace.audio) });

const readQuestion = ({ title, question_text, question_audio, correct_audio, incorrect_audio, traces }: FindAnswerQuestion, from: number): object => ({
  from,
  question: question_text,
  ...(title === "" ? {} : { title }),
  ...readRecording(question_audio),
  correct: traces.filter(({ kind }) => kind !== "Wrong").map(readAnswer),
  ...readRecording(correct_audio, "correctRecording"),
  wrong: traces.filter(({ kind }) => kind === "Wrong").map(readAnswer),
  ...readRecording(incorrect_audio, "wrongRecording"),
});

/** The questions can be shown in one of the texts. It may have another number now, or be gone. `asked` is the one that the app names, by its new number. */
function questionFieldAfter(field: QuestionField, elements: DesignInput["elements"], asked: number | null | undefined): QuestionField {
  if (asked === null) return { Dynamic: null };
  if (asked !== undefined) return { Text: asked };
  if (isDynamicQuestionField(field) || elements === undefined) return field;
  const at = elements.findIndex(({ from, image }) => from === field.Text && image === undefined);
  return at === -1 ? { Dynamic: null } : { Text: at };
}

function checkQuestionField({ question_field: field, base: { stickers } }: FindAnswerContent): void {
  if (isDynamicQuestionField(field)) return;
  const sticker = stickers[field.Text];
  if (sticker === undefined || !("Text" in sticker)) throw new ToolError(`\`questionShownInElement\`: ${field.Text} isn't a text in \`elements\`. The first element is 0. null shows the questions above the stage.`);
}

export const answerThis = defineKind({
  ext: findAnswerBodyExt,
  schema: z.strictObject({
    ...DESIGN_FIELDS,
    mode: questionModes.schema.optional(),
    questions: z.array(questionSchema).max(50).optional(),
    questionShownInElement: z.int().min(0).nullable().optional(),
    order: orders.schema.optional(),
    attempts: z.int().min(1).max(20).nullable().optional(),
    secondsPerQuestion: seconds.min(5).nullable().optional(),
  }),
  modeOf: ({ mode }) => questionModes.mode(mode, "MultipleChoice"),
  apply: async (content, input, isNew) => {
    content.mode = questionModes.mode(input.mode, content.mode);
    content.question_field = questionFieldAfter(isNew ? { Dynamic: null } : content.question_field, input.elements, input.questionShownInElement);
    await writeDesign(content.base, input, isNew);
    if (input.questionShownInElement !== undefined) checkQuestionField(content);
    if (input.questions !== undefined) content.questions = await Promise.all(input.questions.map((question) => writeQuestion(question, content.questions)));
    const settings = content.play_settings;
    if (input.order !== undefined) settings.ordering = ORDERS[input.order];
    if (input.attempts !== undefined) settings.n_attempts = input.attempts;
    if (input.secondsPerQuestion !== undefined) settings.time_limit = input.secondsPerQuestion;
  },
  read: async ({ base, mode, questions, question_field, play_settings }) => ({
    ...(await readDesign(base)),
    mode: findAnswerBodyExt.modes.asStrId(mode),
    questions: questions.map(readQuestion),
    ...(isDynamicQuestionField(question_field) ? {} : { questionShownInElement: question_field.Text }),
    order: orders.name(play_settings.ordering),
    attempts: play_settings.n_attempts,
    secondsPerQuestion: play_settings.time_limit,
  }),
});
