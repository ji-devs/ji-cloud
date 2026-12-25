// The question bank and the settings of an Assess & Review JIG: what fits Word Puzzles, the texts above the table,
// the AI's proposals, and the requests with what follows them.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ModuleKind, ProposedBank } from "../../../../../contract/index";
import { jigEditRoute, type AssetEditState } from "../state";
import { editorWith, JIG, jigResponse, module, Q1, Q2, questionBank, settle, spotIds, stubServer, uuid, type Server } from "../testing";
import { createPublishForm, prefilledTag } from "../publish/state";
import { buildStatus } from "../../ai-creator/testing";
import {
  addRow, answerProposal, cancelEdit, editRow, finishEdit, hasUnsavedBank, isUnsaved, leaveQuestionBank, openQuestionBank, typeInRow, bankNotice, bankReady, bankRows, createQuestionBank, currentQuestions, deleteRow, dropWordPuzzles, hasChanges, kicker,
  loadBank, regenerate, saveBank, saveRow, shorten, sourceLine, toggleVoiceover, type QuestionBankState, type Review,
} from "./question-bank";
import { STR_UNAVAILABLE, saveFailedText, statusText } from "./requests";
import { applyTheme, createSettings, examplePlays, loadSettings, openPicker, perPlaySummary, shownQuestions, toggleReshuffle } from "./settings";

