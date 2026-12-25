// The question bank page of an Assess & Review JIG, and the check of a build's questions before its modules are made (frontend/apps/crates/entry/asset/edit/src/edit/assess_review.rs:162-738).
//
// Owns: the rows as the teacher has them, the AI's proposals for them, and saving. The bank is the source of truth:
// saving it rewrites every activity. Also the recorder of one question's voiceover. Consumers: question-bank-page.tsx, ../ai-panel. Cases: assess-review.test.ts.
import type { AiCreatorJobId, ApiResult, Audio, EmptyError, JigId, LiteModule, ModuleKind, ProposedBank, QuestionBankResponse, QuestionId, QuestionInput } from "../../../../../contract/index";
import { ACTIVITY_KINDS, bankWordLanguage, computeFits, MAX_ANSWER_CHARS, MAX_QUESTION_CHARS, minQuestionsFor, tooLong } from "../../../../../lib/assess-review";
import { SUGGESTION_LENGTH_LIMITS } from "../../../../../lib/module-body/word-puzzles/validation";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import { sideEffectStatusCode } from "../../../../../lib/side-effect-status-code";
import { trim } from "../../../../../lib/trim";
import { createAudioInput, type AudioInputState } from "../../../../../module/systems/audio-input/state";
import { notice } from "../../../../../ui/toasts/toasts";
import { jigEditRoute, openSidebar, type AssetEditState } from "../state";
import { activityModules, fetchBank, loadDraftBank, refreshEditor, saveFailedText, shortLabel, statusText, STR_UNAVAILABLE } from "./requests";

const STR_EXPIRED = "Your uploaded lesson has expired, so I wrote these from the topic.";
const STR_NO_CHANGES = "No changes were proposed.";
const STR_WRITING = "Writing…";
const STR_SHORTENING = "Shortening…";
const STR_SAVING = "Saving…";
const STR_SAVED = "Saved. Every activity now uses these questions.";
const STR_SAVED_REVIEW = "Saved.";
const STR_TOO_FEW = "There are too few questions for your activities. Add some more, then build your JIG.";
const STR_WRITTEN_BY_AI = "Written by AI.";
const STR_INCOMPLETE = "A question needs both a question and an answer. Fill it in, or press Cancel.";
const STR_NOT_SAVED = "Your changes to the questions aren't saved yet. They're waiting for you in the question bank.";
const STR_RECORDING_LOST = "The voiceover you were recording wasn't saved.";
const STR_REMOVING = "Taking out Word Puzzles…";
const STR_NOT_REMOVED = "Word Puzzles couldn't be taken out. Check your connection and try again.";
const STR_NOT_APPROVED = "Your activities couldn't be made. Check your connection and try again.";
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
}

/** The open form of a row, with what is typed in it. */
export interface RowForm extends QuestionAnswer {
  /** Done was pressed while the question or the answer was empty. */
  readonly isRefused: boolean;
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
  /** The bank could not be loaded. */
  readonly isLoadFailed: Mutable<boolean>;
  /** A new row has no text until its form is done. */
  readonly rows: Mutable<readonly Row[]>;
  /** The open forms, by their row. */
  readonly forms: Mutable<ReadonlyMap<QuestionId, RowForm>>;
  readonly showAll: Mutable<boolean>;
  readonly busy: Mutable<boolean>;
  readonly message: Mutable<string>;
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
    isLoadFailed: createMutable(false),
    rows: createMutable<readonly Row[]>([]),
    forms: createMutable<ReadonlyMap<QuestionId, RowForm>>(new Map()),
    showAll: createMutable(false),
    busy: createMutable(false),
    message: createMutable(""),
    voiceover: createMutable<{ readonly id: QuestionId; readonly input: AudioInputState } | null>(null),
    review,
    confirmBack: createMutable(false),
  };
}

/** The banks that were left with something unsaved, until their page opens again, also in a later visit to the editor. */
const kept = new Map<JigId, QuestionBankState>();

/** Whether a bank that was left has something unsaved, which goes with the browser's page. */
export const hasUnsavedBank = (): boolean => [...kept.values()].some(isUnsaved);

/** The bank of a built JIG, as it was left when something in it is not saved yet. */
export function openQuestionBank(editor: AssetEditState): QuestionBankState {
  const left = kept.get(editor.jigId);
  kept.delete(editor.jigId);
  // The same parts, so that an upload or a save that is under way still arrives.
  return left === undefined ? createQuestionBank(editor) : { ...left, editor };
}

