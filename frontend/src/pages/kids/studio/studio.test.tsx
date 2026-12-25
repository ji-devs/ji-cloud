import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it } from "vitest";
import type { StudentJigState } from "../../../contract/index";
import { button, fakeApi, find, hasButton, press, queryAll, settle, stubKidsBrowser, textOf, type, type FakeApi, type Reply } from "../testing";
import { saveAndLeave, showTeacher, tryIt } from "./actions";
import { alertText, answers, canGoOn, chooseActivity, closeStudios, goToSay, headings, JIG, lastSaved, openNew, openSaved, type Opened } from "./testing";

let api: FakeApi;
beforeEach(() => {
  stubKidsBrowser();
  api = fakeApi();
  api.replies = answers();
});
afterEach(closeStudios);

const nameField = (): HTMLInputElement => find<HTMLInputElement>("label input");
const instructions = (): HTMLTextAreaElement => find<HTMLTextAreaElement>("textarea");
const step = (): string => textOf('[aria-current="step"]');
const requests = (): string[] => api.sent.map(({ to }) => to);

function fillWords(...words: string[]): void {
  const boxes = queryAll('ol input[data-slot="box"]');
  for (const [at, word] of words.entries()) type(boxes[at] as HTMLInputElement, word);
}

/** A pair activity with two rows of words. */
function makeWords(activity = "Matching"): void {
  chooseActivity(activity);
  press("Two words");
  fillWords("cat", "dog", "sun", "moon");
}

function openKeyboard(): void {
  find('[data-component="HebrewInputsAction"]').click();
  flush();
}

/** A key by the start of what it is called. */
function pressKey(name: string): void {
  const key = queryAll('[data-component="HebrewKeyboard"] button').find(({ textContent }) => textContent.trim().startsWith(name));
  if (key === undefined) throw new Error(`no key ${name}`);
  key.click();
  flush();
}

