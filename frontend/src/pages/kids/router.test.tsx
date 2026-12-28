// The kids bundle's router, the code screen, play codes and the name question, against a stubbed API.
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { goToUrl } from "../../lib/routes";
import { mount, unmountAll } from "../../ui/overlay/testing";
import { takeCardToken } from "./kidzone/card-token";
import { KidsRouter } from "./router";
import { boxes, fakeApi, find, keys, makeClass, NOA, padError, PLAY, press, queryAll, settle, signedIn, stubKidsBrowser, textOf, type, type FakeApi } from "./testing";

let api: FakeApi;
beforeEach(() => {
  stubKidsBrowser();
  api = fakeApi();
});
afterEach(() => {
  unmountAll();
  vi.restoreAllMocks();
});

async function open(url: string, card: string | null = null): Promise<void> {
  goToUrl(url);
  flush();
  mount(() => <KidsRouter card={card} />);
  await settle();
}

const sent = (): string[] => api.sent.map(({ to, body }) => (body === undefined ? to : `${to} ${JSON.stringify(body)}`));
const frame = (): string => find("iframe").getAttribute("src") ?? "";
const SESSION = "GET /v1/kids/session";
const PLAY_CODE = "POST /v1/jig/codes/instance";
const WRONG = "That code didn’t work. Check your card and try again.";
const input = (): HTMLInputElement => find<HTMLInputElement>('input[data-slot="input"]');
const play = (): HTMLButtonElement => find<HTMLButtonElement>('[data-slot="play"] button');

it("shows the bar, then the code screen when nobody is signed in", async () => {
  goToUrl("/kids?code=123456");
  flush();
  mount(() => <KidsRouter card={null} />);
  expect(queryAll("main progress")).toHaveLength(1);
  await settle();
  expect(sent()).toEqual([SESSION]);
  expect(textOf("h1")).toBe("Type in the code your teacher gave you");
  expect(document.activeElement).toBe(find("h1"));
  expect([boxes(), padError()]).toEqual(["______", ""]);
  expect(queryAll("img").map((image) => image.getAttribute("alt"))).toEqual(["Jigzi", ""]);
});

it("a play code without scoring opens the player; closing it asks who is signed in", async () => {
  api.replies = { "POST /v1/kids/code": [200, '"playCode"'], [PLAY_CODE]: [200, { ...PLAY, settings: { ...PLAY.settings, scoring: false } }] };
  await open("/kids");
  keys(..."012345");
  expect(boxes()).toBe("012345");
  await settle();
  expect(sent()).toEqual([SESSION, 'POST /v1/kids/code {"code":12345}', `${PLAY_CODE} {"code":12345}`]);
  expect(api.sent.map(({ credentials }) => credentials)).toEqual(["include", "include", "same-origin"]);
  expect(api.sent.every(({ csrf }) => csrf === null)).toBe(true);
  expect(frame()).toMatch(/\?is_student=true&sig=abc$/);
  expect(queryAll("h1")).toHaveLength(0);
  find('[data-slot="close"]').click();
  flush();
  await settle();
  expect(sent()).toHaveLength(4);
  expect(sent().at(-1)).toBe(SESSION);
  expect(boxes()).toBe("______");
});

it.each([
  [404, WRONG],
  [429, "Too many wrong tries here. Wait a few minutes, or scan your card."],
  [500, "That didn’t work. Check the internet and try again."],
])("a code that opens nothing, refused with %i, says why on a new code screen", async (status, message) => {
  api.replies = { "POST /v1/kids/code": [status, {}] };
  await open("/kids/123456");
  expect(sent()).toEqual(['POST /v1/kids/code {"code":123456}', `${PLAY_CODE} {"code":123456}`]);
  expect([boxes(), padError()]).toEqual(["______", message]);
  keys("1");
  expect(padError()).toBe("");
});

it.each([
  ["/kids/000123", 123],
  ["/kids/+12", undefined],
  ["/kids/-5", undefined],
  ["/kids/abc", undefined],
  ["/kids/0000000123", undefined],
  ["/kids/99999999999", undefined],
  ["/kids/%31%32", 12],
])("submits the code of %s, or says that it is wrong", async (url, code) => {
  await open(url);
  expect(sent()).toEqual(code === undefined ? [] : [`POST /v1/kids/code {"code":${code}}`, `${PLAY_CODE} {"code":${code}}`]);
  expect(padError()).toBe(WRONG);
});

