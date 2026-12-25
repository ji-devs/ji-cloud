import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { bodyToBodyByKind, type Body, type CardsBaseContent } from "../../../../contract/index";
import { button, fakeApi, hasButton, press, queryAll, settle, stubKidsBrowser, type, type FakeApi } from "../../testing";
import { saveAndLeave } from "../actions";
import { alertText, answers, canGoOn, chooseActivity, closeStudios, lastSaved, openNew, openSaved, PICTURE_1, PICTURE_2, RECORDING } from "../testing";
import { isCardActivity } from "./state";

const mocks = vi.hoisted(() => ({ upload: vi.fn() }));
vi.mock("../../../../module/systems/audio-input/recorder", () => ({
  createAudioRecorder: () => ({ start: () => Promise.resolve(), stop: () => Promise.resolve(new File(["1"], "", { type: "audio/mpeg" })), close: () => undefined }),
}));
vi.mock("../../kidzone/api", async (original) => ({ ...(await original<typeof import("../../kidzone/api")>()), uploadRecording: mocks.upload }));

let api: FakeApi;
beforeEach(() => {
  stubKidsBrowser();
  api = fakeApi();
  api.replies = { ...answers(), "GET /v1/kids/pictures/library?q=dog&page=0": [200, { pictures: [PICTURE_1], pages: 1 }], "GET /v1/kids/pictures/library?q=cat&page=0": [200, { pictures: [PICTURE_2], pages: 1 }] };
});
afterEach(closeStudios);

const slots = (): HTMLElement[] => queryAll('ol [data-slot="box"]');
const labels = (): (string | null)[] => slots().map((box) => box.getAttribute("aria-label"));
const values = (): string[] => slots().map((box) => (box instanceof HTMLInputElement ? box.value : (box.querySelector("img")?.getAttribute("src") ?? box.textContent.trim())));
const word = (label: string): HTMLInputElement => slots().find((box) => box.getAttribute("aria-label") === label) as HTMLInputElement;
const voices = (): HTMLElement[] => queryAll('ol [role="group"]');
/** Presses a button of the recording with this number, which counts the cards from the first row. */
async function pressVoice(at: number, name: string): Promise<void> {
  const found = [...(voices()[at]?.querySelectorAll("button") ?? [])].find(({ textContent }) => textContent.trim() === name);
  if (found === undefined) throw new Error(`no ${name}`);
  found.click();
  await settle();
}

function baseOf(body: Body): CardsBaseContent {
  const value = bodyToBodyByKind(body);
  if (!isCardActivity(value.kind) || !("content" in value.data) || value.data.content === null || !("base" in value.data.content)) throw new Error("no cards");
  return value.data.content.base as CardsBaseContent;
}

async function choosePicture(label: string): Promise<void> {
  press(label);
  await settle();
  press("Picture 1");
}

it("keeps the word and the picture of a box while the kind of pairs changes", async () => {
  openNew();
  chooseActivity("Matching");
  expect(button("Word and picture").getAttribute("aria-pressed")).toBe("true");
  expect(labels()).toEqual(["Row 1, first word", "Row 1, second picture", "Row 2, first word", "Row 2, second picture"]);
  expect([button("Row 1, remove").disabled, button("Row 2, remove").disabled]).toEqual([true, true]);
  type(word("Row 1, first word"), "dog");
  await choosePicture("Row 1, second picture");
  // Looks for the word on the other card
  expect(api.sent.map(({ to }) => to)).toEqual(["GET /v1/kids/pictures/library?q=dog&page=0"]);
  const shown = values()[1];
  expect(shown).toContain(PICTURE_1.id);
  press("Two words");
  expect([word("Row 1, first word").placeholder, word("Row 1, second word").placeholder]).toEqual(["First word", "Goes with it"]);
  type(word("Row 1, second word"), "bark");
  press("Two pictures");
  expect(values()).toEqual(["Picture", shown, "Picture", "Picture"]);
  press("Word and picture");
  expect(values()).toEqual(["dog", shown, "", "Picture"]);
});

it("has 2 to 8 rows, numbered, and moves into a new one", async () => {
  openNew();
  chooseActivity("Matching");
  for (let rows = 3; rows <= 8; rows++) {
    press("Add another");
    await settle(60);
    expect(document.activeElement?.getAttribute("aria-label")).toBe(`Row ${rows}, first word`);
  }
  expect(hasButton("Add another")).toBe(false);
  type(word("Row 3, first word"), "three");
  press("Row 2, remove");
  expect(slots()).toHaveLength(14);
  expect(word("Row 2, first word").value).toBe("three");
  expect(hasButton("Add another")).toBe(true);
});

it("moves to the last row again each time step Make is shown, once a row was added (PB-Q-kids-studio-21)", async () => {
  openNew();
  chooseActivity("Flashcards");
  press("Two words");
  press("Add another");
  await settle(60);
  press("Back");
  chooseActivity("Matching");
  expect(document.activeElement?.tagName).toBe("H1");
  await settle(60);
  expect(document.activeElement?.getAttribute("aria-label")).toBe("Row 3, first word");
});

it("says when a word is as long as it can be", () => {
  openNew();
  chooseActivity("Matching");
  expect(word("Row 1, first word").maxLength).toBe(40);
  type(word("Row 1, first word"), "a".repeat(40));
  expect(alertText()).toBe("That’s as long as it can be.");
  type(word("Row 1, first word"), "a".repeat(39));
  expect(alertText()).toBe("");
});

