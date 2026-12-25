// The screens before a student is signed in, the pad, signing in and out, and the unattended screen.
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { mount, unmountAll } from "../../../ui/overlay/testing";
import { boxes, button, fakeApi, find, hasButton, keys, makeClass, NOA, padError, paste, press, queryAll, settle, signedIn, stubKidsBrowser, textOf, type, type FakeApi } from "../testing";
import { start } from "./actions";
import { KidZonePage } from "./kid-zone-page";
import { createKidZone } from "./state";

let api: FakeApi;
beforeEach(() => {
  stubKidsBrowser();
  api = fakeApi();
});
afterEach(() => {
  vi.useRealTimers();
  unmountAll();
  localStorage.clear();
});

const DOOR = "POST /v1/kids/code";
const SIGN_IN = "POST /v1/kids/session";
const SESSION = "GET /v1/kids/session";
const SIGN_OUT = "DELETE /v1/kids/session";
const NINE = ["Noa", "Adam", "Noam", "Dana", "Lior", "Gil", "Maya", "Omer", "רות"];

async function open(code: string | null = "123456"): Promise<void> {
  mount(() => <KidZonePage code={code} takeCard={() => null} />);
  await settle();
}
async function openClass(names: readonly string[] = ["Noa", "Adam", "נועם"]): Promise<void> {
  api.replies[DOOR] = [200, { class: makeClass(names) }];
  await open();
}
const names = (): string[] => queryAll("ul bdi").map(({ textContent }) => textContent);
const search = (): HTMLInputElement => find<HTMLInputElement>('input[type="search"]');
const requests = (to: string): unknown[] => api.sent.filter((one) => one.to === to).map(({ body }) => body);

it("lists the students of a class in its order", async () => {
  await openClass();
  expect([textOf("header"), textOf("h1")]).toEqual(["KidZoneKita Gimel Different code", "Welcome!"]);
  expect(document.activeElement).toBe(find("h1"));
  expect(names()).toEqual(["Noa", "Adam", "נועם"]);
  expect(queryAll('input[type="search"]')).toHaveLength(0);
  press("Different code");
  expect(textOf("h1")).toBe("Type in the code your teacher gave you");
  expect(api.sent).toHaveLength(1);
});

it("gives every five students another ring, by their place in the class", async () => {
  await openClass(Array.from({ length: 31 }, (_, at) => `Student ${at + 1}`));
  const rings = (): string[] => queryAll("li button > span").map((portrait) => portrait.style.getPropertyValue("--ring"));
  expect([0, 4, 5, 10, 15, 20, 25, 30].map((at) => rings()[at])).toEqual(["#ffffff", "#ffffff", "#fd7076", "#fed657", "#387af4", "#7ac38f", "#5662a3", "#ffffff"]);
  const pictures = queryAll("li img").map((image) => image.getAttribute("src"));
  expect(pictures[5]).toBe(pictures[0]);
  expect(new Set(pictures).size).toBe(5);
  type(search(), "student 6");
  expect(rings()).toEqual(["#fd7076"]);
});

it("searches from nine students, and keeps the search although the box is empty again (PB-Q-kids-kidzone-04)", async () => {
  await openClass(NINE);
  type(search(), "  NOA ");
  expect(names()).toEqual(["Noa", "Noam"]);
  type(search(), "zzz");
  expect(textOf('p[role="status"]')).toBe("No name like that. Try again or ask your teacher.");
  type(search(), "dana");
  queryAll("li button")[0]?.click();
  flush();
  press("That’s not me");
  expect([search().value, names()]).toEqual(["", ["Dana"]]);
  type(search(), "");
  expect(names()).toEqual(NINE);
});

it("says that a class has no students yet", async () => {
  await openClass([]);
  expect(textOf('p[role="status"]')).toBe("There are no names here yet. Ask your teacher.");
});

async function chooseAdam(): Promise<void> {
  await openClass();
  queryAll("li button")[1]?.click();
  flush();
}

it("signs in after the fourth digit, and then loads both lists", async () => {
  api.replies = signedIn();
  api.replies[SIGN_IN] = [201, NOA];
  await chooseAdam();
  expect(textOf("h1")).toBe("Hi Adam! Type your password");
  expect(find('[role="status"]').getAttribute("aria-label")).toBe("0 of 4 numbers typed");
  expect([boxes(), button("Clear").disabled]).toEqual(["____", true]);
  for (const digit of "0042") press(digit);
  expect(find('[role="status"]').getAttribute("aria-label")).toBe("4 of 4 numbers typed");
  expect([boxes(), button("5").disabled, button("Clear").disabled]).toEqual(["0042", true, false]);
  await settle();
  expect(requests(SIGN_IN)).toEqual([{ code: 123456, student: makeClass(["", ""]).students[1]?.id, password: "0042" }]);
  expect(api.sent.slice(-2).map(({ to }) => to)).toEqual(["GET /v1/kids/given", "GET /v1/kids/jigs"]);
  expect(textOf("h1")).toBe("Hi Noa");
});

it.each([
  [[401, {}], "That’s not it. Check your card and try again."],
  [[404, {}], "That’s not it. Check your card and try again."],
  [[423, {}], "Too many tries. Wait one minute, or ask your teacher."],
  [[429, {}], "Too many wrong tries here. Wait a few minutes, or scan your card."],
  [[501, {}], "That didn’t work. Check the internet and try again."],
  [new TypeError("offline"), "That didn’t work. Check the internet and try again."],
] as const)("says why a password was refused (%#)", async (reply, message) => {
  await chooseAdam();
  api.replies[SIGN_IN] = reply;
  const heading = find("h1");
  keys(..."1111");
  await settle();
  expect([boxes(), padError(), button("1").disabled]).toEqual(["____", message, false]);
  // The screen is not made anew.
  expect(find("h1")).toBe(heading);
  keys("2");
  expect([boxes(), padError()]).toEqual(["2___", ""]);
});

