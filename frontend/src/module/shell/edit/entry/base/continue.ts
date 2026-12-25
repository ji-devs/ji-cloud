// What the Continue button of a module editor does.
//
// Owns: render_footer's change_to (components/src/module/_common/edit/entry/base/dom/regular.rs:211-243).
// Consumers: regular.tsx. Cases: actions.test.ts.
import type { BaseExt } from "../strategy";
import { tryChangeStep } from "./actions";
import type { AppBase } from "./state";

/** Goes on within the step if the kind has more there, and to the next step otherwise. */
export function goOn<RawData, Mode, Step, Base extends BaseExt<Step>>(state: AppBase<RawData, Mode, Step, Base>): void {
  const { base } = state;
  const next = state.body.steps.next(state.step.get());
  if (next === undefined || !base.canContinueNext()) return;
  if (!base.continueNext()) tryChangeStep(state, next);
}