/** The page goes: what is not saved waits for the next visit, and the recorder lets go of the microphone. */
export function leaveQuestionBank(state: QuestionBankState): void {
  const audio = state.voiceover.get()?.input.mode.get().kind;
  if (audio === "Recording") notice(STR_RECORDING_LOST);
  closeVoiceover(state);
  // The voiceover that is being uploaded becomes a change.
  if (state.review !== undefined || (audio !== "Uploading" && !isUnsaved(state))) return;
  kept.set(state.editor.jigId, state);
  // A save that is under way goes on.
  if (!state.busy.get()) notice(STR_NOT_SAVED);
}

/** Unsaved questions stay as they are; only what is saved is read again. */
export async function loadBank(state: QuestionBankState): Promise<void> {
  const { editor, review } = state;
  state.isLoadFailed.set(false);
  const data = await (review === undefined ? fetchBank : loadDraftBank)(editor);
  if (data === undefined) {
    state.isLoadFailed.set(state.data.get() === null && !editor.aiUnfinished.get());
    return;
  }
  if (!isUnsaved(state)) {
    state.rows.set(
      data.bank.questions.map(({ id, question, answer, source_ref, audio }) => ({ id, question, answer, sourceRef: source_ref, audio, proposal: null })),
    );
  }
  state.data.set(data);
}

function updateRow(state: QuestionBankState, id: QuestionId, change: (row: Row) => Row): void {
  state.rows.update((rows) => rows.map((row) => (row.id === id ? change(row) : row)));
}

export function addRow(state: QuestionBankState): void {
  const row: Row = { id: crypto.randomUUID(), question: "", answer: "", sourceRef: null, audio: null, proposal: null };
  state.rows.update((rows) => [...rows, row]);
  editRow(state, row);
  state.showAll.set(true);
}

function isBlank({ question, answer }: QuestionAnswer): boolean {
  return trim(question) === "" && trim(answer) === "";
}

function setForm(state: QuestionBankState, id: QuestionId, form: RowForm | null): void {
  state.forms.update((forms) => {
    const next = new Map(forms);
    if (form === null) next.delete(id);
    else next.set(id, form);
    return next;
  });
}

/** Opens the form of a row. */
export function editRow(state: QuestionBankState, { id, question, answer }: Row): void {
  setForm(state, id, { question, answer, isRefused: false });
}

export function typeInRow(state: QuestionBankState, id: QuestionId, typed: Partial<QuestionAnswer>): void {
  const form = state.forms.get().get(id);
  if (form !== undefined) setForm(state, id, { ...form, ...typed });
}

/** Closes the form of a row without its changes. A question that never had a text goes with it. */
export function cancelEdit(state: QuestionBankState, id: QuestionId): void {
  const row = state.rows.get().find((candidate) => candidate.id === id);
  if (row !== undefined && isBlank(row)) deleteRow(state, id);
  else setForm(state, id, null);
}

/** Done of a row's form. An empty question or answer keeps it open, and it says so. */
export function finishEdit(state: QuestionBankState, id: QuestionId): boolean {
  const form = state.forms.get().get(id);
  if (form === undefined) return true;
  const edited = { question: trim(form.question), answer: trim(form.answer) };
  if (edited.question === "" || edited.answer === "") {
    setForm(state, id, { ...form, isRefused: true });
    return false;
  }
  setForm(state, id, null);
  saveRow(state, id, edited);
  return true;
}

/** Everything that is typed becomes part of the questions; new questions without a word go. Whether no form is left. */
function finishForms(state: QuestionBankState): boolean {
  const blank = state.rows.get().filter((row) => isBlank(row) && isBlank(state.forms.get().get(row.id) ?? row));
  for (const { id } of blank) deleteRow(state, id);
  const unfinished = [...state.forms.get().keys()].filter((id) => !finishEdit(state, id));
  if (unfinished.length === 0) return true;
  state.message.set(STR_INCOMPLETE);
  return false;
}

/** Whether leaving now would lose something: a changed question, a form with text, or a proposal without an answer. */
export function isUnsaved(state: QuestionBankState): boolean {
  const rows = state.rows.get();
  return hasChanges(rows, state.data.get(), state.forms.get()) || rows.some(({ proposal }) => proposal !== null);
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
    closeVoiceover(state);
  }
  setForm(state, id, null);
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
 * Accept or reject one row's proposal, or every one. A question whose voiceover is being recorded or uploaded keeps its
 * text until that is done.
 */
