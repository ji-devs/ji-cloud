// The question bank page of an Assess & Review JIG, and the check of a build's questions before its modules are made (frontend/apps/crates/entry/asset/edit/src/edit/assess_review.rs:162-738).
//
// Owns: the rows as the teacher has them, the AI's proposals for them, and saving. The bank is the source of truth:
// saving it rewrites every activity. Also the recorder of one question's voiceover. Consumers: question-bank-page.tsx, ../ai-panel. Cases: assess-review.test.ts.
import type { AiCreatorJobId, ApiResult, Audio, EmptyError, ModuleKind, ProposedBank, QuestionBankResponse, QuestionId, QuestionInput } from "../../../../../contract/index";
import { ACTIVITY_KINDS, bankWordLanguage, computeFits, MAX_ANSWER_CHARS, MAX_QUESTION_CHARS, minQuestionsFor, tooLong } from "../../../../../lib/assess-review";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import { sideEffectStatusCode } from "../../../../../lib/side-effect-status-code";
import { trim } from "../../../../../lib/trim";
import { createAudioInput, type AudioInputState } from "../../../../../module/systems/audio-input/state";
import { openSidebar, type AssetEditState } from "../state";
import { activityModules, fetchBank, loadDraftBank, refreshEditor, shortLabel, statusText, STR_UNAVAILABLE } from "./requests";

const STR_EXPIRED = "Your uploaded lesson has expired, so I wrote these from the topic.";
const STR_NO_CHANGES = "No changes were proposed.";
const STR_WRITING = "Writing…";
const STR_SHORTENING = "Shortening…";
const STR_SAVING = "Saving…";
const STR_SAVED = "Saved. Every activity now uses these questions.";
const STR_SAVED_REVIEW = "Saved.";
const STR_TOO_FEW = "There are too few questions for your activities. Add some more, then build your JIG.";
const STR_WRITTEN_BY_AI = "Written by AI.";
const STR_RECORDING = "Finish the voiceover you're recording first.";
const STR_STALE_VOICEOVER = "You changed a question that has a voiceover. Check that the recording still matches.";

function tooLongMessage(number: number): string {
  return `Question ${number} is too long for the cards. Keep questions to ${MAX_QUESTION_CHARS} characters and answers to ${MAX_ANSWER_CHARS}.`;
}

export interface QuestionAnswer {
  readonly question: string;
  readonly answer: string;
}

export interface Row extends QuestionAnswer {
  readonly id: QuestionId;
  readonly sourceRef: string | null;
  /** The voiceover of the question. */
  readonly audio: Audio | null;
  /** From regenerate or shorten, waiting for accept or reject. */
  readonly proposal: QuestionAnswer | null;
  readonly isNew: boolean;
}

/** A row as the page shows it: with the activities it can go in, and whether its text, or the proposed one, is too long. */
export interface BankRow extends Row {
  readonly tooLong: boolean;
  readonly fits: readonly { readonly label: string; readonly fits: boolean }[];
}

/** The line above the table: its text has **bold** parts; an empty text shows no line, an empty `drop` no button. */
export interface Notice {
  readonly text: string;
  readonly shorten: boolean;
  readonly drop: string;
}

const NO_NOTICE: Notice = { text: "", shorten: false, drop: "" };

/** The check of a build's questions. */
export interface Review {
  readonly jobId: AiCreatorJobId;
  /** The teacher approved the questions: the build can go on. */
  readonly onApproved: () => void;
  /** The teacher wants to change the brief. */
  readonly onBack: () => void;
}

export interface QuestionBankState {
  readonly editor: AssetEditState;
  readonly data: Mutable<QuestionBankResponse | null>;
  readonly rows: Mutable<readonly Row[]>;
  readonly showAll: Mutable<boolean>;
  readonly busy: Mutable<boolean>;
  readonly message: Mutable<string>;
  readonly wordPuzzlesDropped: Mutable<boolean>;
  /** The question whose voiceover recorder is open. */
  readonly voiceover: Mutable<{ readonly id: QuestionId; readonly input: AudioInputState } | null>;
  /** Undefined for the bank of a built JIG. */
  readonly review: Review | undefined;
  /** "Go back to the brief?" is being asked. */
  readonly confirmBack: Mutable<boolean>;
}

export function createQuestionBank(editor: AssetEditState, review?: Review): QuestionBankState {
  return {
    editor,
    data: createMutable<QuestionBankResponse | null>(null),
    rows: createMutable<readonly Row[]>([]),
    showAll: createMutable(false),
    busy: createMutable(false),
    message: createMutable(""),
    wordPuzzlesDropped: createMutable(false),
    voiceover: createMutable<{ readonly id: QuestionId; readonly input: AudioInputState } | null>(null),
    review,
    confirmBack: createMutable(false),
  };
}