function unload(): boolean {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

/** A saved JIG with two rows of words, open again. */
async function reopened(state: StudentJigState = "draft", age: "upToSix" | "sevenToNine" = "sevenToNine", said = ""): Promise<Opened> {
  const first = openNew();
  makeWords("Flashcards");
  if (said !== "") {
    goToSay();
    type(instructions(), said);
  }
  saveAndLeave(first.studio);
  await settle();
  const { body } = lastSaved(api);
  first.leave();
  api.sent.length = 0;
  return openSaved(body, { kind: "Flashcards", state }, age);
}

it("lists the class's activities in the server's order, and goes home without a question", () => {
  const { resume } = openNew("sevenToNine", [], ["Tracing", "Poster"]);
  expect(headings()).toBe("What do you want to make?");
  expect(document.activeElement?.tagName).toBe("H1");
  expect(queryAll("ul button").map((element) => [element.querySelector("strong")?.textContent, element.querySelector("strong + span")?.textContent])).toEqual([
    ["Tracing", "Trace letters and shapes"],
    ["Talking Poster", "A picture that talks"],
  ]);
  expect(queryAll("ol li").map(({ textContent }) => textContent)).toEqual(["1Choose", "2Make", "3Say it"]);
  expect(step()).toBe("1Choose");
  press("My JIGs");
  expect(resume).toHaveBeenCalledOnce();
  expect(requests()).toEqual([]);
});

it("keeps the cards between the four card activities, and drops them for another one", () => {
  openNew();
  chooseActivity("Flashcards");
  type(nameField(), "Animals");
  press("Two words");
  fillWords("cat", "dog");
  press("Back");
  chooseActivity("Matching");
  expect(headings()).toBe("Make your Matching JIG");
  expect(nameField().value).toBe("Animals");
  expect(queryAll('ol input[data-slot="box"]').map((box) => (box as HTMLInputElement).value)).toEqual(["cat", "dog", "", ""]);
  press("Back");
  chooseActivity("Tracing");
  expect(headings()).toContain("Start again?");
  press("Keep what I made");
  expect(document.querySelector("dialog")).toBeNull();
  chooseActivity("Tracing");
  press("Start again");
  press("Back");
  chooseActivity("Flashcards");
  expect(button("Word and picture").getAttribute("aria-pressed")).toBe("true");
  expect(nameField().value).toBe("Animals");
  expect(find<HTMLInputElement>('ol input[data-slot="box"]').value).toBe("");
});

it("asks before changes are lost, and saves an unfinished JIG", async () => {
  const { resume } = openNew();
  chooseActivity("Memory Game");
  type(nameField(), "x");
  press("Back");
  press("My JIGs");
  expect(headings()).toContain("Save your JIG?");
  expect(find<HTMLDialogElement>("dialog").open).toBe(true);
  find("dialog").dispatchEvent(new Event("cancel"));
  flush();
  expect(document.querySelector("dialog")).toBeNull();
  press("My JIGs");
  press("Keep working on it");
  expect(document.querySelector("dialog")).toBeNull();
  expect(resume).not.toHaveBeenCalled();
  press("My JIGs");
  press("Save");
  expect([button("Save").disabled, button("Don’t save").disabled, button("Keep working on it").disabled]).toEqual([true, true, false]);
  await settle();
  expect(resume).toHaveBeenCalledOnce();
  expect(lastSaved(api).title).toBe("x");
});

it("leaves without saving", () => {
  const { resume } = openNew();
  chooseActivity("Memory Game");
  type(nameField(), "x");
  press("Back");
  press("My JIGs");
  press("Don’t save");
  expect(resume).toHaveBeenCalledOnce();
  expect(requests()).toEqual([]);
});

it("says so when a save on step Choose fails", async () => {
  api.replies["POST /v1/kids/jigs"] = [500, {}];
  const { resume } = openNew();
  chooseActivity("Matching");
  type(nameField(), "x");
  press("Back");
  press("My JIGs");
  press("Save");
  await settle();
  expect(document.querySelector("dialog")).toBeNull();
  expect(alertText()).toBe("That didn’t work. Check the internet and try again.");
  expect(resume).not.toHaveBeenCalled();
  press("My JIGs");
  expect(document.querySelector("dialog")).not.toBeNull();
});

it("holds up a refresh only while there are changes that are not saved", async () => {
  const { leave } = openNew();
  chooseActivity("Matching");
  expect(unload()).toBe(false);
  type(nameField(), "x");
  expect(unload()).toBe(true);
  press("Two words");
  fillWords("a", "b", "c", "d");
  goToSay();
  press("Try it");
  await settle();
  expect(unload()).toBe(false);
  leave();
  expect(unload()).toBe(false);
});

it("gives a JIG without a name a numbered one, and cuts the spaces off a typed one", async () => {
  const { studio, resume } = openNew("sevenToNine", ["My Memory Game", "My Memory Game 2"]);
  chooseActivity("Memory Game");
  expect([nameField().placeholder, nameField().maxLength, nameField().dir]).toEqual(["My Memory Game 3", 60, "auto"]);
  type(nameField(), "   ");
  saveAndLeave(studio);
  await settle();
  expect(lastSaved(api).title).toBe("My Memory Game 3");
  type(nameField(), "  Zoo  ");
  saveAndLeave(studio);
  await settle();
  expect(lastSaved(api).title).toBe("Zoo");
  expect(resume).toHaveBeenCalledTimes(2);
});

it("names an opened JIG like none of the others when its name is cleared", async () => {
  await reopened();
  type(nameField(), "");
  expect(nameField().placeholder).toBe("My Flashcards");
});

it.each([
  ["draft", ""],
  ["submitted", "Your teacher can see this JIG. If you change it, show it to them again."],
  ["approved", "Your teacher approved this JIG. If you change it, your family’s link stops working until your teacher approves it again. Then you get a new link."],
] as const)("opens a JIG that is %s on step Make", async (state, note) => {
  const { resume } = await reopened(state);
  expect(step()).toBe("2Make");
  expect(headings()).toBe("Make your Flashcards JIG");
  expect(document.activeElement?.tagName).toBe("H1");
  expect(nameField().value).toBe("Zoo");
  expect(queryAll("main > section > p").map(({ textContent }) => textContent).filter((text) => text !== "")).toEqual(note === "" ? [] : [note]);
  press("Back");
  expect(resume).toHaveBeenCalledOnce();
});

it("sends no save when nothing changed", async () => {
  const { resumeAfterShowing } = await reopened();
  goToSay();
  press("Show my teacher");
  await settle();
  expect(requests()).toEqual([`POST /v1/kids/jigs/${JIG}/submit`]);
  expect(resumeAfterShowing).toHaveBeenCalledOnce();
});

it("shows a new JIG to the teacher once, with the instructions", async () => {
  const { resumeAfterShowing, resume } = openNew();
  makeWords("Flashcards");
  goToSay();
  type(instructions(), "  Read it  ");
  press("Show my teacher");
  expect(["Show my teacher", "Try it", "Save for later", "Back"].map((name) => button(name).disabled)).toEqual([true, true, true, true]);
  press("Show my teacher");
  await settle();
  expect(requests()).toEqual(["POST /v1/kids/jigs", `POST /v1/kids/jigs/${JIG}/submit`]);
  expect(api.sent[0]).toMatchObject({ credentials: "include", csrf: null });
  expect(lastSaved(api)).toEqual({
    title: "My Flashcards",
    body: {
      flashcards: {
        content: {
          base: {
            mode: "Riddles",
            pairs: [
              [{ audio: null, card_content: { Text: "cat" } }, { audio: null, card_content: { Text: "dog" } }],
              [{ audio: null, card_content: { Text: "sun" } }, { audio: null, card_content: { Text: "moon" } }],
            ],
            theme: "Jigzi",
            background: null,
            instructions: { text: "Read it", audio: null },
            feedback: expect.anything() as unknown,
            editor_state: expect.anything() as unknown,
          },
          player_settings: { display_mode: "Double", view_pairs: null, swap: false },
        },
      },
    },
  });
  expect(JSON.stringify(api.sent[0]?.body)).not.toContain("always_show");
  expect(resumeAfterShowing).toHaveBeenCalledOnce();
  expect(resume).not.toHaveBeenCalled();
});

it("tries the JIG in a player, and saves only what changed", async () => {
  const { studio } = openNew();
  makeWords();
  goToSay();
  press("Try it");
  await settle();
  expect(requests()).toEqual(["POST /v1/kids/jigs", `POST /v1/kids/jigs/${JIG}/play`]);
  expect(studio.window.get()).toMatchObject({ type: "Play", id: JIG });
  studio.window.set(null);
  flush();
  press("Try it");
  await settle();
  expect(requests().slice(2)).toEqual([`POST /v1/kids/jigs/${JIG}/play`]);
  studio.window.set(null);
  flush();
  press("Back");
  expect(step()).toBe("2Make");
  fillWords("cow");
  press("Back");
  // Make is the first step of a saved JIG
  expect(headings()).toContain("Save your JIG?");
  expect(step()).toBe("2Make");
});

it("counts a change made during a save as new", async () => {
  await reopened();
  fillWords("cow");
  goToSay();
  let answer: (reply: readonly [number]) => void = () => undefined;
  api.replies[`PUT /v1/kids/jigs/${JIG}`] = new Promise<readonly [number]>((resolve) => (answer = resolve));
  type(instructions(), "one");
  press("Try it");
  await settle();
  expect(instructions().disabled).toBe(false);
  type(instructions(), "one two");
  answer([204]);
  await settle();
  expect(JSON.stringify(lastSaved(api).body)).toContain('"text":"one"');
  api.replies[`PUT /v1/kids/jigs/${JIG}`] = [204];
  press("Save for later");
  await settle();
  expect(requests().filter((to) => to.startsWith("PUT"))).toHaveLength(2);
  expect(JSON.stringify(lastSaved(api).body)).toContain('"text":"one two"');
});

const OFFLINE = "That didn’t work. Check the internet and try again.";
const SIGNED_OUT = "You were signed out, so this can’t be saved. Tell your teacher.";
it.each<readonly [Reply, string]>([
  [[401, {}], SIGNED_OUT],
  [[404, {}], SIGNED_OUT],
  [[402, {}], "You can’t make a new JIG right now. Ask your teacher."],
  [[403, {}], "Your class doesn’t make this kind of JIG now. Pick another one."],
  [[400, {}], OFFLINE],
  [[500, {}], OFFLINE],
  [new TypeError("Failed to fetch"), OFFLINE],
])("says why a save was refused (%j)", async (reply, words) => {
  api.replies["POST /v1/kids/jigs"] = reply;
  openNew();
  makeWords();
  goToSay();
  press("Try it");
  await settle();
  expect(alertText()).toBe(words);
  expect(step()).toBe("3Say it");
  expect(requests()).toEqual(["POST /v1/kids/jigs"]);
  expect(button("Try it").disabled).toBe(false);
  expect(unload()).toBe(true);
  type(instructions(), "a");
  expect(alertText()).toBe("");
});

it("does not save again after only the showing failed", async () => {
  const { resumeAfterShowing } = await reopened();
  fillWords("cow");
  goToSay();
  api.replies[`POST /v1/kids/jigs/${JIG}/submit`] = [500, {}];
  press("Show my teacher");
  await settle();
  expect(alertText()).toBe(OFFLINE);
  api.replies[`POST /v1/kids/jigs/${JIG}/submit`] = [204];
  press("Show my teacher");
  await settle();
  expect(requests()).toEqual([`PUT /v1/kids/jigs/${JIG}`, `POST /v1/kids/jigs/${JIG}/submit`, `POST /v1/kids/jigs/${JIG}/submit`]);
  expect(resumeAfterShowing).toHaveBeenCalledOnce();
});

it("takes a message of step Make away with the step", () => {
  openNew();
  chooseActivity("Tracing");
  for (const letter of ["א", "ב", "ג", "ד", "ה", "ו", "ז"]) press(letter);
  const full = "You can choose 6. Tap one again to take it out.";
  expect(alertText()).toBe(full);
  goToSay();
  expect(alertText()).toBe("");
  press("Back");
  expect(alertText()).toBe("");
});

it("gives up to 6 no text field, except for a JIG that has words already", async () => {
  const { leave } = await reopened("draft", "upToSix");
  goToSay();
  expect(document.querySelector("textarea")).toBeNull();
  leave();
  await reopened("draft", "upToSix", "Hello");
  goToSay();
  expect(instructions().value).toBe("Hello");
  type(instructions(), "");
  expect(document.querySelector("textarea")).not.toBeNull();
  press("Back");
  goToSay();
  expect(document.querySelector("textarea")).toBeNull();
});

it("gives an example of what to tell people", () => {
  openNew();
  makeWords();
  goToSay();
  expect([instructions().placeholder, instructions().maxLength, instructions().rows, instructions().dir]).toEqual(["Find the two cards that go together.", 400, 3, "auto"]);
  expect(find('[role="group"][aria-label^="Recording"]').getAttribute("aria-label")).toBe("Recording for what to do");
});

it("types Hebrew into the box that was used last, or the first one", () => {
  openNew();
  chooseActivity("Flashcards");
  openKeyboard();
  const word = find<HTMLInputElement>('ol input[data-slot="box"]');
  word.focus();
  pressKey("Shin");
  pressKey("Lamed");
  expect([word.value, document.activeElement]).toEqual(["של", word]);
  nameField().focus();
  pressKey("Alef");
  expect([nameField().value, word.value]).toEqual(["א", "של"]);
  // It keeps to the longest word, as typing does
  const longest = "ש".repeat(40);
  type(word, longest);
  word.focus();
  pressKey("Alef");
  expect(word.value).toBe(longest);
});

it("does one thing at a time", async () => {
  const { studio } = openNew();
  makeWords();
  tryIt(studio);
  showTeacher(studio);
  saveAndLeave(studio);
  await settle();
  expect(requests()).toEqual(["POST /v1/kids/jigs", `POST /v1/kids/jigs/${JIG}/play`]);
});

it("reads the step aloud", () => {
  const { spoken } = stubKidsBrowser([{ lang: "en-US", localService: true }]);
  openNew("sevenToNine", [], ["Tracing"]);
  queryAll("section > div button")[0]?.click();
  chooseActivity("Tracing");
  queryAll("section > div button")[0]?.click();
  expect(spoken).toEqual([
    "en-US: What do you want to make?",
    "en-US: Tracing: Trace letters and shapes.",
    "en-US: Make your Tracing jig.",
    "en-US: Choose at least one.",
    "en-US: Then tap Next.",
  ]);
});

it("needs a finished activity to go on", () => {
  openNew();
  chooseActivity("Matching");
  expect(canGoOn()).toBe(false);
  expect(textOf("main > section > div:last-child > p")).toBe("Fill every box to go on. You need at least 2 rows.");
  press("Two words");
  fillWords("a", "b", "c", "d");
  expect(canGoOn()).toBe(true);
  expect(textOf("main > section > div:last-child > p")).toBe("");
  expect(hasButton("Save for later")).toBe(false);
});

it("the delete key takes a whole emoji, and half a one is saved as the server can read it", async () => {
  const { studio } = openNew();
  makeWords();
  openKeyboard();
  const word = find<HTMLInputElement>('ol input[data-slot="box"]');
  for (const field of [nameField(), word]) {
    type(field, "cat🐱");
    field.focus();
    field.setSelectionRange(5, 5);
    pressKey("Erase");
    expect(field.value).toBe("cat");
    type(field, "cat\ud83d");
  }
  goToSay();
  type(instructions(), "go\ud83d");
  saveAndLeave(studio);
  await settle();
  const { title, body } = lastSaved(api);
  expect(title).toBe("cat\ufffd");
  const text = JSON.stringify(body);
  expect(text).toContain('{"Text":"cat\ufffd"}');
  expect(text).toContain('"text":"go\ufffd"');
  expect(text).not.toMatch(/\\ud83d/i);
});
