import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { button, fakeApi, find, hasButton, press, queryAll, settle, stubKidsBrowser, textOf, type, type FakeApi } from "../../testing";
import { saveAndLeave } from "../actions";
import { answers, canGoOn, chooseActivity, closeStudios, lastSaved, openNew, openSaved, PICTURE_1, PICTURE_2, point, positions, RECORDING, stubSizes, takePictureBy } from "../testing";

vi.mock("../../../../module/systems/audio-input/recorder", () => ({
  createAudioRecorder: () => ({ start: () => Promise.resolve(), stop: () => Promise.resolve(new File(["1"], "")), close: () => undefined }),
}));
vi.mock("../../kidzone/api", async (original) => ({
  ...(await original<typeof import("../../kidzone/api")>()),
  uploadRecording: () => Promise.resolve({ ok: true, value: RECORDING }),
}));

let api: FakeApi;
beforeEach(() => {
  stubKidsBrowser();
  stubSizes();
  api = fakeApi();
  api.replies = answers();
});
afterEach(closeStudios);

const need = (): string => textOf("main > section > div:last-child > p");
const tips = (): string[] => queryAll("section p").map(({ textContent }) => textContent);
const spots = (): HTMLElement[] => queryAll('[data-slot="spot"]');
const words = (label: string): HTMLInputElement => find<HTMLInputElement>(`input[aria-label="${label}"]`);
const tapAt = (x: number, y: number): void => point(find('[data-slot="taps"]'), "click", x, y);
/** The pressed number of the list. */
const chosenRow = (): string => queryAll('ol button[aria-pressed="true"]').map(({ textContent }) => textContent).join();

async function openWithPicture(name: "Listen & Learn" | "Answer This", age: "upToSix" | "sevenToNine" = "sevenToNine"): Promise<ReturnType<typeof openNew>> {
  const opened = openNew(age);
  chooseActivity(name);
  await takePictureBy("Choose a picture");
  return opened;
}

it("adds places by a tap and by the button, and moves them inside the picture", async () => {
  const { studio } = openNew();
  chooseActivity("Listen & Learn");
  expect(tips()[0]).toBe("Tap the picture to add a place. Drag a circle to move it.");
  expect(queryAll("section ol li")).toHaveLength(0);
  await takePictureBy("Choose a picture");
  tapAt(600, 300);
  tapAt(100, 50);
  expect(positions("spot")).toEqual(["50% 50%", "6% 10.6667%"]);
  await settle(60);
  expect(document.activeElement).toBe(words("Place 2, words"));
  press("Add a place");
  expect(positions("spot")[2]).toBe("34% 25%");
  // Held 10 pixels from its middle, by whole pixels only
  const [first, second] = spots();
  point(first as Element, "pointermove", 700, 300);
  expect(positions("spot")[0]).toBe("50% 50%");
  point(first as Element, "pointerdown", 610.25, 300.25);
  point(first as Element, "pointermove", 710.75, 350.75);
  expect(positions("spot")[0]).toBe("60% 60%");
  point(first as Element, "pointermove", 5000, 350);
  expect(positions("spot")[0]).toBe("94% 60%");
  point(first as Element, "pointerup", 5000, 350);
  point(first as Element, "pointermove", 300, 300);
  expect(positions("spot")[0]).toBe("94% 60%");
  const right = new KeyboardEvent("keydown", { key: "ArrowRight", cancelable: true });
  second?.dispatchEvent(right);
  flush();
  expect(right.defaultPrevented).toBe(true);
  expect(positions("spot")[1]).toBe("8% 10.6667%");
  const tab = new KeyboardEvent("keydown", { key: "Tab", cancelable: true });
  second?.dispatchEvent(tab);
  expect(tab.defaultPrevented).toBe(false);
  expect(studio.changed.get()).toBe(true);
});

it("numbers the places again after one is removed, and stops at 8", async () => {
  await openWithPicture("Listen & Learn");
  for (let count = 0; count < 3; count++) press("Add a place");
  press("Remove place 1");
  expect(queryAll("section ol li input").map((input) => input.getAttribute("aria-label"))).toEqual(["Place 1, words", "Place 2, words"]);
  expect(chosenRow()).toBe("1");
  // PB-Q-kids-studio-11
  press("Add a place");
  expect(positions("spot").slice(1)).toEqual(["34% 25%", "34% 25%"]);
  for (let count = 3; count < 8; count++) press("Add a place");
  expect(hasButton("Add a place")).toBe(false);
  tapAt(600, 300);
  expect(spots()).toHaveLength(8);
});

it("needs words or a recording for every place, and saves and opens them", async () => {
  const first = await openWithPicture("Listen & Learn");
  expect(need()).toBe("Choose a picture and add places. Every place needs a word or a recording.");
  tapAt(600, 300);
  type(words("Place 1, words"), " sun ");
  expect(canGoOn()).toBe(true);
  tapAt(300, 300);
  expect(canGoOn()).toBe(false);
  queryAll("section ol li:last-child button").find(({ textContent }) => textContent.trim() === "Record")?.click();
  await settle();
  press("Stop");
  await settle();
  expect(canGoOn()).toBe(true);
  saveAndLeave(first.studio);
  await settle();
  const { title, body } = lastSaved(api);
  expect(title).toBe("My Listen & Learn");
  expect(body).toMatchObject({
    tappingBoard: {
      content: {
        base: { backgrounds: { layer_1: { Image: PICTURE_1 } }, stickers: [], theme: "Jigzi" },
        play_settings: { hint: "Highlight", next: "SelectAll" },
        traces: [
          { kind: "Regular", text: "sun", audio: null, shape: { Ellipse: [0.06, 0.10666666666666666] }, transform: { translation: [0.44, 0.3933333333333333, 0] } },
          { kind: "Regular", text: null, audio: RECORDING },
        ],
      },
    },
  });
  first.leave();
  openSaved(body, { kind: "TappingBoard" });
  expect(positions("spot")).toEqual(["50% 50%", "20% 50%"]);
  expect([words("Place 1, words").value, words("Place 2, words").value]).toEqual(["sun", ""]);
  expect(chosenRow()).toBe("1");
});