it("explains Multiple Choice, with heads in place of the placeholders", () => {
  openNew();
  chooseActivity("Multiple Choice");
  press("Two words");
  expect(queryAll("section strong").map(({ textContent }) => textContent)).toEqual(["Question", "Right answer"]);
  expect(queryAll("section p").map(({ textContent }) => textContent)).toContain("The wrong answers come from your other rows.");
  expect(word("Row 1, first word").placeholder).toBe("");
});

it.each([
  ["Flashcards", "flashcards", { display_mode: "Double", view_pairs: null, swap: false }],
  ["Matching", "matching", undefined],
  ["Memory Game", "memory-game", undefined],
  ["Multiple Choice", "card-quiz", undefined],
] as const)("saves the words of %s without the spaces around them", async (name, key, settings) => {
  const { studio } = openNew();
  chooseActivity(name);
  press("Two words");
  for (const [at, text] of [" dog ", "bark", "cat", "meow"].entries()) type(slots()[at] as HTMLInputElement, text);
  expect(canGoOn()).toBe(true);
  saveAndLeave(studio);
  await settle();
  const { title, body } = lastSaved(api);
  expect(title).toBe(`My ${name}`);
  const base = baseOf(body);
  expect([base.mode, base.theme, base.background]).toEqual(["Riddles", "Jigzi", null]);
  expect(base.pairs.map((pair) => pair.map((side) => side.card_content))).toEqual([
    [{ Text: "dog" }, { Text: "bark" }],
    [{ Text: "cat" }, { Text: "meow" }],
  ]);
  if (settings !== undefined) expect(body).toMatchObject({ [key]: { content: { player_settings: settings } } });
});

it("saves words with pictures, and pictures alone", async () => {
  const { studio } = openNew();
  chooseActivity("Memory Game");
  type(word("Row 1, first word"), "dog");
  saveAndLeave(studio);
  await settle();
  expect(baseOf(lastSaved(api).body)).toMatchObject({
    mode: "WordsAndImages",
    pairs: [
      [{ card_content: { Text: "dog" } }, { card_content: { Image: null } }],
      [{ card_content: { Text: "" } }, { card_content: { Image: null } }],
    ],
  });
  press("Two pictures");
  await choosePicture("Row 1, second picture");
  saveAndLeave(studio);
  await settle();
  expect(baseOf(lastSaved(api).body)).toMatchObject({ mode: "Images", pairs: [[{ card_content: { Image: null } }, { card_content: { Image: PICTURE_1 } }], [{}, {}]] });
});

it("keeps what it does not show of a saved body, and the sounds of its cards", async () => {
  const first = openNew();
  chooseActivity("Flashcards");
  press("Two words");
  saveAndLeave(first.studio);
  await settle();
  const { body } = lastSaved(api);
  first.leave();
  const base = baseOf(body);
  base.mode = "Duplicate";
  base.theme = "Chalkboard";
  base.pairs = [[{ audio: { id: PICTURE_1.id, lib: "User" }, card_content: { Text: "a" } }, { audio: null, card_content: { Text: "b" } }]];
  const { studio } = openSaved(body, { kind: "Flashcards" });
  expect(button("Two words").getAttribute("aria-pressed")).toBe("true");
  expect(values()).toEqual(["a", "b", "", ""]);
  type(word("Row 2, first word"), "c");
  saveAndLeave(studio);
  await settle();
  expect(baseOf(lastSaved(api).body)).toMatchObject({
    mode: "Riddles",
    theme: "Chalkboard",
    pairs: [
      [{ audio: { id: PICTURE_1.id, lib: "User" }, card_content: { Text: "a" } }, { audio: null, card_content: { Text: "b" } }],
      [{ card_content: { Text: "c" } }, { card_content: { Text: "" } }],
    ],
  });
});

it("has the same boxes for up to 6 as for everyone", () => {
  openNew("upToSix");
  chooseActivity("Memory Game");
  expect([button("Word and picture").getAttribute("aria-pressed"), hasButton("Two words"), hasButton("Two pictures")]).toEqual(["true", true, true]);
  expect(labels()).toEqual(["Row 1, first word", "Row 1, second picture", "Row 2, first word", "Row 2, second picture"]);
  expect(queryAll('[data-component="HebrewButtons"]')).toHaveLength(1);
});

it("has a recording for every card, which the JIG can do without", async () => {
  mocks.upload.mockResolvedValue({ ok: true, value: RECORDING });
  const { studio } = openNew("upToSix");
  chooseActivity("Matching");
  press("Two words");
  press("Add another");
  for (const [at, text] of ["dog", "bark", "cat", "meow", "cow", "moo"].entries()) type(slots()[at] as HTMLInputElement, text);
  expect(voices().map((voice) => voice.getAttribute("aria-label"))).toEqual(
    Array.from({ length: 3 }, () => ["Recording for the first card in this row", "Recording for the second card in this row"]).flat(),
  );
  expect(canGoOn()).toBe(true);
  await pressVoice(1, "Record");
  // One recording at a time, and it could be this row's
  expect([button("Row 1, remove").disabled, voices()[0]?.querySelector("button")?.disabled]).toEqual([true, true]);
  await pressVoice(1, "Stop");
  expect(button("Row 1, remove").disabled).toBe(false);
  await pressVoice(4, "Record");
  await pressVoice(4, "Stop");
  await pressVoice(4, "Delete recording");
  // It stays with the card when its box holds something else
  press("Two pictures");
  press("Two words");
  saveAndLeave(studio);
  await settle();
  expect(baseOf(lastSaved(api).body).pairs.map((pair) => pair.map(({ audio }) => audio))).toEqual([
    [null, RECORDING],
    [null, null],
    [null, null],
  ]);
});