it("says that /kids/a/b is no page", async () => {
  await open("/kids/a/b");
  expect(textOf("h1")).toBe("We can’t find this page");
  expect(sent()).toEqual([]);
});

it("asks for a name when the code keeps scores, and gives it to the player in the hash", async () => {
  api.replies = { [PLAY_CODE]: [200, PLAY] };
  await open("/kids/123456");
  expect(textOf("h1")).toBe("Your name השם שלך");
  expect(find('[data-slot="clear"]').textContent).toBe("×Clear");
  expect([input().value, play().disabled, queryAll("iframe").length]).toEqual(["", true, 0]);
  type(input(), "Avi");
  expect(play().disabled).toBe(false);
  press("×Clear");
  expect([input().value, play().disabled]).toEqual(["", true]);
  // A click that reaches the host of the disabled button does nothing.
  find('[data-slot="play"]').click();
  flush();
  expect(queryAll("iframe")).toHaveLength(0);
  type(input(), "Dana Levi & co");
  play().click();
  flush();
  expect(frame()).toMatch(/&sig=abc#players_name=Dana%20Levi%20%26%20co$/);
});

it("starts with Enter, and takes no name of spaces nor half an emoji", async () => {
  api.replies = { [PLAY_CODE]: [200, PLAY] };
  await open("/kids/123456");
  type(input(), "a\ud83d");
  expect(input().value).toBe("a\ufffd");
  type(input(), "  ");
  expect(play().disabled).toBe(true);
  input().form?.requestSubmit();
  flush();
  expect(queryAll("iframe")).toHaveLength(0);
  type(input(), " Dana ");
  input().form?.requestSubmit();
  flush();
  expect(frame()).toMatch(/#players_name=Dana$/);
});

it("goes back from the name to the code screen, without the code in the address", async () => {
  api.replies = { [PLAY_CODE]: [200, PLAY] };
  await open("/kids/123456");
  press("Different code");
  await settle();
  expect(textOf("h1")).toBe("Type in the code your teacher gave you");
  expect(window.location.pathname).toBe("/kids");
});

it("says that it could not ask who is signed in, and asks again", async () => {
  api.replies = { [SESSION]: new TypeError("offline") };
  await open("/kids");
  expect(textOf("h1")).toBe("That didn’t work");
  api.replies = signedIn();
  press("Try again");
  await settle();
  expect(textOf("h1")).toBe("Hi Noa");
});

it("a new URL is a new page, which submits its own code", async () => {
  await open("/kids/111111");
  expect(padError()).toBe(WRONG);
  api.replies = { "POST /v1/kids/code": [200, { class: makeClass(["Noa"]) }] };
  goToUrl("/kids/123456");
  flush();
  expect(queryAll("main progress")).toHaveLength(1);
  await settle();
  expect(textOf("h1")).toBe("Welcome!");
});

it("signs in with the card of the address before anything else, once", async () => {
  const { "GET /v1/kids/session": _session, ...home } = signedIn();
  api.replies = { ...home, "POST /v1/kids/session/card": [201, NOA] };
  await open("/kids/123456", "tok-1");
  expect(sent()).toEqual(['POST /v1/kids/session/card {"token":"tok-1"}', "GET /v1/kids/given", "GET /v1/kids/jigs"]);
  expect(textOf("h1")).toBe("Hi Noa");
  goToUrl("/kids");
  flush();
  await settle();
  expect(sent().at(-1)).toBe(SESSION);
});

it("signs in with a card address that is opened while KidZone shows", async () => {
  api.replies = { "POST /v1/kids/session/card": [201, NOA] };
  await open("/kids");
  goToUrl("/kids#card=tok-2");
  flush();
  await settle();
  expect(sent()).toContain('POST /v1/kids/session/card {"token":"tok-2"}');
  expect(window.location.hash).toBe("");
});

it("says that a card no longer works", async () => {
  api.replies = { "POST /v1/kids/session/card": [401, {}] };
  await open("/kids", "old");
  expect(padError()).toBe("This card doesn’t work any more. Ask your teacher for a new one.");
});

it.each([
  ["/kids?x=1#card=tok-1", "tok-1", "/kids"],
  ["/kids/123456#card=", null, "/kids/123456"],
  ["/kids#other", null, "/kids#other"],
])("takes the card out of %s", (url, token, left) => {
  window.history.replaceState(null, "", url);
  expect(takeCardToken()).toBe(token);
  expect(window.location.pathname + window.location.search + window.location.hash).toBe(left);
});