export function answerProposal(state: QuestionBankState, answer: "accept" | "reject", id?: QuestionId): void {
  const open = state.voiceover.get()?.id;
  const isOpenAccepted = open !== undefined && (id ?? open) === open && state.rows.get().some((row) => row.id === open && row.proposal !== null);
  if (answer === "accept" && isOpenAccepted) {
    if (isRecording(state)) return;
    closeVoiceover(state);
  }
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

/** Closes the recorder, and lets go of the microphone. */
function closeVoiceover(state: QuestionBankState): void {
  const open = state.voiceover.get();
  if (open === null) return;
  open.input.recorder.close();
  state.voiceover.set(null);
}

/** Opens the voiceover recorder of a question instead of the open one, or closes it. */
export function toggleVoiceover(state: QuestionBankState, id: QuestionId): void {
  if (isRecording(state)) return;
  const wasOpen = state.voiceover.get()?.id === id;
  closeVoiceover(state);
  if (wasOpen) return;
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
    .filter((row) => !isBlank(row))
    .map(({ id, question, answer, sourceRef, audio }) => ({ id, question, answer, source_ref: sourceRef, audio }));
}
export function currentQuestions(state: QuestionBankState): QuestionInput[] {
  return questionsOf(state.rows.get());
}

function isSameAudio(a: Audio | null, b: Audio | null): boolean {
  return a === null || b === null ? a === b : a.id === b.id && a.lib === b.lib;
}

/** has_changes: whether something is not saved yet, also in an open form. A row without text does not count. */
export function hasChanges(rows: readonly Row[], data: QuestionBankResponse | null, forms: ReadonlyMap<QuestionId, RowForm> = new Map()): boolean {
  if (data === null) return false;
  const now = questionsOf(rows.map((row) => ({ ...row, ...typedText(forms.get(row.id)) })));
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

function typedText(form: RowForm | undefined): Partial<QuestionAnswer> {
  return form === undefined ? {} : { question: trim(form.question), answer: trim(form.answer) };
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
  failure: (status: number) => string = statusText,
): Promise<void> {
  state.busy.set(true);
  state.message.set(message);
  const { result, status } = await request();
  // A 401 or 403 leaves the page.
  await sideEffectStatusCode(status);
  state.busy.set(false);
  if (result.ok) await onAnswer(result.value);
  else state.message.set(failure(status));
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

/** drop_word_puzzles: deletes the JIG's Word Puzzles activities. */
export async function dropWordPuzzles(state: QuestionBankState): Promise<void> {
  const { editor } = state;
  const { client } = editor.deps;
  const drop = (): void => {
    state.message.set("");
    state.data.update((data) => data && { ...data, activities: data.activities.filter(({ kind }) => kind !== "WordPuzzles") });
  };
  const [first, ...others] = editor.jig.modules.get().filter(({ kind }) => kind === "WordPuzzles");
  if (first === undefined) {
    drop();
    return;
  }
  const remove = ({ id }: LiteModule) => client.withAuthStatus("module.Delete", { module_id: id }, { jigId: editor.jigId });
  const removeAll = async (): ReturnType<typeof remove> => {
    let answer = await remove(first);
    for (const module of others) if (answer.result.ok) answer = await remove(module);
    return answer;
  };
  await busyRequest(state, STR_REMOVING, removeAll, drop, () => STR_NOT_REMOVED);
  await refreshEditor(editor, []);
}

/** save: with what is typed in the open forms. Nothing is sent while a voiceover is recorded or a question is unfinished or too long. */
export async function saveBank(state: QuestionBankState, thenGoOn = false): Promise<void> {
  if (isRecording(state) || !finishForms(state)) return;
  const { editor } = state;
  // What the voiceovers of changed questions need to be checked for, which the messages of the save would hide.
  const warning = state.message.get() === STR_STALE_VOICEOVER ? ` ${STR_STALE_VOICEOVER}` : "";
  const questions = currentQuestions(state);
  const long = questions.findIndex(tooLong);
  if (long !== -1) {
    state.message.set(tooLongMessage(long + 1));
    return;
  }
  await busyRequest(
    state,
    STR_SAVING,
    () => editor.deps.client.withAuthStatus("ai_creator.QuestionBankUpdate", { jig_id: editor.jigId }, { questions }),
    async (bank) => {
      state.message.set((state.review === undefined ? STR_SAVED : STR_SAVED_REVIEW) + warning);
      state.data.update((data) => data && { ...data, bank });
      if (state.review === undefined) await refreshEditor(editor, activityModules(editor));
      if (thenGoOn) await goOn(state);
    },
    saveFailedText,
  );
}

/** go_on: opens the sidebar, where the JIG can be previewed, or in a review approves the questions. */
async function goOn({ editor, review, busy, message }: QuestionBankState): Promise<void> {
  if (review === undefined) {
    // Not over another page that was opened meanwhile.
    if (jigEditRoute(editor.route.get()) === "QuestionBank") openSidebar(editor);
    return;
  }
  busy.set(true);
  const { result, status } = await editor.deps.client.withAuthStatus("ai_creator.Approve", { ai_creator_job_id: review.jobId });
  busy.set(false);
  // 409: approved already, in another tab.
  if (result.ok || status === 409) review.onApproved();
  else message.set(status === 400 ? STR_TOO_FEW : STR_NOT_APPROVED);
}

/** ready: saves what is not saved, then goes on. */
export async function bankReady(state: QuestionBankState): Promise<void> {
  if (isRecording(state)) return;
  if (state.forms.get().size > 0 || hasChanges(state.rows.get(), state.data.get())) await saveBank(state, true);
  else await goOn(state);
}

/** show_unavailable: going back to the brief failed. */
export function showUnavailable(state: QuestionBankState): void {
  state.message.set(STR_UNAVAILABLE);
}

// ---------- what the page shows ----------

/** kinds: the activities of the JIG; in a review the ones asked for. */
function shownKinds(isReview: boolean, data: QuestionBankResponse): readonly ModuleKind[] {
  const kinds = isReview ? data.bank.brief.activities : data.activities.map(({ kind }) => kind);
  return ACTIVITY_KINDS.filter((kind) => kinds.includes(kind));
}

/** rows_js: a proposal counts for what a row can go in and for its length, before it is accepted. */
export function bankRows(isReview: boolean, rows: readonly Row[], data: QuestionBankResponse | null): readonly BankRow[] {
  if (data === null) return [];
  const kinds = shownKinds(isReview, data);
  const fits = computeFits(rows.map((row) => row.proposal ?? row), bankWordLanguage(data.bank));
  return rows.map((row, at) => ({ ...row, tooLong: tooLong(row.proposal ?? row), fits: kinds.map((kind) => ({ label: shortLabel(kind), fits: fits[at]?.includes(kind) === true })) }));
}

/** notice: how many questions Word Puzzles can use. */
export function bankNotice(isReview: boolean, all: readonly Row[], data: QuestionBankResponse | null): Notice {
  if (data === null) return NO_NOTICE;
  const kinds = shownKinds(isReview, data);
  if (!kinds.includes("WordPuzzles")) return NO_NOTICE;
  const rows = all.filter((row) => !isBlank(row));
  const fits = computeFits(rows, bankWordLanguage(data.bank)).map((fitting) => fitting.includes("WordPuzzles"));
  const misfits = rows.filter((_row, at) => fits[at] !== true);
  const fitting = rows.length - misfits.length;
  const others = kinds.length - 1;
  if (fitting < minQuestionsFor("WordPuzzles")) {
    const tooFew = `Only **${fitting}** ${fitting === 1 ? "question has an answer that fits" : "questions have answers that fit"} Word Puzzles, so it`;
    if (isReview) return { text: `${tooFew} will be left out.`, shorten: true, drop: "" };
    return { text: `${tooFew} would be very short.`, shorten: true, drop: others === 0 ? "" : `Use ${count(others, "activity", "activities")} instead` };
  }
  if (misfits.length === 0) return NO_NOTICE;
  const isOne = misfits.length === 1;
  const [min, max] = SUGGESTION_LENGTH_LIMITS;
  const reason = misfits.every(({ answer }) => /\s/.test(trim(answer)))
    ? `${isOne ? "its answer is" : "their answers are"} more than one word`
    : `an answer there is one word of ${min} to ${max} letters, used once`;
  const elsewhere = others === 0 ? "" : ` ${isOne ? "It'll" : "They'll"} go in the other ${count(others, "activity", "activities")}.`;
  return { text: `**${count(misfits.length, "question", "questions")} can't go in Word Puzzles** — ${reason}.${elsewhere}`, shorten: true, drop: "" };
}

function count(number: number, one: string, many: string): string {
  return `${number} ${number === 1 ? one : many}`;
}

export function sourceLine(data: QuestionBankResponse | null): string {
  if (data === null) return "";
  if (data.bank.sources.length === 0) return STR_WRITTEN_BY_AI;
  return `Written from **${data.bank.sources.map(({ name }) => name).join(", ")}**. Each question shows where it came from.`;
}

export function kicker(isReview: boolean, rows: readonly Row[], isLoaded: boolean): string {
  if (!isLoaded) return "QUESTION BANK";
  const questions = count(rows.filter((row) => !isBlank(row)).length, "QUESTION", "QUESTIONS");
  return isReview ? questions : `QUESTION BANK READY · ${questions}`;
}