export async function loadBank(state: QuestionBankState): Promise<void> {
  const data = await (state.review === undefined ? fetchBank : loadDraftBank)(state.editor);
  if (data === undefined) return;
  state.rows.set(
    data.bank.questions.map(({ id, question, answer, source_ref, audio }) => ({ id, question, answer, sourceRef: source_ref, audio, proposal: null, isNew: false })),
  );
  state.data.set(data);
}

function updateRow(state: QuestionBankState, id: QuestionId, change: (row: Row) => Row): void {
  state.rows.update((rows) => rows.map((row) => (row.id === id ? change(row) : row)));
}

export function addRow(state: QuestionBankState): void {
  const row: Row = { id: crypto.randomUUID(), question: "", answer: "", sourceRef: null, audio: null, proposal: null, isNew: true };
  state.rows.update((rows) => [...rows, row]);
  state.showAll.set(true);
}

/** Another question keeps the voiceover, with a warning. */
export function saveRow(state: QuestionBankState, id: QuestionId, edited: QuestionAnswer): void {
  const row = state.rows.get().find((candidate) => candidate.id === id);
  updateRow(state, id, (current) => ({ ...current, ...edited }));
  if (row !== undefined && row.audio !== null && row.question !== edited.question) state.message.set(STR_STALE_VOICEOVER);
}

/** A question whose voiceover is being recorded or uploaded stays. */
export function deleteRow(state: QuestionBankState, id: QuestionId): void {
  if (state.voiceover.get()?.id === id) {
    if (isRecording(state)) return;
    state.voiceover.set(null);
  }
  state.rows.update((rows) => rows.filter((row) => row.id !== id));
}

/** Row::accept: a voiceover of the old wording goes, since it no longer matches (assess_review.rs:183-193). */
function accepted(row: Row): Row {
  const { proposal } = row;
  if (proposal === null) return row;
  return { ...row, ...proposal, audio: proposal.question === row.question ? row.audio : null, proposal: null };
}
const rejected = (row: Row): Row => ({ ...row, proposal: null });

/**
 * Accept or reject one row's proposal, or every one.
 * Legacy behavior: accepting closes the open recorder of any question, also while it records
 * (assess_review.rs:708-718, PB-Q-assess-review-32).
 */
export function answerProposal(state: QuestionBankState, answer: "accept" | "reject", id?: QuestionId): void {
  if (answer === "accept") state.voiceover.set(null);
  const change = answer === "accept" ? accepted : rejected;
  if (id === undefined) state.rows.update((rows) => rows.map(change));
  else updateRow(state, id, change);
}

// ---------- the voiceover ----------

/** recording: a voiceover is being recorded or uploaded, which the message then says. */
function isRecording(state: QuestionBankState): boolean {
  const mode = state.voiceover.get()?.input.mode.get().kind;
  const recording = mode === "Recording" || mode === "Uploading";
  if (recording) state.message.set(STR_RECORDING);
  return recording;
}

/** Opens the voiceover recorder of a question instead of the open one, or closes it. */
export function toggleVoiceover(state: QuestionBankState, id: QuestionId): void {
  if (isRecording(state)) return;
  if (state.voiceover.get()?.id === id) {
    state.voiceover.set(null);
    return;
  }
  // The recorder has the voiceover from when it opens.
  const audio = state.rows.get().find((row) => row.id === id)?.audio ?? null;
  const setAudio = (next: Audio | null): void => {
    updateRow(state, id, (row) => ({ ...row, audio: next }));
    state.message.set("");
  };
  state.voiceover.set({ id, input: createAudioInput({ extAudio: () => audio, onAdd: setAudio, onDelete: () => setAudio(null) }) });
}

// ---------- the bank as the teacher has it ----------

/** current_questions: without empty rows and without proposals. */
function questionsOf(rows: readonly Row[]): QuestionInput[] {
  return rows
    .filter((row) => trim(row.question) !== "" || trim(row.answer) !== "")
    .map(({ id, question, answer, sourceRef, audio }) => ({ id, question, answer, source_ref: sourceRef, audio }));
}
export function currentQuestions(state: QuestionBankState): QuestionInput[] {
  return questionsOf(state.rows.get());
}

function isSameAudio(a: Audio | null, b: Audio | null): boolean {
  return a === null || b === null ? a === b : a.id === b.id && a.lib === b.lib;
}

