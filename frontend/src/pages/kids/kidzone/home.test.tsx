// The page of a signed-in student: both lists, their buttons and the windows.
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { StudentGivenJig, StudentJigSummary } from "../../../contract/index";
import type { Watched } from "../../../ui/kidzone/testing";
import { mount, unmountAll } from "../../../ui/overlay/testing";
import { button, fakeApi, find, hasButton, id, keys, makeGiven, makeMine, padError, PLAY, press, queryAll, settle, signedIn, stubKidsBrowser, textOf, type FakeApi } from "../testing";
import { KidZonePage } from "./kid-zone-page";

let api: FakeApi;
let near: Watched[];
beforeEach(() => {
  ({ near } = stubKidsBrowser());
  api = fakeApi();
});
afterEach(() => {
  unmountAll();
  Reflect.deleteProperty(navigator, "clipboard");
});

const GIVEN = "GET /v1/kids/given";
const MINE = "GET /v1/kids/jigs";
const PLAY_GIVEN = `POST /v1/kids/given/${id(20)}/play`;
const ONE = `/v1/kids/jigs/${id(30)}`;
const RETRY_TEXT = "That didn’t work. Check the internet and try again.";

async function open(given: readonly StudentGivenJig[] = [], mine: readonly StudentJigSummary[] = [], canCreate = true): Promise<void> {
  Object.assign(api.replies, signedIn(given, mine, canCreate));
  mount(() => <KidZonePage code={null} takeCard={() => null} />);
  await settle();
  api.sent.length = 0;
}
const sent = (): string[] => api.sent.map(({ to }) => to);
const messages = (): string[] => queryAll("section > p").map(({ textContent }) => textContent);
const dialog = (): HTMLDialogElement => find<HTMLDialogElement>("dialog");
const dialogText = (): string[] => queryAll("dialog h2, dialog p").map(({ textContent }) => textContent);
const frame = (): string => find("iframe").getAttribute("src") ?? "";
const buttonsOfCards = (): string[][] =>
  queryAll("section > ul > li").map((card) => [...card.querySelectorAll(":scope > button")].filter((one) => one.getAttribute("aria-hidden") === null).map((one) => one.getAttribute("aria-label") ?? ""));

it("names both sections and says that they are empty", async () => {
  await open();
  expect(queryAll("section").map((section) => document.getElementById(section.getAttribute("aria-labelledby") ?? "")?.textContent)).toEqual(["Play: JIGs from my teacher", "My JIGs"]);
  expect(messages()).toEqual(["No JIGs yet. Your teacher will put some here.", "You haven’t made a JIG yet."]);
  expect(textOf("header")).toContain("Kita Gimel");
  expect([hasButton("Make a JIG"), find("h1").hasAttribute("tabindex")]).toEqual([true, false]);
});

it("loads a list that failed again, and only that one", async () => {
  const { [GIVEN]: given, [MINE]: mine, ...rest } = signedIn();
  api.replies = { ...rest, [GIVEN]: [500, {}], [MINE]: [500, {}] };
  mount(() => <KidZonePage code={null} takeCard={() => null} />);
  await settle();
  api.sent.length = 0;
  expect(queryAll('[role="alert"] p').map(({ textContent }) => textContent)).toEqual([RETRY_TEXT, RETRY_TEXT]);
  expect(hasButton("Make a JIG")).toBe(false);
  if (given !== undefined) api.replies[GIVEN] = given;
  if (mine !== undefined) api.replies[MINE] = mine;
  press("Try again");
  expect(queryAll("section progress")).toHaveLength(1);
  await settle();
  expect([sent(), messages()]).toEqual([[GIVEN], ["No JIGs yet. Your teacher will put some here."]]);
  press("Try again");
  expect(queryAll("section progress")).toHaveLength(1);
  await settle();
  expect([sent(), hasButton("Make a JIG")]).toEqual([[GIVEN, MINE], true]);
});

it("plays a JIG from the teacher at once when there are no instructions, and never asks for a name", async () => {
  api.replies[PLAY_GIVEN] = [200, PLAY];
  await open([makeGiven(), makeGiven({ id: id(22), title: "Shapes", played: true })]);
  expect(queryAll("section li > p").map(({ textContent }) => textContent)).toEqual(["New", "✓ Played"]);
  expect([button("Play Colors").textContent, button("Play Shapes").textContent]).toEqual(["Play", "Play again"]);
  press("Play Colors");
  expect(button("Play Shapes").disabled).toBe(true);
  await settle();
  expect(sent()).toEqual([PLAY_GIVEN]);
  expect(frame()).toMatch(/\?is_student=true&sig=abc$/);
  expect(queryAll("section")).toHaveLength(0);
});