it("gives every question one place, the one that was tapped last", async () => {
  openNew();
  chooseActivity("Answer This");
  expect(button("Remove question 1").disabled).toBe(true);
  expect([words("Question 1, words").placeholder, words("Question 1, words").maxLength]).toEqual(["Where is the…?", 80]);
  await takePictureBy("Choose a picture");
  expect(spots()[0]?.style.display).toBe("none");
  expect(tips()).toContain("Now tap the right place in the picture.");
  tapAt(300, 300);
  tapAt(600, 300);
  expect([positions("spot"), spots()[0]?.style.display]).toEqual([["50% 50%"], ""]);
  expect(tips()).not.toContain("Now tap the right place in the picture.");
  press("Add a question");
  tapAt(300, 300);
  expect(positions("spot")).toEqual(["50% 50%", "20% 50%"]);
  words("Question 1, words").dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
  flush();
  expect(chosenRow()).toBe("1");
  tapAt(700, 300);
  expect(positions("spot")).toEqual(["60% 50%", "20% 50%"]);
  for (let count = 2; count < 5; count++) press("Add a question");
  expect(hasButton("Add a question")).toBe(false);
  for (let count = 5; count > 1; count--) press("Remove question 1");
  expect(button("Remove question 1").disabled).toBe(true);
});

it("saves questions, and drops what this studio does not know from saved ones", async () => {
  const first = await openWithPicture("Answer This");
  type(words("Question 1, words"), " Where? ");
  tapAt(600, 300);
  saveAndLeave(first.studio);
  await settle();
  const { body } = lastSaved(api);
  expect(body).toMatchObject({
    findAnswer: {
      content: {
        base: { stickers: [] },
        question_field: { Dynamic: null },
        questions: [{ title: "Question 1", question_text: "Where?", question_audio: null, incorrect_audio: null, correct_audio: null, traces: [{ kind: "Correct" }] }],
      },
    },
  });
  if (!("findAnswer" in body) || body.findAnswer.content === null) throw new Error("no questions");
  first.leave();
  const [question] = body.findAnswer.content.questions;
  const [trace] = question?.traces ?? [];
  if (question === undefined || trace === undefined) throw new Error("no question");
  question.correct_audio = RECORDING;
  question.traces.push(structuredClone(trace));
  body.findAnswer.content.questions.push({ ...structuredClone(question), title: "Other", traces: [] });
  const { studio } = openSaved(body, { kind: "FindAnswer" });
  expect(spots().map(({ style }) => style.display)).toEqual(["", "none"]);
  expect(canGoOn()).toBe(false);
  type(words("Question 1, words"), "Where now?");
  saveAndLeave(studio);
  await settle();
  const again = lastSaved(api).body;
  if (!("findAnswer" in again) || again.findAnswer.content === null) throw new Error("no questions");
  expect(again.findAnswer.content.questions.map(({ title, correct_audio, traces }) => [title, correct_audio, traces.length])).toEqual([
    ["Question 1", null, 1],
    ["Question 2", null, 0],
  ]);
});

it.each([
  ["Listen & Learn", "Choose a picture and add places. Every place needs a recording.", "Tap the picture to add a place. Drag a circle to move it."],
  ["Answer This", "Choose a picture. Every question needs a recording, and a place in the picture.", "Record a question. Then tap the right answer in the picture."],
] as const)("gives up to 6 only recordings in %s", async (name, needs, tip) => {
  await openWithPicture(name, "upToSix");
  press(name === "Listen & Learn" ? "Add a place" : "Add a question");
  expect(queryAll("section ol li input")).toEqual([]);
  expect(queryAll("button[aria-expanded]")).toEqual([]);
  expect(need()).toBe(needs);
  expect(tips()).toContain(tip);
});

it("keeps the places when the picture changes, and looks for nothing", async () => {
  await openWithPicture("Listen & Learn");
  press("Add a place");
  type(words("Place 1, words"), "sun");
  await takePictureBy("Change the picture", 2);
  expect(positions("spot")).toEqual(["14% 25%"]);
  expect(words("Place 1, words").value).toBe("sun");
  expect(queryAll('[data-slot="scene"] > img').at(-1)?.getAttribute("src")).toContain(PICTURE_2.id);
  expect(api.sent.map(({ to }) => to)).toEqual(["GET /v1/kids/pictures/library?q=&page=0", "GET /v1/kids/pictures/library?q=&page=0"]);
});

it("turns off adding and removing while a recording runs", async () => {
  await openWithPicture("Listen & Learn");
  press("Add a place");
  press("Record");
  await settle();
  expect([button("Add a place").disabled, button("Remove place 1").disabled, words("Place 1, words").disabled]).toEqual([true, true, false]);
  press("Stop");
  await settle();
  expect(button("Add a place").disabled).toBe(false);
});

