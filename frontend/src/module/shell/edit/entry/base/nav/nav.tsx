// The step bar of a module editor, in the sidebar and in the preview's header.
//
// Owns: render_nav (components/src/module/_common/edit/entry/base/nav/dom.rs).
// Legacy behavior: components/src/module/_common/edit/entry/base/nav/dom.rs:31 (PB-Q-base-41): whether a step is locked is read
// once, when the bar is made.
// Consumers: regular.tsx, preview.tsx. Cases: entry.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, untrack } from "solid-js";
import { onCapture } from "../../../../../../lib/listen";
import { StepNav } from "../../../../../../ui/step-nav/step-nav";
import { StepsNav } from "../../../../../../ui/steps-nav/steps-nav";
import type { BaseExt } from "../../strategy";
import { tryChangeStep } from "../actions";
import type { AppBase } from "../state";

/** The number of steps from which the bar is narrow. */
const DENSE_STEPS = 5;

export interface NavProps<RawData, Mode, Step, Base extends BaseExt<Step>> {
  /** Read once. */
  readonly state: AppBase<RawData, Mode, Step, Base>;
}

export function Nav<RawData, Mode, Step, Base extends BaseExt<Step>>(props: NavProps<RawData, Mode, Step, Base>): JSX.Element {
  const state = untrack(() => props.state);
  const { steps } = state.body;
  const dense = steps.list.length >= DENSE_STEPS;
  return (
    <StepsNav dense={dense} host={{ "data-slot": "nav" }}>
      <For each={steps.list}>
        {(step, at) => {
          const locked = state.base.isStepLocked?.(step) ?? false;
          return (
            <StepNav
              dense={dense}
              locked={locked}
              number={steps.asNumber(step)}
              label={steps.label(step)}
              active={state.step.signal() === step}
              completed={state.stepsCompleted.signal().has(step)}
              last={at() === steps.list.length - 1}
              host={{
                "data-testid": "moduleEditor.stepNav",
                ref: onCapture("click", () => {
                  if (!locked) tryChangeStep(state, step);
                }),
              }}
            />
          );
        }}
      </For>
    </StepsNav>
  );
}