/** has_changes: whether something is not saved yet. A row without text does not count. */
export function hasChanges(rows: readonly Row[], data: QuestionBankResponse | null): boolean {
  if (data === null) return false;
  const now = questionsOf(rows);
  const saved = data.bank.questions;
  return (
    now.length !== saved.length ||
    now.some((question, at) => {
      const before = saved[at];
      return (
        before === undefined ||
        question.id !== before.id ||
        question.question !== before.question ||
        question.answer !== before.answer ||
        !isSameAudio(question.audio, before.audio)
      );
    })
  );
}

// ---------- requests ----------

function applyProposal(state: QuestionBankState, proposed: ProposedBank): void {
  const questions = new Map(proposed.proposed_bank.questions.map((question) => [question.id, question]));
  const changed = new Set(proposed.changed);
  state.rows.update((rows) =>
    rows.map((row) => {
      const next = changed.has(row.id) ? questions.get(row.id) : undefined;
      return next === undefined ? row : { ...row, proposal: { question: next.question, answer: next.answer } };
    }),
  );
  if (proposed.sources_expired) state.message.set(STR_EXPIRED);
  else state.message.set(proposed.changed.length === 0 ? STR_NO_CHANGES : "");
}

/** The common course of the three long requests: busy, the message, then the answer or why there is none. */
async function busyRequest<T>(
  state: QuestionBankState,
  message: string,
  request: () => Promise<{ result: ApiResult<T, EmptyError>; status: number }>,
  onAnswer: (value: T) => void | Promise<void>,
): Promise<void> {
  state.busy.set(true);
  state.message.set(message);
  const { result, status } = await request();
  // A 401 or 403 leaves the page.
  await sideEffectStatusCode(status);
  state.busy.set(false);
  if (result.ok) await onAnswer(result.value);
  else state.message.set(statusText(status));
}

/** regenerate: one question, or every one when `questionId` is null. */
export function regenerate(state: QuestionBankState, questionId: QuestionId | null): Promise<void> {
  const { deps, jigId } = state.editor;
  return busyRequest(
    state,
    STR_WRITING,
    () => deps.client.withAuthStatus("ai_creator.Regenerate", { jig_id: jigId }, { question_id: questionId, questions: currentQuestions(state) }),
    (proposed) => applyProposal(state, proposed),
  );
}

/** shorten: asks for answers that fit Word Puzzles. */
export function shorten(state: QuestionBankState): Promise<void> {
  const { deps, jigId } = state.editor;
  return busyRequest(
    state,
    STR_SHORTENING,
    () => deps.client.withAuthStatus("ai_creator.Shorten", { jig_id: jigId }, { questions: currentQuestions(state) }),
    (proposed) => applyProposal(state, proposed),
  );
}

/** drop_word_puzzles: deletes the JIG's Word Puzzles module, whatever the answer. */
export async function dropWordPuzzles(state: QuestionBankState): Promise<void> {
  const { editor } = state;
  const module = editor.jig.modules.get().find(({ kind }) => kind === "WordPuzzles");
  state.wordPuzzlesDropped.set(true);
  if (module === undefined) return;
  await editor.deps.client.withAuthStatus("module.Delete", { module_id: module.id }, { jigId: editor.jigId });
  await refreshEditor(editor, []);
}

/** save: nothing is sent while a voiceover is recorded or a question is too long. */
export async function saveBank(state: QuestionBankState, thenGoOn = false): Promise<void> {
  if (isRecording(state)) return;
  const { editor } = state;
  const questions = currentQuestions(state);
  const long = questions.findIndex(tooLong);
  if (long !== -1) {
    // Legacy behavior: the number counts the questions that are sent, so a row without text above shifts it from the
    // table's (assess_review.rs:466-478, PB-Q-assess-review-31).
    state.message.set(tooLongMessage(long + 1));
    return;
  }
  await busyRequest(
    state,
    STR_SAVING,
    () => editor.deps.client.withAuthStatus("ai_creator.QuestionBankUpdate", { jig_id: editor.jigId }, { questions }),
    async (bank) => {
      state.message.set(state.review === undefined ? STR_SAVED : STR_SAVED_REVIEW);
      state.data.update((data) => data && { ...data, bank });
      state.rows.update((rows) => rows.map((row) => ({ ...row, isNew: false })));
      if (state.review === undefined) await refreshEditor(editor, activityModules(editor));
      // Legacy behavior: also when another page of the editor was opened meanwhile (assess_review.rs:493-497,
      // PB-Q-assess-review-34).
      if (thenGoOn) await goOn(state);
    },
  );
}

