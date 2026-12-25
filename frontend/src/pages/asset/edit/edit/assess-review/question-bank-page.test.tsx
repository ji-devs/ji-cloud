// The mounted question bank page: the row of the voiceover recorder, which button can be pressed when, and "Ready" and
// "Done" of the two Assess & Review pages.
import { render, type JSX } from "@solidjs/web";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { AssetEditState } from "../state";
import { editorWith, JIG, module, questionBank, settle, stubServer, type Server } from "../testing";
import { OverlayContainer } from "../../../../../ui/overlay-container/overlay-container";
import { createQuestionBank, type Review } from "./question-bank";
import { QuestionBankPage } from "./question-bank-page";
import { SettingsPage } from "./settings-page";

const recorder = vi.hoisted(() => ({ start: vi.fn(), stop: vi.fn(), close: vi.fn() }));
vi.mock("../../../../../module/systems/audio-input/recorder", () => ({ createAudioRecorder: () => recorder }));

const BANK = `/v1/jig/${JIG}/question-bank`;
let server: Server;
let editor: AssetEditState;
let review: Review | undefined;
let dispose = (): void => undefined;
beforeEach(() => {
  server = stubServer();
  server.on(`GET ${BANK}/draft`, { body: questionBank(["CardQuiz", "Matching"]) });
  recorder.start.mockResolvedValue(undefined);
  review = undefined;
  editor = editorWith([module(1, "Cover"), module(2, "CardQuiz"), null], "QuestionBank");
});
afterEach(async () => {
  dispose();
  document.body.innerHTML = "";
  localStorage.clear();
  await settle();
});

async function mount(page: () => JSX.Element): Promise<void> {
  dispose = render(page, document.body.appendChild(document.createElement("div")));
  await settle();
}
const mountBank = (): Promise<void> => mount(() => <QuestionBankPage state={createQuestionBank(editor, review)} />);

function button(name: string, within: ParentNode = document): HTMLButtonElement {
  const found = [...within.querySelectorAll("button")].filter((element) => element.title === name || element.textContent === name);
  if (found.length !== 1 || found[0] === undefined) throw new Error(`${found.length} buttons "${name}"`);
  return found[0];
}
async function press(element: HTMLElement): Promise<void> {
  element.click();
  await settle();
}
const rows = (): HTMLTableRowElement[] => [...document.querySelectorAll<HTMLTableRowElement>("tbody > tr")];
const texts = (): string[] => rows().map((row) => row.textContent ?? "");
const input = (): HTMLElement | null => document.querySelector('[data-component="AudioInput"]');

it("the voiceover button opens the recorder under its row and says what the question has", async () => {
  await mountBank();
  const [first, second] = rows();
  if (first === undefined || second === undefined) throw new Error("rows");
  const record = button("Record a voiceover", first);
  const change = button("Voiceover recorded: listen or change it", second);
  expect([record.textContent, change.textContent]).toEqual(["🎤", "🔊"]);
  expect(record.getAttribute("aria-expanded")).toBe("false");
  await press(change);
  expect(texts()[2]).toContain("Voiceover: read this question aloud in your own voice");
  expect(rows()[2]?.contains(input())).toBe(true);
  expect(input()?.dataset["mode"]).toBe("success");
  expect([record, change].map((element) => element.getAttribute("aria-expanded"))).toEqual(["false", "true"]);
  await press(record);
  expect(texts()[1]).toContain("Voiceover:");
  expect(rows()[1]?.contains(input())).toBe(true);
  expect(input()?.dataset["mode"]).toBe("default");
  expect(rows()).toHaveLength(3);
  await press(record);
  expect(input()).toBeNull();
  expect(rows()).toHaveLength(2);
});

it("a recording goes on when a question above it is deleted", async () => {
  await mountBank();
  await press(button("Voiceover recorded: listen or change it"));
  await press(input()?.querySelector<HTMLElement>('[data-slot="delete"] button') ?? document.body);
  await press(button("Record", input() ?? document));
  expect(recorder.start).toHaveBeenCalledTimes(1);
  const before = input();
  expect(before?.dataset["mode"]).toBe("active");
  await press(button("Edit", rows()[0]));
  await press(button("Delete", rows()[0]));
  expect(rows()).toHaveLength(2);
  expect(input()).toBe(before);
  expect(rows()[1]?.contains(before)).toBe(true);
  expect(before?.dataset["mode"]).toBe("active");
});

it("Save changes needs a change, Ready needs a question, and both wait for an open proposal", async () => {
  server.hold(`GET ${BANK}/draft`, { body: questionBank(["CardQuiz"]) });
  await mountBank();
  expect([button("Save changes").disabled, button("Ready →").disabled]).toEqual([true, true]);
  dispose();
  server.on(`GET ${BANK}/draft`, { body: questionBank(["CardQuiz"]) });
  await mountBank();
  const save = button("Save changes");
  const ready = button("Ready →");
  expect([save.disabled, ready.disabled]).toEqual([true, false]);
  expect([save.title, ready.title]).toEqual(["", "Open the side panel to preview your JIG"]);
  await press(ready);
  expect(editor.sidebarRequests.get()).toBe(1);
  const { bank } = questionBank(["CardQuiz"]);
  const questions = bank.questions.map((question) => ({ ...question, answer: "a".repeat(41) }));
  server.on(`POST ${BANK}/regenerate`, { body: { proposed_bank: { ...bank, questions }, changed: [bank.questions[0]?.id], sources_expired: false } });
  await press(button("↻ Regenerate all"));
  expect([save.disabled, ready.disabled]).toEqual([true, true]);
  expect([save.title, ready.title]).toEqual(Array(2).fill("Accept or reject the proposed changes first"));
  expect(texts().map((text) => text.includes("Too long for the cards. Shorten it with ✎ or ↻."))).toEqual([true, false]);
  await press(button("Accept all"));
  expect([save.disabled, ready.disabled]).toEqual([false, false]);
});

