// What the Continue button of a module editor does.
//
// Owns: render_footer's change_to and its future (components/src/module/_common/edit/entry/base/dom/regular.rs:211-243).
// Consumers: regular.tsx, one per page body. Cases: continue.test.ts.
import { createMutable } from "../../../../../lib/mutable";
import { routedEffect } from "../../../../../lib/routed";
import type { BaseExt } from "../strategy";
import { tryChangeStep } from "./actions";
import type { AppBase } from "./state";

/**
 * Returns the click handler. Call it in a component body: it lives as long as the page body.
 * Legacy behavior: components/src/module/_common/edit/entry/base/dom/regular.rs:211-243:
 * - the step clicked for is never forgotten, so when the kind handled the click itself, every later change that makes
 *   canContinueNext true runs Continue again without a click (PB-Q-base-06, PB-Q-shared-board-115);
 * - a kind whose canContinueNext follows the step runs Continue once more on the new step (PB-Q-tracing-01).
 */
export function useContinue<RawData, Mode, Step, Base extends BaseExt<Step>>(state: AppBase<RawData, Mode, Step, Base>): () => void {
  const { base } = state;
  const changeTo = createMutable<{ readonly step: Step } | undefined>(undefined);

  const goTo = (to: Step): void => {
    if (!base.continueNext()) tryChangeStep(state, to);
  };

  routedEffect(
    () => {
      const to = changeTo.signal();
      // A new object each time: every change of what canContinueNext reads runs it again.
      return base.canContinueNext() && to !== undefined ? { step: to.step } : undefined;
    },
    (to) => {
      if (to === undefined) return;
      const from = state.step.get();
      goTo(to.step);
      if (state.step.get() !== from && base.continuesAgain?.() === true) goTo(to.step);
    },
  );

  return () => {
    const next = state.body.steps.next(state.step.get());
    changeTo.set(next === undefined ? undefined : { step: next });
  };
}