it("shows the instructions first, and says nothing when they are closed", async () => {
  api.replies[PLAY_GIVEN] = [200, PLAY];
  await open([makeGiven({ instructions: "Look.\nPlay!", instructionsAudio: id(40) })]);
  press("Play Colors");
  expect([dialog().open, document.getElementById(dialog().getAttribute("aria-labelledby") ?? "")?.textContent]).toEqual([true, "Colors"]);
  expect([...dialog().querySelectorAll("button")].map((one) => one.getAttribute("aria-label") ?? one.textContent.trim())).toEqual(["Listen", "Read this aloud", "Play", "Close"]);
  dialog().dispatchEvent(new Event("cancel"));
  flush();
  expect([queryAll("dialog").length, sent()]).toEqual([0, []]);
  press("Play Colors");
  press("Play");
  await settle();
  expect([sent(), queryAll("iframe").length]).toEqual([[PLAY_GIVEN], 1]);
});

it.each([
  [401, [PLAY_GIVEN, GIVEN], "No JIGs yet. Your teacher will put some here."],
  [500, [PLAY_GIVEN], RETRY_TEXT],
])("closes the window when the teacher's JIG is refused with %i", async (status, requests, text) => {
  api.replies[PLAY_GIVEN] = [status, {}];
  await open([makeGiven({ instructions: "Look" })]);
  api.replies[GIVEN] = [200, { jigs: [] }];
  press("Play Colors");
  press("Play");
  await settle();
  expect([sent(), queryAll("dialog").length]).toEqual([requests, 0]);
  expect(find("section").textContent).toContain(text);
});

it("takes a JIG code in a window: a wrong one, one from the teacher and a play code", async () => {
  await open([makeGiven({ title: "Shapes", code: 444666, instructions: "Look" })]);
  press("I have a JIG code");
  expect(dialogText()).toEqual(["Type in the JIG code", ""]);
  keys(..."000111");
  await settle();
  expect(padError()).toBe("That code didn’t work. Ask your teacher.");
  expect(api.sent.map(({ to, body }) => [to, body])).toEqual([["POST /v1/jig/codes/instance", { code: 111 }]]);
  press("Close");
  press("I have a JIG code");
  expect(padError()).toBe("");
  keys(..."444666");
  await settle();
  expect(dialogText()[0]).toBe("Shapes");
  expect([api.sent.length, button("Play Shapes").disabled]).toEqual([1, false]);
  press("Close");
  api.replies["POST /v1/jig/codes/instance"] = [200, PLAY];
  press("I have a JIG code");
  keys(..."000333");
  await settle();
  expect(textOf("h1")).toBe("Your name השם שלך");
});

const FEEDBACK = { id: id(50), sticker: "loveIt", comment: "", createdAt: "2026-01-01T00:00:00Z" } as const;

it("gives a card the buttons of its state", async () => {
  await open(
    [],
    [
      makeMine({ title: "One", complete: false }),
      makeMine({ title: "Two" }),
      makeMine({ title: "Three", state: "submitted" }),
      makeMine({ title: "Four", state: "approved", familyToken: id(60), feedback: [FEEDBACK, { ...FEEDBACK, sticker: "keepWorking", comment: "Try" }] }),
    ],
  );
  expect(buttonsOfCards()).toEqual([
    ["Finish it: One", "Delete One"],
    ["Play: Two", "Change it: Two", "Show my teacher: Two", "Delete Two"],
    ["Play: Three", "Change it: Three", "Delete Three"],
    ["Get my link: Four", "Play: Four", "Change it: Four", "Delete Four"],
  ]);
  const statuses = queryAll("section li > div:not(:first-child) > p");
  expect(statuses.map(({ textContent }) => textContent)).toEqual(["Not finished yet", "Working on it", "Waiting for my teacher to approve", "✓ Approved"]);
  expect(statuses.map(({ classList }) => classList.length)).toEqual([2, 2, 2, 1]);
  const said = find('[aria-label="What my teacher said"]');
  expect([...said.querySelectorAll("li")].map((one) => [one.querySelector("img")?.getAttribute("alt"), one.textContent])).toEqual([["", "Love it"], ["Keep working on it", "Try"]]);
});

it("watches the finished JIGs only, whose first screen is their picture", async () => {
  await open([], [makeMine({ title: "One", complete: false }), makeMine({ id: id(31), title: "Two" })]);
  expect(near.map(({ element }) => element.closest("li")?.querySelector("h3")?.textContent)).toEqual(["Two"]);
  const play = `POST /v1/kids/jigs/${id(31)}/play`;
  expect(api.sent.map(({ to }) => to)).not.toContain(play);
  api.replies[play] = [403, {}];
  near[0]?.move(true);
  await settle();
  expect([api.sent.filter(({ to }) => to === play).length, queryAll("li iframe").length, queryAll("section li img").length]).toEqual([1, 0, 2]);
});