it("takes keys and pasted digits, and drops what is too much", async () => {
  await chooseAdam();
  api.replies[SIGN_IN] = [401, {}];
  keys("1", "2", "Backspace", "x", "Enter", "٣");
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "3", ctrlKey: true }));
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "3", metaKey: true }));
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "3", altKey: true }));
  flush();
  expect(boxes()).toBe("1___");
  press("Clear");
  expect([boxes(), button("Clear").disabled]).toEqual(["____", true]);
  press("7");
  paste("no digits");
  expect(boxes()).toBe("7___");
  paste("9-8 7");
  expect(boxes()).toBe("987_");
  paste("123456");
  await settle();
  expect(requests(SIGN_IN)).toHaveLength(1);
  expect(requests(SIGN_IN)[0]).toMatchObject({ password: "1234" });
});

it("goes on with a password after its screen was left (PB-Q-kids-kidzone-14)", async () => {
  await chooseAdam();
  let answer: (reply: readonly [number, unknown]) => void = () => undefined;
  api.replies[SIGN_IN] = new Promise((resolve) => {
    answer = resolve;
  });
  keys(..."1234");
  await settle();
  press("That’s not me");
  Object.assign(api.replies, signedIn());
  answer([201, NOA]);
  await settle();
  expect(textOf("h1")).toBe("Hi Noa");
});

it("shows the session's end over whatever was typed by then (PB-Q-kids-kidzone-06)", async () => {
  api.replies = signedIn();
  api.replies["GET /v1/kids/given"] = [401, {}];
  let answer: (reply: readonly [number, unknown]) => void = () => undefined;
  api.replies["GET /v1/kids/jigs"] = new Promise((resolve) => {
    answer = resolve;
  });
  await open(null);
  expect(padError()).toBe("Time to sign in again. Type your code.");
  keys("1", "2");
  expect([boxes(), padError()]).toEqual(["12____", ""]);
  find("h1").blur();
  answer([401, {}]);
  await settle();
  expect([boxes(), padError()]).toEqual(["______", "Time to sign in again. Type your code."]);
  expect(document.activeElement).toBe(find("h1"));
});

it("signs out at once, and again before the next page when the first request failed", async () => {
  api.replies = signedIn();
  api.replies[SIGN_OUT] = [500, {}];
  await open(null);
  press("Sign out");
  expect(textOf("h1")).toBe("Type in the code your teacher gave you");
  await settle();
  expect(requests(SIGN_OUT)).toEqual([undefined]);
  expect(padError()).toBe("");
  unmountAll();
  await open(null);
  expect(textOf("h1")).toBe("Type in the code your teacher gave you");
  expect(requests(SESSION)).toHaveLength(1);
  unmountAll();
  api.replies[SIGN_OUT] = [204];
  await open(null);
  expect([requests(SIGN_OUT).length, requests(SESSION).length]).toEqual([3, 2]);
});

const MINUTE = 60_000;
async function forward(ms: number): Promise<void> {
  await vi.advanceTimersByTimeAsync(ms);
  flush();
}
/** Home, with the clock in the test's hands. */
async function openHome(): Promise<void> {
  vi.useFakeTimers();
  api.replies = signedIn();
  api.replies[SIGN_OUT] = [204];
  mount(() => <KidZonePage code={null} takeCard={() => null} />);
  await forward(5);
  expect(hasButton("Sign out")).toBe(true);
}

it("signs out a screen nobody touched for more than an hour", async () => {
  await openHome();
  await forward(59 * MINUTE);
  keys("x");
  await forward(60 * MINUTE);
  expect(hasButton("Sign out")).toBe(true);
  await forward(MINUTE);
  expect(requests(SIGN_OUT)).toHaveLength(1);
  expect(textOf("h1")).toBe("Type in the code your teacher gave you");
  // One request for the key, none without a touch.
  expect(requests(SESSION)).toHaveLength(2);
  await forward(120 * MINUTE);
  expect(requests(SIGN_OUT)).toHaveLength(1);
});

it("does not sign out in the middle of a JIG of their own, and starts counting after it", async () => {
  const zone = createKidZone();
  vi.useFakeTimers();
  api.replies = signedIn();
  start(zone, null, null);
  await forward(5);
  const screen = zone.screen.get();
  if (screen.kind !== "Home") throw new Error(screen.kind);
  screen.home.window.set({ kind: "Play", id: "j", play: { url: "/x" } as never });
  await forward(180 * MINUTE);
  expect(requests(SIGN_OUT)).toHaveLength(0);
  screen.home.window.set(null);
  await forward(59 * MINUTE);
  expect(requests(SIGN_OUT)).toHaveLength(0);
  await forward(2 * MINUTE);
  expect(requests(SIGN_OUT)).toHaveLength(1);
});

it("tells the server every ten minutes that a student is busy", async () => {
  await openHome();
  await forward(5 * MINUTE);
  window.dispatchEvent(new Event("pointerdown"));
  await forward(5 * MINUTE - 1000);
  expect(requests(SESSION)).toHaveLength(1);
  await forward(MINUTE);
  expect(requests(SESSION)).toHaveLength(2);
  await forward(15 * MINUTE);
  expect(requests(SESSION)).toHaveLength(2);
  keys("x");
  await forward(MINUTE);
  expect(requests(SESSION)).toHaveLength(3);
});

it("stops looking when the page is left", async () => {
  await openHome();
  unmountAll();
  await forward(120 * MINUTE);
  expect(requests(SIGN_OUT)).toHaveLength(0);
});
