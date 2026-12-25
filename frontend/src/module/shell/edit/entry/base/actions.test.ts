import { createRoot, flush } from "solid-js";
import { expect, it, vi } from "vitest";
import { memoryBodyExt } from "../../../../../lib/module-body/memory";
import { createHistoryState } from "../../history/state";
import { JIG_ASSET, JIG_ID, MODULE, RAW, testKind, type KindOptions, type Raw } from "../../testing";
import { tryChangeStep } from "./actions";
import { useContinue } from "./continue";
import { createAppBase, createBaseInitFromRawArgs } from "./state";

async function setup(options: KindOptions = {}) {
  const saved: Raw[] = [];
  const kind = testKind(options);
  const history = createHistoryState(RAW, (raw) => saved.push(structuredClone(raw)), () => undefined);
  const args = createBaseInitFromRawArgs(kind.body, { assetId: JIG_ID, moduleId: MODULE, asset: JIG_ASSET, raw: RAW, source: "Load", history });
  const state = await createAppBase(kind, args);
  const base = state.base;
  const seen = () => ({ step: state.step.get(), completed: [...state.stepsCompleted.get()], saves: saved.length });
  return { state, base, saved, seen };
}

it("a step change completes the step it leaves and saves both as one entry", async () => {
  const { state, saved, seen } = await setup();
  tryChangeStep(state, "Three");
  expect(seen()).toEqual({ step: "Three", completed: ["One"], saves: 1 });
  expect(saved.map((raw) => raw.content?.base.editor_state)).toEqual([{ step: "Three", steps_completed: ["One"] }]);
});

it("the current step can be clicked: it is completed and saved again", async () => {
  const { state, seen } = await setup();
  tryChangeStep(state, "One");
  expect(seen()).toEqual({ step: "One", completed: ["One"], saves: 1 });
});

it("leaving the preview is neither recorded nor saved", async () => {
  const { state, seen } = await setup();
  tryChangeStep(state, "Four");
  tryChangeStep(state, "Two");
  expect(seen()).toEqual({ step: "Two", completed: ["One"], saves: 1 });
  expect(state.history.getCurrent().content?.base.editor_state.step).toBe("Four");
});

it("a kind can refuse a step change", async () => {
  const allowedStepChange = vi.fn(() => false);
  const { state, seen } = await setup({ base: () => ({ allowedStepChange }) });
  tryChangeStep(state, "Two");
  expect(allowedStepChange).toHaveBeenCalledWith("One", "Two");
  expect(seen()).toEqual({ step: "One", completed: [], saves: 0 });
});

function continueOf(state: Awaited<ReturnType<typeof setup>>["state"]): () => void {
  const click = createRoot(() => useContinue(state));
  flush();
  return () => {
    click();
    flush();
    flush();
  };
}

it("Continue goes to the next step, and from the last one nowhere", async () => {
  const { state, seen } = await setup();
  const click = continueOf(state);
  for (const step of ["Two", "Three", "Four", "Four"]) {
    click();
    expect(seen().step).toBe(step);
  }
  expect(seen().saves).toBe(3);
});

it("a click the kind handled is remembered: Continue runs again when canContinueNext becomes true", async () => {
  const continueNext = vi.fn(() => true);
  const { state, base, seen } = await setup({ base: () => ({ continueNext }) });
  const click = continueOf(state);
  click();
  expect(continueNext).toHaveBeenCalledTimes(1);
  expect(seen().step).toBe("One");
  base.canContinue.set(false);
  flush();
  expect(continueNext).toHaveBeenCalledTimes(1);
  continueNext.mockReturnValue(false);
  base.canContinue.set(true);
  flush();
  expect(continueNext).toHaveBeenCalledTimes(2);
  expect(seen().step).toBe("Two");
});

it("a kind whose canContinueNext follows the step runs Continue once more on the new step", async () => {
  const { state, seen } = await setup({ base: () => ({ continuesAgain: () => true }) });
  continueOf(state)();
  expect(seen()).toEqual({ step: "Two", completed: ["One", "Two"], saves: 2 });
});

it("takes the step, the steps done and the theme from the data", () => {
  const raw = memoryBodyExt.newWithModeAndTheme("Riddles", "Denim");
  memoryBodyExt.setEditorStateStep(raw, "Three");
  memoryBodyExt.insertEditorStateStepCompleted(raw, "One");
  const history = createHistoryState(raw, () => undefined, () => undefined);
  const args = createBaseInitFromRawArgs(memoryBodyExt, { assetId: JIG_ID, moduleId: MODULE, asset: JIG_ASSET, raw, source: "Load", history });
  expect([args.step.get(), [...args.stepsCompleted.get()], args.themeId.get()]).toEqual(["Three", ["One"], "Denim"]);
});
