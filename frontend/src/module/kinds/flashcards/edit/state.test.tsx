import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fakeApi, settle } from "../../../shell/edit/testing";

vi.mock("../../../../lib/audio/mixer");
vi.mock("../../../../lib/screenshot");

const NIL = "00000000-0000-0000-0000-000000000000";

beforeEach(() => {
  // The debug settings are set once per page.
  vi.resetModules();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  history.replaceState(null, "", "/");
  document.body.innerHTML = "";
});

async function openFixture(search = "") {
  history.replaceState(null, "", `/module/flashcards/edit/jig/${NIL}/${NIL}${search}`);
  const requests = fakeApi();
  const { createState } = await import("./state");
  const state = createState({ jigId: NIL }, NIL);
  await settle();
  return { createState, requests, state };
}

it("the nil id has no content yet: the choose page, without a write", async () => {
  const { requests, state } = await openFixture();
  const phase = state.phase.get();
  if (phase.kind !== "Choose") throw new Error(`the phase is ${phase.kind}`);
  expect(requests.filter((request) => request.method !== "GET")).toEqual([]);
});

it("starts again for another module in the same page", async () => {
  const { createState } = await openFixture();
  expect(() => createState({ jigId: NIL }, NIL)).not.toThrow();
});

it("acts as an Assess & Review activity when the URL asks for it", async () => {
  await openFixture("?assess_review");
  const { settings } = await import("./debug");
  expect(settings().base).toEqual({ step3Tab: "play-settings", assessReview: true });
});

it("prints both sides of its cards", async () => {
  await openFixture();
  const { flashcardsEditStrategy } = await import("./state");
  const { flashcardsBody } = await import("../body");
  const { prints } = flashcardsEditStrategy;
  if (typeof prints !== "object") throw new Error("no cards");
  expect([prints.layout, prints.pairs({ content: null }), prints.pairs(flashcardsBody.newWithModeAndTheme("Lettering", "Chalkboard"))]).toEqual(["double", [], []]);
});
