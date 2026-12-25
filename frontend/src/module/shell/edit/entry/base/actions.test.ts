import { flush } from "solid-js";
import { expect, it, vi } from "vitest";
import type { Asset } from "../../../../../contract/index";
import { memoryBodyExt } from "../../../../../lib/module-body/memory";
import { createHistoryState } from "../../history/state";
import { JIG_ASSET, JIG_ID, MODULE, RAW, testKind, type KindOptions, type Raw } from "../../testing";
import { tryChangeStep } from "./actions";
import { goOn } from "./continue";
import { createAppBase, createBaseInitFromRawArgs } from "./state";

async function setup(options: KindOptions = {}, asset: Asset = JIG_ASSET) {
  const saved: Raw[] = [];
  const kind = testKind(options);
  const history = createHistoryState(RAW, (raw) => saved.push(structuredClone(raw)), () => undefined);
  const args = createBaseInitFromRawArgs(kind.body, { assetId: JIG_ID, moduleId: MODULE, asset, raw: RAW, source: "Load", history });
  const state = await createAppBase(kind, args);
  const base = state.base;
  const seen = () => ({ step: state.step.get(), completed: [...state.stepsCompleted.get()], saves: saved.length });
  return { state, base, saved, seen };
}

it("a step change completes the step it leaves and saves both, without a step for undo", async () => {
  const { state, saved, seen } = await setup();
  tryChangeStep(state, "Three");
  expect(seen()).toEqual({ step: "Three", completed: ["One"], saves: 1 });
  expect(saved.map((raw) => raw.content?.base.editor_state)).toEqual([{ step: "Three", steps_completed: ["One"] }]);
  expect(state.history.undoable()).toBe(false);
});

it("in a published JIG a step change waits for the next change", async () => {
  const { state, saved, seen } = await setup({}, { jig: { ...JIG_ASSET.jig, publishedAt: "2026-01-01T00:00:00Z" } });
  tryChangeStep(state, "Three");
  expect(seen()).toEqual({ step: "Three", completed: ["One"], saves: 0 });
  state.history.pushModify(() => undefined);
  expect(saved.map((raw) => raw.content?.base.editor_state)).toEqual([{ step: "Three", steps_completed: ["One"] }]);
});

it("a click on the current step changes nothing", async () => {
  const { state, seen } = await setup();
  tryChangeStep(state, "One");
  expect(seen()).toEqual({ step: "One", completed: [], saves: 0 });
});

it("leaving the preview is saved, but does not complete it", async () => {
  const { state, seen } = await setup();
  tryChangeStep(state, "Four");
  tryChangeStep(state, "Two");
  expect(seen()).toEqual({ step: "Two", completed: ["One"], saves: 2 });
  expect(state.history.getCurrent().content?.base.editor_state).toEqual({ step: "Two", steps_completed: ["One"] });
});

it("a kind can refuse a step change", async () => {
  const allowedStepChange = vi.fn(() => false);
  const { state, seen } = await setup({ base: () => ({ allowedStepChange }) });
  tryChangeStep(state, "Two");
  expect(allowedStepChange).toHaveBeenCalledWith("One", "Two");
  expect(seen()).toEqual({ step: "One", completed: [], saves: 0 });
});

it("Continue goes to the next step, and from the last one nowhere", async () => {
  const { state, seen } = await setup();
  for (const step of ["Two", "Three", "Four", "Four"]) {
    goOn(state);
    expect(seen().step).toBe(step);
  }
  expect(seen().saves).toBe(3);
});

it("a click the kind handled is over: the step stays also when it becomes complete again", async () => {
  const continueNext = vi.fn(() => true);
  const { state, base, seen } = await setup({ base: () => ({ continueNext }) });
  goOn(state);
  base.canContinue.set(false);
  flush();
  goOn(state);
  continueNext.mockReturnValue(false);
  base.canContinue.set(true);
  flush();
  expect(continueNext).toHaveBeenCalledTimes(1);
  expect(seen().step).toBe("One");
});

it("takes the step, the steps done and the theme from the data", () => {
  const raw = memoryBodyExt.newWithModeAndTheme("Riddles", "Denim");
  memoryBodyExt.setEditorStateStep(raw, "Three");
  memoryBodyExt.insertEditorStateStepCompleted(raw, "One");
  const history = createHistoryState(raw, () => undefined, () => undefined);
  const args = createBaseInitFromRawArgs(memoryBodyExt, { assetId: JIG_ID, moduleId: MODULE, asset: JIG_ASSET, raw, source: "Load", history });
  expect([args.step.get(), [...args.stepsCompleted.get()], args.themeId.get()]).toEqual(["Three", ["One"], "Denim"]);
});