it("plays a JIG of the student above the page", async () => {
  api.replies[`POST ${ONE}/play`] = [200, { url: `https://sandbox.jigzi.org/asset/play/jig/${id(30)}?is_student=true&draft_or_live=draft&sig=x#pass=P1`, version: 1 }];
  await open([], [makeMine()]);
  press("Play: My animals");
  await settle();
  expect(frame()).toMatch(/draft_or_live=draft&sig=x#pass=P1$/);
  expect(document.body.textContent).not.toContain("Preview mode");
  expect(queryAll("section")).toHaveLength(2);
  find('[data-slot="close"]').click();
  flush();
  expect([queryAll("iframe").length, sent()]).toEqual([0, [`POST ${ONE}/play`]]);
});

it("turns the buttons off while one works, and says that it failed", async () => {
  api.replies[`GET ${ONE}`] = [500, {}];
  await open([], [makeMine()]);
  press("Change it: My animals");
  expect(["Play: My animals", "Show my teacher: My animals", "Delete My animals", "Make a JIG"].map((name) => button(name).disabled)).toEqual([true, true, false, false]);
  press("Delete My animals");
  press("Delete");
  await settle();
  expect(sent()).toEqual([`GET ${ONE}`]);
  expect(dialogText()).toEqual(["That didn’t work", "Check the internet and try again."]);
  expect(button("Play: My animals").disabled).toBe(false);
});

it("loads the list again when a JIG is gone", async () => {
  api.replies[`DELETE ${ONE}`] = [404, {}];
  await open([], [makeMine()]);
  press("Delete My animals");
  press("Delete");
  await settle();
  expect([sent(), queryAll("dialog").length]).toEqual([[`DELETE ${ONE}`, MINE], 0]);
});

it("shows a JIG to the teacher", async () => {
  api.replies[`POST ${ONE}/submit`] = [204];
  await open([], [makeMine()]);
  api.replies[MINE] = [200, { jigs: [makeMine({ state: "submitted" })], modules: [], canCreate: true }];
  press("Show my teacher: My animals");
  await settle();
  expect(sent()).toEqual([`POST ${ONE}/submit`, MINE]);
  expect(dialogText()).toEqual(["Your teacher can see it now!", "They’ll play your JIG and tell you what they think."]);
  expect(hasButton("Show my teacher: My animals")).toBe(false);
});

it("deletes a JIG after asking, with the focus on Close", async () => {
  api.replies[`DELETE ${ONE}`] = [204];
  await open([], [makeMine()]);
  press("Delete My animals");
  expect(dialogText()).toEqual(["Delete this JIG?", "My animals", "You can’t get it back."]);
  expect([button("Close").hasAttribute("autofocus"), button("Delete").hasAttribute("autofocus")]).toEqual([true, false]);
  api.replies[MINE] = [200, { jigs: [], modules: [], canCreate: true }];
  press("Delete");
  await settle();
  expect([sent(), messages().at(-1)]).toEqual([[`DELETE ${ONE}`, MINE], "You haven’t made a JIG yet."]);
});

it("asks the teacher when there is no room for another JIG", async () => {
  await open([], [], false);
  press("Make a JIG");
  expect(dialogText()).toEqual(["Ask your teacher", "You can’t make a new JIG right now. You can still play and change the ones you have."]);
  expect(button("Close").hasAttribute("autofocus")).toBe(false);
});

it("opens the studio when there is", async () => {
  await open();
  press("Make a JIG");
  expect([hasButton("Sign out"), hasButton("My JIGs"), queryAll("dialog").length]).toEqual([false, true, 0]);
});

it.each([
  [() => Promise.resolve(), "Copied!"],
  [() => Promise.reject(new DOMException("no", "NotAllowedError")), "It couldn’t be copied. Scan the picture instead."],
])("shows and copies the family's link, and says how it went (%#)", async (copying, message) => {
  const writeText = vi.fn(copying);
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  await open([], [makeMine({ state: "approved", familyToken: id(60) })]);
  press("Get my link: My animals");
  expect(find('[aria-label="QR code with your link"] svg').getAttribute("viewBox")).toBe("0 0 200 200");
  expect(dialogText().at(-1)).toBe("");
  press("Copy my link");
  await settle();
  expect([writeText.mock.calls, dialogText().at(-1)]).toEqual([[[`${window.location.origin}/kids/family#${id(60)}`]], message]);
  press("Close");
  press("Get my link: My animals");
  expect(dialogText().at(-1)).toBe("");
});