let server: Server;
beforeEach(() => {
  server = stubServer();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(settle);

const VOICE = { id: "00000000-0000-4000-8000-0000000000a1", lib: "User" } as const;
const BANK = `/v1/jig/${JIG}/question-bank`;
const DRAFT = `GET /v1/jig/${JIG}/draft`;
const COVER = module(1, "Cover");
const QUIZ = module(2, "CardQuiz");
const PUZZLES = module(3, "WordPuzzles");
const ALL: readonly ModuleKind[] = ["CardQuiz", "Matching", "WordPuzzles"];

const REVIEW: Review = { jobId: uuid(7), onApproved: () => undefined, onBack: () => undefined };

function editor(): AssetEditState {
  const state = editorWith([COVER, QUIZ, PUZZLES, null], "QuestionBank");
  state.jig.modules.set([COVER, QUIZ, PUZZLES]);
  return state;
}

async function loadedBank(activities: readonly ModuleKind[] = ALL, asked = activities, review?: Review): Promise<QuestionBankState> {
  server.on(`GET ${BANK}/draft`, { body: questionBank(activities, asked) });
  const state = createQuestionBank(editor(), review);
  await loadBank(state);
  server.sent.length = 0;
  server.bodies.length = 0;
  return state;
}

it("an answer of an older server gets the defaults of the fields it lacks; one without the bank is none", async () => {
  const { bank, activities } = questionBank(ALL);
  const questions = bank.questions.map(({ id, question, answer }) => ({ id, question, answer }));
  server.on(`GET ${BANK}/draft`, { body: { bank: { questions }, settings: {}, activities } });
  const state = createQuestionBank(editor());
  await loadBank(state);
  expect(location.pathname).toBe("/start");
  expect(state.rows.get().map(({ audio, sourceRef }) => [audio, sourceRef])).toEqual([[null, null], [null, null]]);
  expect(sourceLine(state.data.get())).toBe("Written by AI.");
  expect(state.data.get()?.settings).toEqual({ reshuffle_every_play: true, topic: "" });
  for (const body of [{}, null, { bank: null, settings: {}, activities }, { bank: { questions }, settings: null, activities }, { bank: {}, settings: {}, activities }]) {
    server.on(`GET ${BANK}/draft`, { body });
    const none = createQuestionBank(editor());
    await loadBank(none);
    expect(none.data.get()).toBeNull();
  }
});

describe("the bank page's texts", () => {
  const notice = (state: QuestionBankState): ReturnType<typeof bankNotice> =>
    bankNotice(state.review !== undefined, state.rows.get(), state.data.get());

  it("offer to leave Word Puzzles out when fewer than four answers fit", async () => {
    const state = await loadedBank();
    expect(notice(state)).toEqual({
      text: "Only **1** question has an answer that fits Word Puzzles, so it would be very short.",
      shorten: true,
      drop: "Use 2 activities instead",
    });
  });

  it("count the answers that do not fit, in the singular and the plural", async () => {
    const state = await loadedBank();
    for (const answer of ["Shamash", "Menorah", "Latke"]) {
      addRow(state);
      const id = state.rows.get().at(-1)?.id ?? "";
      saveRow(state, id, { question: "?", answer });
    }
    expect(notice(state)).toEqual({
      text: "**1 question can't go in Word Puzzles** — its answer is more than one word. It'll go in the other 2 activities.",
      shorten: true,
      drop: "",
    });
    addRow(state);
    expect(notice(state).text).toContain("**1 question can't");
    const id = state.rows.get().at(-1)?.id ?? "";
    saveRow(state, id, { question: "?", answer: "Judah Maccabee" });
    expect(notice(state).text).toBe(
      "**2 questions can't go in Word Puzzles** — their answers are more than one word. They'll go in the other 2 activities.",
    );
    saveRow(state, id, { question: "?", answer: "8" });
    expect(notice(state).text).toContain("— an answer there is one word of 3 to 10 letters, used once. They'll go");
  });

  it("say nothing of Word Puzzles that were left out at build", async () => {
    const without = ["CardQuiz", "Matching"] as const;
    expect(notice(await loadedBank(without, ALL)).text).toBe("");
    expect(notice(await loadedBank(without)).text).toBe("");
  });

  it("say in a review that Word Puzzles will be left out, and count the activities that were asked for", async () => {
    const state = await loadedBank([], ALL, REVIEW);
    expect(notice(state)).toEqual({ text: "Only **1** question has an answer that fits Word Puzzles, so it will be left out.", shorten: true, drop: "" });
    for (const answer of ["Shamash", "Menorah", "Latke"]) {
      addRow(state);
      saveRow(state, state.rows.get().at(-1)?.id ?? "", { question: "?", answer });
    }
    expect(notice(state).text).toBe("**1 question can't go in Word Puzzles** — its answer is more than one word. It'll go in the other 2 activities.");
    expect(bankRows(true, state.rows.get(), state.data.get())[0]?.fits.map(({ label }) => label)).toEqual(["MC", "Ma", "WP"]);
    expect(kicker(true, state.rows.get(), true)).toBe("5 QUESTIONS");
  });

  it("name the sources and the number of questions", async () => {
    const state = await loadedBank();
    const data = state.data.get();
    expect(sourceLine(data)).toBe("Written from **Lesson.pdf**. Each question shows where it came from.");
    expect(data && sourceLine({ ...data, bank: { ...data.bank, sources: [] } })).toBe("Written by AI.");
    expect(sourceLine(null)).toBe("");
    expect(kicker(false, state.rows.get(), true)).toBe("QUESTION BANK READY · 2 QUESTIONS");
  });

  it("there are changes when what would be sent differs from what is saved", async () => {
    const state = await loadedBank();
    const changed = (): boolean => hasChanges(state.rows.get(), state.data.get());
    expect(hasChanges([], null)).toBe(false);
    expect(changed()).toBe(false);
    addRow(state);
    expect(changed()).toBe(false);
    saveRow(state, Q1, { question: "New?", answer: "Eight" });
    expect(changed()).toBe(true);
    saveRow(state, Q1, { question: "How many nights is Chanukah?", answer: "Eight" });
    expect(changed()).toBe(false);
    state.rows.update((rows) => rows.map((row) => (row.id === Q2 ? { ...row, audio: { id: uuid(1), lib: "User" } } : row)));
    expect(changed()).toBe(true);
    state.rows.update((rows) => rows.map((row) => (row.id === Q2 ? { ...row, audio: { id: VOICE.id, lib: "User" } } : row)));
    expect(changed()).toBe(false);
    deleteRow(state, Q2);
    expect(changed()).toBe(true);
  });

  it("a row says when its text, or the proposed one, is too long for the cards; characters count, not code units", async () => {
    const state = await loadedBank();
    const tooLong = (): boolean[] => bankRows(false, state.rows.get(), state.data.get()).map((row) => row.tooLong);
    saveRow(state, Q1, { question: ` ${"😀".repeat(80)} `, answer: "a".repeat(40) });
    expect(tooLong()).toEqual([false, false]);
    saveRow(state, Q1, { question: "?", answer: "a".repeat(41) });
    expect(tooLong()).toEqual([true, false]);
    state.rows.update((rows) => rows.map((row) => ({ ...row, proposal: { question: row.id === Q1 ? "?" : "q".repeat(81), answer: "a" } })));
    expect(tooLong()).toEqual([false, true]);
  });

  it("a proposal counts for what a row can go in", async () => {
    const state = await loadedBank();
    state.rows.update((rows) => rows.map((row) => (row.id === Q2 ? { ...row, proposal: { question: "?", answer: "Dreidel" } } : row)));
    const shown = bankRows(false, state.rows.get(), state.data.get());
    expect(shown.map(({ fits }) => fits)).toEqual(
      [1, 2].map(() => [{ label: "MC", fits: true }, { label: "Ma", fits: true }, { label: "WP", fits: true }]),
    );
    expect(bankRows(false, state.rows.get(), null)).toEqual([]);
  });
});

describe("the bank's rows", () => {
  it("a blank row is not sent; a deleted one is gone; the voiceover goes with its question", async () => {
    const state = await loadedBank();
    addRow(state);
    expect(state.showAll.get()).toBe(true);
    expect(currentQuestions(state).map(({ id }) => id)).toEqual([Q1, Q2]);
    deleteRow(state, Q1);
    expect(currentQuestions(state)).toEqual([
      { id: Q2, question: "What do we spin?", answer: "A dreidel with four sides", source_ref: null, audio: { id: "00000000-0000-4000-8000-0000000000a1", lib: "User" } },
    ]);
  });

  it.each([
    ["another question drops the voiceover", "Which toy do we spin?", false],
    ["another answer keeps it", "What do we spin?", true],
  ])("accepting a proposal: %s", async (_name, question, keeps) => {
    const state = await loadedBank();
    const { bank } = questionBank(ALL);
    const questions = bank.questions.map((entry) => (entry.id === Q2 ? { ...entry, question, answer: "A top" } : entry));
    server.on(`POST ${BANK}/regenerate`, { body: { proposed_bank: { ...bank, questions }, changed: [Q2], sources_expired: false } });
    await regenerate(state, Q2);
    answerProposal(state, "accept", Q2);
    const row = currentQuestions(state).find(({ id }) => id === Q2);
    expect(row).toMatchObject({ question, answer: "A top" });
    expect(row?.audio !== null).toBe(keeps);
  });

  it("shorten and regenerate propose changes, which wait for an answer", async () => {
    const state = await loadedBank();
    const value: ProposedBank = { proposed_bank: questionBank(ALL).bank, changed: [Q2], sources_expired: true };
    const questions = value.proposed_bank.questions.map((question) => ({ ...question, answer: "Dreidel" }));
    const release = server.hold(`POST ${BANK}/shorten`, { body: { ...value, proposed_bank: { ...value.proposed_bank, questions }, sources_expired: false } });
    const done = shorten(state);
    expect([state.busy.get(), state.message.get()]).toEqual([true, "Shortening…"]);
    release();
    await done;
    expect(server.bodies).toEqual([{ questions: currentQuestions(state) }]);
    expect([state.busy.get(), state.message.get()]).toEqual([false, ""]);
    // Only the rows named as changed.
    expect(state.rows.get().map(({ proposal }) => proposal?.answer)).toEqual([undefined, "Dreidel"]);
    answerProposal(state, "reject", Q2);
    expect(state.rows.get()[1]).toMatchObject({ answer: "A dreidel with four sides", proposal: null });
    server.on(`POST ${BANK}/regenerate`, { body: value });
    await regenerate(state, Q2);
    expect(server.bodies.at(-1)).toMatchObject({ question_id: Q2 });
    expect(state.message.get()).toBe("Your uploaded lesson has expired, so I wrote these from the topic.");
    answerProposal(state, "accept");
    expect(state.rows.get().every(({ proposal }) => proposal === null)).toBe(true);
    server.on(`POST ${BANK}/regenerate`, { body: { ...value, changed: [], sources_expired: false } });
    await regenerate(state, null);
    expect(state.message.get()).toBe("No changes were proposed.");
  });

  it("a refused request says why", async () => {
    const state = await loadedBank();
    server.on(`PUT ${BANK}`, { status: 429 });
    await saveBank(state);
    expect(state.message.get()).toBe(statusText(429));
    expect(statusText(400)).toContain("(up to 80 and 40 characters)");
    expect(saveFailedText(500)).toBe("Your changes couldn't be saved. Check your connection and try again.");
    expect([500, 503].map(statusText)).toEqual([STR_UNAVAILABLE, STR_UNAVAILABLE]);
    expect(server.sent).toEqual([`PUT ${BANK}`]);
    expect(state.busy.get()).toBe(false);
  });
});

describe("the open forms", () => {
  const texts = (state: QuestionBankState): string[] => state.rows.get().map(({ question }) => question);

  it("Cancel takes away a new question; Done without an answer keeps the form and says so", async () => {
    const state = await loadedBank();
    addRow(state);
    const id = state.rows.get().at(-1)?.id ?? "";
    typeInRow(state, id, { question: "New?" });
    expect(finishEdit(state, id)).toBe(false);
    expect(state.forms.get().get(id)).toEqual({ question: "New?", answer: "", isRefused: true });
    cancelEdit(state, id);
    expect([texts(state), state.forms.get().size]).toEqual([["How many nights is Chanukah?", "What do we spin?"], 0]);
    const [first] = state.rows.get();
    if (first === undefined) throw new Error("no row");
    editRow(state, first);
    typeInRow(state, first.id, { question: "Else?" });
    cancelEdit(state, first.id);
    expect(texts(state)[0]).toBe("How many nights is Chanukah?");
  });

  it("Save takes what is typed along, drops empty new questions, and waits for unfinished ones", async () => {
    const state = await loadedBank();
    server.on(`PUT ${BANK}`, { body: questionBank(ALL).bank });
    server.on(DRAFT, { body: jigResponse([COVER, QUIZ]) });
    addRow(state);
    addRow(state);
    const id = state.rows.get().at(-1)?.id ?? "";
    typeInRow(state, id, { question: "New?" });
    await saveBank(state);
    expect(server.sent).toEqual([]);
    expect(state.message.get()).toContain("needs both");
    typeInRow(state, id, { answer: " Latke " });
    expect(isUnsaved(state)).toBe(true);
    await saveBank(state);
    expect(server.bodies[0]).toMatchObject({ questions: [{ id: Q1 }, { id: Q2 }, { id, question: "New?", answer: "Latke" }] });
    expect([state.rows.get().length, state.forms.get().size]).toEqual([3, 0]);
  });

  it("what is not saved is there again on the next visit", async () => {
    const state = await loadedBank();
    leaveQuestionBank(state);
    expect(openQuestionBank(state.editor)).not.toBe(state);
    saveRow(state, Q1, { question: "New?", answer: "Eight" });
    leaveQuestionBank(state);
    expect(hasUnsavedBank()).toBe(true);
    // Also in another visit to the editor.
    const again = openQuestionBank(editor());
    expect(hasUnsavedBank()).toBe(false);
    await loadBank(again);
    expect(texts(again)[0]).toBe("New?");
    expect(isUnsaved(again)).toBe(true);
  });

  it("a bank that cannot be loaded says so", async () => {
    server.on(`GET ${BANK}/draft`, { status: 500 });
    const state = createQuestionBank(editor());
    await loadBank(state);
    expect([state.isLoadFailed.get(), kicker(false, [], false)]).toEqual([true, "QUESTION BANK"]);
    server.on(`GET ${BANK}/draft`, { body: questionBank(ALL) });
    await loadBank(state);
    expect([state.isLoadFailed.get(), state.rows.get().length]).toEqual([false, 2]);
  });
});

describe("the voiceover of a question", () => {
  const RECORDING = "Finish the voiceover you're recording first.";
  const open = (state: QuestionBankState): string | undefined => state.voiceover.get()?.id;
  const audioOf = (state: QuestionBankState, id: string) => state.rows.get().find((row) => row.id === id)?.audio;

  it("the button opens the recorder with the question's audio, moves it to another question, and closes it", async () => {
    const state = await loadedBank();
    toggleVoiceover(state, Q2);
    expect(open(state)).toBe(Q2);
    expect(state.voiceover.get()?.input.options.extAudio?.()).toEqual(VOICE);
    toggleVoiceover(state, Q1);
    expect(open(state)).toBe(Q1);
    expect(state.voiceover.get()?.input.options.extAudio?.()).toBeNull();
    toggleVoiceover(state, Q1);
    expect(open(state)).toBeUndefined();
  });

  it("a new or deleted audio goes to its question and clears the message", async () => {
    const state = await loadedBank();
    toggleVoiceover(state, Q1);
    const options = state.voiceover.get()?.input.options;
    state.message.set("x");
    options?.onAdd?.({ id: uuid(5), lib: "User" });
    expect([audioOf(state, Q1), audioOf(state, Q2), state.message.get()]).toEqual([{ id: uuid(5), lib: "User" }, VOICE, ""]);
    options?.onDelete?.();
    expect(audioOf(state, Q1)).toBeNull();
    expect(currentQuestions(state)[0]?.audio).toBeNull();
  });

  it.each(["Recording", "Uploading"] as const)("while it is %s, save, Ready, delete and the button wait", async (kind) => {
    const state = await loadedBank();
    toggleVoiceover(state, Q1);
    state.voiceover.get()?.input.mode.set({ kind });
    const attempts: (() => unknown)[] = [
      () => saveBank(state),
      () => bankReady(state),
      () => deleteRow(state, Q1),
      () => toggleVoiceover(state, Q1),
      () => toggleVoiceover(state, Q2),
    ];
    for (const attempt of attempts) {
      state.message.set("");
      await attempt();
      expect(state.message.get()).toBe(RECORDING);
    }
    expect(open(state)).toBe(Q1);
    expect(state.rows.get()).toHaveLength(2);
    expect([server.sent, state.editor.sidebarRequests.get()]).toEqual([[], 0]);
    // Another question can go.
    deleteRow(state, Q2);
    expect(state.rows.get()).toHaveLength(1);
    // Its own proposal waits too; that of another question does not touch it.
    state.rows.update((rows) => rows.map((row) => ({ ...row, proposal: { question: "New?", answer: "Eight" } })));
    answerProposal(state, "accept", Q2);
    expect(open(state)).toBe(Q1);
    for (const id of [undefined, Q1]) {
      state.message.set("");
      answerProposal(state, "accept", id);
      expect([open(state), state.message.get(), state.rows.get()[0]?.question]).toEqual([Q1, RECORDING, "How many nights is Chanukah?"]);
    }
    state.voiceover.get()?.input.mode.set({ kind: "Empty" });
    answerProposal(state, "accept", Q1);
    expect(open(state)).toBeUndefined();
  });

  it("deleting its question closes the recorder", async () => {
    const state = await loadedBank();
    toggleVoiceover(state, Q1);
    deleteRow(state, Q1);
    expect(open(state)).toBeUndefined();
  });

  it("a changed question warns about its voiceover, a changed answer does not", async () => {
    const state = await loadedBank();
    saveRow(state, Q2, { question: "What do we spin?", answer: "A top" });
    saveRow(state, Q1, { question: "New?", answer: "Eight" });
    expect(state.message.get()).toBe("");
    saveRow(state, Q2, { question: "What spins?", answer: "A top" });
    expect(state.message.get()).toBe("You changed a question that has a voiceover. Check that the recording still matches.");
    expect(audioOf(state, Q2)).toEqual(VOICE);
  });
});

describe("after a change the editor loads the JIG again", () => {
  it("save: the draft, then pictures of the activities; it stays on the page", async () => {
    const state = await loadedBank();
    server.on(`PUT ${BANK}`, { body: questionBank(ALL).bank });
    server.on(DRAFT, { body: jigResponse([COVER, QUIZ]) });
    await saveBank(state);
    await settle();
    expect(server.sent[0]).toBe(`PUT ${BANK}`);
    expect(server.sent.slice(1)).toEqual([DRAFT, `SCREENSHOT ${QUIZ.id}`, `SCREENSHOT ${PUZZLES.id}`]);
    expect(state.message.get()).toBe("Saved. Every activity now uses these questions.");
    expect(jigEditRoute(state.editor.route.get())).toBe("QuestionBank");
    expect(state.editor.sidebarRequests.get()).toBe(0);
    expect(spotIds(state.editor)).toEqual([COVER.id, QUIZ.id, null]);
  });

  it("a question that is too long stops the save; the number counts the questions that are sent", async () => {
    const state = await loadedBank();
    saveRow(state, Q1, { question: "", answer: " " });
    saveRow(state, Q2, { question: "What do we spin?", answer: "a".repeat(41) });
    await saveBank(state);
    expect(server.sent).toEqual([]);
    expect([state.busy.get(), state.message.get()]).toEqual([
      false,
      "Question 1 is too long for the cards. Keep questions to 80 characters and answers to 40.",
    ]);
  });

  it("Ready opens the sidebar: at once without changes, else when the editor has the saved JIG, and not when the save fails", async () => {
    const state = await loadedBank();
    const requests = (): number => state.editor.sidebarRequests.get();
    await bankReady(state);
    expect([server.sent, requests()]).toEqual([[], 1]);
    saveRow(state, Q1, { question: "New?", answer: "Eight" });
    server.on(`PUT ${BANK}`, { status: 400 });
    await bankReady(state);
    expect([server.sent, requests()]).toEqual([[`PUT ${BANK}`], 1]);
    const { bank } = questionBank(ALL);
    server.on(`PUT ${BANK}`, { body: { ...bank, questions: bank.questions.map((entry) => (entry.id === Q1 ? { ...entry, question: "New?" } : entry)) } });
    const release = server.hold(DRAFT, { body: jigResponse([COVER]) });
    const done = bankReady(state);
    await settle();
    expect(requests()).toBe(1);
    release();
    await done;
    expect(requests()).toBe(2);
    expect(hasChanges(state.rows.get(), state.data.get())).toBe(false);
  });

  it("without Word Puzzles: deletes the activity, then loads, without pictures; a failure says so and leaves it", async () => {
    const state = await loadedBank();
    server.on(DRAFT, { body: jigResponse([COVER, QUIZ, PUZZLES]) });
    server.on(`DELETE /v1/module/draft/${PUZZLES.id}`, { status: 500 });
    const signs = (): unknown => bankRows(false, state.rows.get(), state.data.get())[0]?.fits.map(({ label }) => label);
    await dropWordPuzzles(state);
    expect([state.message.get(), signs()]).toEqual(["Word Puzzles couldn't be taken out. Check your connection and try again.", ["MC", "Ma", "WP"]]);
    server.sent.length = 0;
    server.on(`DELETE /v1/module/draft/${PUZZLES.id}`, { status: 204 });
    server.on(DRAFT, { body: jigResponse([COVER, QUIZ]) });
    await dropWordPuzzles(state);
    expect(server.sent).toEqual([`DELETE /v1/module/draft/${PUZZLES.id}`, DRAFT]);
    expect([state.message.get(), signs()]).toEqual(["", ["MC", "Ma"]]);
    await dropWordPuzzles(state);
    expect(server.sent).toHaveLength(2);
  });
});

describe("the settings page", () => {
  it("the reshuffle switch shows at once, and goes back when the request fails", async () => {
    const state = createSettings(editor());
    const path = `PATCH /v1/jig/${JIG}/assess-review`;
    const release = server.hold(path, { status: 500 });
    const done = toggleReshuffle(state);
    expect([state.reshuffle.get(), state.isReshuffleBusy.get()]).toEqual([false, true]);
    release();
    await done;
    expect(server.bodies).toEqual([{ reshuffle_every_play: false }]);
    expect(state.reshuffle.get()).toBe(true);
    state.editor.jig.assessReview.set({ reshuffle_every_play: true, topic: "" });
    server.on(path, { body: { reshuffle_every_play: false, topic: "" } });
    await toggleReshuffle(state);
    expect([state.reshuffle.get(), state.editor.jig.assessReview.get()?.reshuffle_every_play]).toEqual([false, false]);
  });

  it("a theme for one activity: the request, the draft, its picture, then the picker closes", async () => {
    const page = editor();
    const state = createSettings(page);
    openPicker(state);
    expect(state.picked.get()).toBe(page.jig.theme.get());
    state.picked.set("Denim");
    state.applyTo.set(QUIZ.id);
    const path = `PUT /v1/jig/${JIG}/assess-review/theme`;
    await applyTheme(state);
    expect([state.error.get(), state.picker.get(), state.busy.get()]).toEqual(["The look couldn't be changed. Check your connection and try again.", true, false]);
    server.on(path, { status: 204 });
    const release = server.hold(DRAFT, { body: jigResponse([COVER, QUIZ]) });
    const done = applyTheme(state);
    await settle();
    expect(state.picker.get()).toBe(true);
    release();
    await done;
    expect(server.sent[0]).toBe(path);
    expect(server.sent[1]).toBe(path);
    expect(server.sent.slice(2)).toEqual([DRAFT, `SCREENSHOT ${QUIZ.id}`]);
    expect(server.bodies[1]).toEqual({ theme: "Denim", module_ids: [QUIZ.id] });
    expect([state.error.get(), state.picker.get()]).toEqual(["", false]);
    // The next time it is for all activities again.
    openPicker(state);
    expect([state.applyTo.get(), state.isForOne.get()]).toEqual([null, false]);
  });

  it("a theme for one activity needs the activity; the picker that was opened again meanwhile stays", async () => {
    const state = createSettings(editor());
    openPicker(state);
    state.isForOne.set(true);
    await applyTheme(state);
    expect(server.sent).toEqual([]);
    state.isForOne.set(false);
    const release = server.hold(`PUT /v1/jig/${JIG}/assess-review/theme`, { status: 204 });
    server.on(DRAFT, { body: jigResponse([COVER, QUIZ]) });
    const done = applyTheme(state);
    state.picker.set(false);
    openPicker(state);
    release();
    await done;
    expect(state.picker.get()).toBe(true);
  });

  it("shows two plays of the bank", async () => {
    server.on(`GET ${BANK}/draft`, { body: questionBank(["CardQuiz", "Matching"]) });
    const state = createSettings(editor());
    expect(examplePlays(state.data.get(), JIG, true)).toEqual([]);
    await loadSettings(state);
    const plays = examplePlays(state.data.get(), JIG, true);
    expect(examplePlays(state.data.get(), JIG, false)).toHaveLength(1);
    expect(plays.map((play) => play.map(({ label }) => label))).toEqual([["Multiple Choice", "Matching"], ["Multiple Choice", "Matching"]]);
    expect(plays.flat().every(({ questions }) => questions.every((n) => n === 1 || n === 2))).toBe(true);
    expect(perPlaySummary(state.data.get())).toBe("4 MC · 4 Ma");
  });

  it("three numbers show, the highlighted one always among them", () => {
    expect(shownQuestions([1, 2, 3, 4], 7)).toEqual([1, 2, 3]);
    expect(shownQuestions([1, 2, 3, 7], 7)).toEqual([1, 2, 7]);
    expect(shownQuestions([7, 2, 3, 4], 7)).toEqual([7, 2, 3]);
  });
});

it("the publish page's tags go with a changed text, and are not there once the JIG is published", () => {
  const data = { categories: [], categoryLabels: new Map(), ages: [], resourceTypes: [] };
  const page = editor();
  page.jig.assessReview.set({ reshuffle_every_play: true, topic: "" });
  page.jig.description.set("By AI");
  const form = createPublishForm(page, data, () => undefined);
  const tags = ["By AI", "By me"].map((text) => prefilledTag(form, "description", text, "tag"));
  page.jig.publishedAt.set("2026-01-01T00:00:00Z");
  expect([tags, createPublishForm(page, data, () => undefined).prefilled]).toEqual([["tag", ""], undefined]);
});

it("a build that never finished opens the AI Creator's panel, and there is no bank; a review has it", async () => {
  server.on(`GET ${BANK}/draft`, { body: { ...questionBank(ALL), unfinished_job: uuid(7) } });
  const state = createQuestionBank(editor());
  await loadBank(state);
  expect([state.data.get(), state.editor.aiUnfinished.get()]).toEqual([null, true]);
  const review = createQuestionBank(editor(), REVIEW);
  await loadBank(review);
  expect([review.rows.get().length, review.editor.aiUnfinished.get()]).toEqual([2, false]);
});

describe("the check of a build's questions", () => {
  const APPROVE = `POST /v1/ai-creator/build/${uuid(7)}/approve`;
  const approved = vi.fn();
  const review = (): Promise<QuestionBankState> => loadedBank([], ALL, { ...REVIEW, onApproved: approved });
  beforeEach(() => approved.mockClear());

  it("a save changes only the bank; Create modules saves first, then approves", async () => {
    const state = await review();
    server.on(`PUT ${BANK}`, { body: questionBank([], ALL).bank });
    await saveBank(state);
    expect(server.sent).toEqual([`PUT ${BANK}`]);
    expect(state.message.get()).toBe("Saved.");
    server.on(APPROVE, { body: buildStatus() });
    saveRow(state, Q1, { question: "New?", answer: "Eight" });
    server.sent.length = 0;
    await bankReady(state);
    expect(server.sent).toEqual([`PUT ${BANK}`, APPROVE]);
    expect(approved).toHaveBeenCalledTimes(1);
    expect([state.busy.get(), state.editor.sidebarRequests.get()]).toEqual([false, 0]);
  });

  it.each([
    [409, true, ""],
    [400, false, "There are too few questions for your activities. Add some more, then build your JIG."],
    [500, false, "Your activities couldn't be made. Check your connection and try again."],
  ])("a %d of the approval: goes on %s, says %o", async (status, goesOn, message) => {
    const state = await review();
    server.on(APPROVE, { status, body: {} });
    await bankReady(state);
    expect(approved).toHaveBeenCalledTimes(goesOn ? 1 : 0);
    expect(state.message.get()).toBe(message);
  });

  it("a save that fails approves nothing", async () => {
    const state = await review();
    saveRow(state, Q1, { question: "New?", answer: "Eight" });
    await bankReady(state);
    expect(server.sent).toEqual([`PUT ${BANK}`]);
    expect(approved).not.toHaveBeenCalled();
  });
});