it("the source line marks the names of the sources", async () => {
  await mountBank();
  const names = [...document.querySelectorAll("strong")].map((element) => element.textContent);
  expect(names).toEqual(["Lesson.pdf"]);
});

it("the form takes 80 and 40 characters", async () => {
  await mountBank();
  await press(button("Edit", rows()[0]));
  expect([...document.querySelectorAll("form input")].map((field) => field.getAttribute("maxlength"))).toEqual(["80", "40"]);
});

it("a change of the rows leaves what is typed in the open form", async () => {
  await mountBank();
  await press(button("Edit", rows()[1]));
  const typed = document.querySelector<HTMLInputElement>("form input");
  if (typed === null) throw new Error("no form");
  typed.value = "Typed";
  typed.dispatchEvent(new Event("input", { bubbles: true }));
  // A recorder opens above the form, a row is added below it, and the AI proposes another text for the row itself.
  await press(button("Record a voiceover"));
  await press(button("+ Add a question"));
  const { bank } = questionBank(["CardQuiz"]);
  const questions = bank.questions.map((question) => ({ ...question, question: "Proposed?" }));
  server.on(`POST ${BANK}/regenerate`, { body: { proposed_bank: { ...bank, questions }, changed: questions.map(({ id }) => id), sources_expired: false } });
  await press(button("↻ Regenerate all"));
  expect(document.body.textContent).toContain("2 proposed changes:");
  expect(document.querySelector("form input")).toBe(typed);
  expect(typed.value).toBe("Typed");
});

it("Change look with the picker open makes the picker again", async () => {
  await mount(() => <SettingsPage editor={editor} />);
  const search = (): HTMLInputElement | null => document.querySelector('[role="dialog"] input[type="search"]');
  await press(button("Change look"));
  const first = search();
  if (first === null) throw new Error("no picker");
  first.value = "zzz";
  first.dispatchEvent(new Event("input", { bubbles: true }));
  await settle();
  expect(document.querySelectorAll('[role="dialog"] img')).toHaveLength(0);
  await press(button("Change look"));
  expect(search()).not.toBe(first);
  expect(search()?.value).toBe("");
  expect(document.querySelectorAll('[role="dialog"] img').length).toBeGreaterThan(0);
});

it("Change look of the preview opens the picker, also when the settings are already open", async () => {
  await mount(() => <SettingsPage editor={editor} />);
  expect(document.querySelector('[role="dialog"]')).toBeNull();
  editor.openThemePicker.set(true);
  await settle();
  expect(document.querySelector('[role="dialog"]')).not.toBeNull();
  await press(button("One activity…"));
  expect(button("Done", document.querySelector('[role="dialog"]') ?? document).disabled).toBe(true);
});

it("Done of the settings page opens the sidebar", async () => {
  await mount(() => <SettingsPage editor={editor} />);
  await press(button("Done"));
  expect(editor.sidebarRequests.get()).toBe(1);
});

it("deleting the first of two new rows leaves the text of the second form", async () => {
  await mountBank();
  await press(button("+ Add a question"));
  await press(button("+ Add a question"));
  const [first, second] = [...document.querySelectorAll("form")].map((form) => form.querySelector("input"));
  if (!first || !second) throw new Error("no forms");
  for (const [field, text] of [[first, "A"], [second, "B"]] as const) {
    field.value = text;
    field.dispatchEvent(new Event("input", { bubbles: true }));
  }
  await settle();
  await press(button("Delete", first.form ?? document));
  expect([...document.querySelectorAll("form")].map((form) => form.querySelector("input")?.value)).toEqual(["B"]);
});

it("the check of a build's questions has its own texts, and asks before it goes back to the brief", async () => {
  const onBack = vi.fn();
  review = { jobId: "00000000-0000-4000-8000-000000000007", onApproved: () => undefined, onBack };
  await mount(() => (
    <>
      <QuestionBankPage state={createQuestionBank(editor, review)} />
      <OverlayContainer />
    </>
  ));
  expect(document.querySelector("h1")?.textContent).toBe("Check your questions");
  expect(button("Create modules").title).toBe("Make the modules from these questions");
  await press(button("Back to the brief"));
  expect(document.body.textContent).toContain("These questions will be deleted. I'll write new ones from your brief.");
  await press(button("Keep these questions"));
  expect(document.querySelector('[data-component="ModalConfirm"]')).toBeNull();
  await press(button("Back to the brief"));
  await press(button("Go back"));
  expect(onBack).toHaveBeenCalledTimes(1);
  expect(document.querySelector('[data-component="ModalConfirm"]')).toBeNull();
});
