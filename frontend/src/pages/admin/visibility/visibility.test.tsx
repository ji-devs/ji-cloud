import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { AdminVisibilityItem, AdminVisibilityResponse } from "../../../contract/index";
import { get, mount, stubBrowser } from "../../../ui/overlay/testing";
import { Answer, cleanUp, press, settle, startServer, takeSent, toastTexts, type FakeServer } from "../users/testing";
import { VisibilityPage } from "./visibility";

const LOAD = "GET /v1/admin/visibility";
const SAVE = "PATCH /v1/admin/visibility";
const MEMORY: AdminVisibilityItem = { item: { module: "Memory" }, isVisible: true, isAvailable: true };
const CUSTOM: AdminVisibilityItem = { item: { module: "HtmlPackage" }, isVisible: false, isAvailable: false };
const KIDS: AdminVisibilityItem = { item: { feature: "kidsCreate" }, isVisible: true, isAvailable: true };
const answer = (...items: AdminVisibilityItem[]): AdminVisibilityResponse => ({ items });

let server: FakeServer;
const rows = (): (string | undefined)[][] => [...document.querySelectorAll("li")].map((row) => [...row.querySelectorAll("div > span, div + span")].map((span) => span.textContent));
const input = (name: string): HTMLInputElement => get(`[role="switch"][aria-label="${name}"]`, HTMLInputElement);

beforeEach(async () => {
  stubBrowser();
  server = startServer();
  server.answers[LOAD] = answer(MEMORY, CUSTOM, KIDS);
  mount(() => <VisibilityPage />);
  await settle();
});
afterEach(() => {
  cleanUp();
  vi.unstubAllGlobals();
});

it("lists the features, then the activities by the names that teachers know", () => {
  expect(rows()).toEqual([
    ["Students making JIGs", "Shown"],
    ["Memory Game", "Shown"],
    ["Custom Activity", "Not set up on this site yet"],
  ]);
  expect(input("Custom Activity").disabled).toBe(true);
});

it("saves a switch at once, and the next one after it", async () => {
  takeSent(server);
  let done = (): void => undefined;
  server.answers[SAVE] = new Answer(200, answer({ ...MEMORY, isVisible: false }, CUSTOM, KIDS), new Promise((resolve) => (done = resolve)));
  await press(input("Memory Game"));
  expect(server.sent).toEqual([`${SAVE} {"item":{"module":"Memory"},"isVisible":false}`]);
  await press(input("Students making JIGs"));
  expect(takeSent(server)).toHaveLength(1);
  done();
  await settle();
  expect(server.sent).toEqual([`${SAVE} {"item":{"feature":"kidsCreate"},"isVisible":false}`]);
  expect(rows()[1]).toEqual(["Memory Game", "Hidden"]);
  expect([input("Memory Game").checked, input("Students making JIGs").checked]).toEqual([false, false]);
  expect(toastTexts().slice(-2)).toEqual(["Memory Game is now hidden", "Students making JIGs is now hidden"]);
});

it("puts the switch back when it could not be saved", async () => {
  await press(input("Students making JIGs"));
  expect(toastTexts().at(-1)).toContain("Couldn't save that: ");
  expect([input("Students making JIGs").checked, input("Students making JIGs").disabled]).toEqual([true, false]);
});

it("says why it did not load", async () => {
  cleanUp();
  server.answers[LOAD] = {};
  mount(() => <VisibilityPage />);
  expect(document.body.textContent).toContain("Loading…");
  await settle();
  expect(document.body.textContent).toContain("Couldn't load what is shown: ");
});