/** go_on: opens the sidebar, where the JIG can be previewed, or in a review approves the questions. */
async function goOn({ editor, review, busy, message }: QuestionBankState): Promise<void> {
  if (review === undefined) {
    openSidebar(editor);
    return;
  }
  busy.set(true);
  const { result, status } = await editor.deps.client.withAuthStatus("ai_creator.Approve", { ai_creator_job_id: review.jobId });
  busy.set(false);
  // 409: approved already, in another tab.
  if (result.ok || status === 409) review.onApproved();
  else message.set(status === 400 ? STR_TOO_FEW : statusText(status));
}

/** ready: saves what is not saved, then goes on. */
export async function bankReady(state: QuestionBankState): Promise<void> {
  if (isRecording(state)) return;
  if (hasChanges(state.rows.get(), state.data.get())) await saveBank(state, true);
  else await goOn(state);
}

/** show_unavailable: going back to the brief failed. */
export function showUnavailable(state: QuestionBankState): void {
  state.message.set(STR_UNAVAILABLE);
}

// ---------- what the page shows ----------

/** kinds: the activities of the JIG, and Word Puzzles when it was asked for; in a review the ones asked for. */
function shownKinds(isReview: boolean, data: QuestionBankResponse, wordPuzzlesDropped: boolean): readonly ModuleKind[] {
  if (isReview) return ACTIVITY_KINDS.filter((kind) => data.bank.brief.activities.includes(kind));
  return ACTIVITY_KINDS.filter(
    (kind) =>
      data.activities.some((activity) => activity.kind === kind) ||
      (kind === "WordPuzzles" && data.bank.brief.activities.includes(kind) && !wordPuzzlesDropped),
  );
}

/** rows_js: a proposal counts for what a row can go in and for its length, before it is accepted. */
export function bankRows(isReview: boolean, rows: readonly Row[], data: QuestionBankResponse | null, wordPuzzlesDropped: boolean): readonly BankRow[] {
  if (data === null) return [];
  const kinds = shownKinds(isReview, data, wordPuzzlesDropped);
  const fits = computeFits(rows.map((row) => row.proposal ?? row), bankWordLanguage(data.bank));
  return rows.map((row, at) => ({ ...row, tooLong: tooLong(row.proposal ?? row), fits: kinds.map((kind) => ({ label: shortLabel(kind), fits: fits[at]?.includes(kind) === true })) }));
}

/** notice: how many questions Word Puzzles can use. */
export function bankNotice(isReview: boolean, rows: readonly Row[], data: QuestionBankResponse | null, wordPuzzlesDropped: boolean): Notice {
  if (data === null || wordPuzzlesDropped || !data.bank.brief.activities.includes("WordPuzzles")) return NO_NOTICE;
  const fitting = computeFits(rows, bankWordLanguage(data.bank)).filter((kinds) => kinds.includes("WordPuzzles")).length;
  const notFitting = rows.length - fitting;
  const others = shownKinds(isReview, data, wordPuzzlesDropped).filter((kind) => kind !== "WordPuzzles").length;
  const isTooFew = fitting < minQuestionsFor("WordPuzzles");
  const tooFew = `Only **${fitting}** questions have one-word answers, so Word Puzzles`;
  if (isReview) {
    if (isTooFew) return { text: `${tooFew} will be left out.`, shorten: true, drop: "" };
  } else if (!data.activities.some(({ kind }) => kind === "WordPuzzles")) {
    return NO_NOTICE;
  }
  if (isTooFew) return { text: `${tooFew} would be very short.`, shorten: true, drop: `Use ${others} activities instead` };
  if (notFitting === 0) return NO_NOTICE;
  const [cannot, answersAre, theyGo] = notFitting === 1 ? ["question can't", "its answer is", "It'll"] : ["questions can't", "their answers are", "They'll"];
  return {
    text: `**${notFitting} ${cannot} go in Word Puzzles** — ${answersAre} more than one word. ${theyGo} go in the other ${others} activities.`,
    shorten: true,
    drop: "",
  };
}

export function sourceLine(data: QuestionBankResponse | null): string {
  if (data === null) return "";
  if (data.bank.sources.length === 0) return STR_WRITTEN_BY_AI;
  return `Written from **${data.bank.sources.map(({ name }) => name).join(", ")}**. Each question shows where it came from.`;
}

export function kicker(isReview: boolean, rows: readonly Row[]): string {
  return isReview ? `${rows.length} QUESTIONS` : `QUESTION BANK READY · ${rows.length} QUESTIONS`;
}
