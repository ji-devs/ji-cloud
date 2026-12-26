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
  history.replaceState(null, "", `/module/card-quiz/edit/jig/${NIL}/${NIL}${search}`);
  const requests = fakeApi();
  const { createState } = await import("./state");
  const state = createState({ jigId: NIL }, NIL);
  await settle();
  const phase = state.phase.get();
  if (phase.kind !== "Base") throw new Error(`the phase is ${phase.kind}`);
  return { createState, requests, base: phase.appBase.base, step: phase.appBase.step };
}

it("makes the module of the nil id itself and saves nothing", async () => {
  const { requests, base, step } = await openFixture();
  expect([base.mode, base.themeId.get(), base.pairs.get().length, step.get(), base.assessReview]).toEqual(["WordsAndImages", "Chalkboard", 6, "One", false]);
  expect(base.pairs.get().map((pair) => pair.map(({ content }) => content.kind))).toEqual(Array.from({ length: 6 }, () => ["Text", "Image"]));
  const { replaceDualList } = await import("../../../groups/cards/edit/actions");
  replaceDualList(base, [["a", "1"], ["b", "2"]]);
  await settle();
  expect(requests.filter((request) => request.method !== "GET")).toEqual([]);
});

it("acts as an Assess & Review activity when the URL asks for it, and still opens the content step", async () => {
  const { base, step } = await openFixture("?assess_review");
  expect([base.assessReview, step.get(), base.isStepLocked?.("One")]).toEqual([true, "One", true]);
});

it("starts again for another module in the same page", async () => {
  const { createState } = await openFixture();
  expect(() => createState({ jigId: NIL }, NIL)).not.toThrow();
});

it("prints its cards one side each, and leaves an empty question_ids out of the preview's message", async () => {
  const { cardQuizEditStrategy } = await import("./state");
  const { cardQuizBody } = await import("../body");
  const { prints, rawFields } = cardQuizEditStrategy;
  if (typeof prints !== "object") throw new Error("no cards");
  expect([prints.layout, prints.pairs({ content: null }), prints.pairs(cardQuizBody.newWithModeAndTheme("Lettering", "Chalkboard"))]).toEqual(["single", [], []]);
  expect(rawFields).toEqual({ leftOut: { question_ids: "empty list" } });
});
