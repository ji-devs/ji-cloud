// Registration: the account at /user/register, then three steps of details at /user/continue-registration
// (frontend/apps/crates/entry/user/src/register/dom.rs).
//
// Owns: which step shows. A step that was left stays in the page, hidden, with what was filled in. Each step is an entry
// of the history with the same address, so the browser's Back leads to the step before; the router ignores that, as the
// address does not change.
// Consumers: pages/user/router.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { RegisterQuery, RouteOAuthUserProfile } from "../../../contract/index";
import { onWindow } from "../../../lib/listen";
import { createMutable } from "../../../lib/mutable";
import { RegisterStart } from "./start/start";
import type { Step1Data, Step2Data } from "./state";
import { RegisterStep1 } from "./step-1/step-1";
import { RegisterStep2 } from "./step-2/step-2";
import { RegisterStep3 } from "./step-3/step-3";

const HISTORY_KEY = "registerStep";

export function RegisterPage(props: { /** Read once. */ readonly query: RegisterQuery }): JSX.Element {
  const { query } = props;
  return (
    <span>
      <RegisterStart loginBeforeRegister={query.login_before_register} />
    </span>
  );
}

type StepNumber = 1 | 2 | 3;

function stepOfHistory(state: unknown): StepNumber {
  const step: unknown = typeof state === "object" && state !== null ? Reflect.get(state, HISTORY_KEY) : undefined;
  return step === 2 || step === 3 ? step : 1;
}

export function RegisterStepsPage(props: { /** Read once. */ readonly oauthProfile: RouteOAuthUserProfile | null }): JSX.Element {
  const { oauthProfile } = props;
  const step = createMutable<StepNumber>(1);
  // The names were edited after they were checked: only Next leads on from there.
  let isEdited = false;
  const step1 = createMutable<Step1Data | null>(null);
  const step2 = createMutable<Step2Data | null>(null);
  const goOn = (next: StepNumber): void => {
    window.history.pushState({ [HISTORY_KEY]: next }, "");
    step.set(next);
  };
  onWindow("popstate", ({ state }) => {
    const wanted = isEdited ? 1 : stepOfHistory(state);
    // After a reload the history can hold steps that this page has not reached.
    step.set(wanted === 3 && step2.get() !== null ? 3 : wanted >= 2 && step1.get() !== null ? 2 : 1);
  });
  const shown = (at: StepNumber): JSX.CSSProperties => ({ display: step.signal() === at ? "contents" : "none" });
  return (
    <span>
      <span style={shown(1)}>
        <RegisterStep1
          oauthProfile={oauthProfile}
          onEdit={() => {
            isEdited = true;
          }}
          onNext={(data) => {
            isEdited = false;
            step1.set(data);
            goOn(2);
          }}
        />
      </span>
      <Show when={step1.signal() !== null}>
        <span style={shown(2)}>
          <RegisterStep2
            onNext={(data) => {
              step2.set(data);
              goOn(3);
            }}
          />
        </span>
      </Show>
      <Show when={step1.signal()}>
        {(one) => (
          <Show when={step2.signal()}>
            {(two) => (
              <span style={shown(3)}>
                <RegisterStep3 step1={one()} step2={two()} />
              </span>
            )}
          </Show>
        )}
      </Show>
    </span>
  );
}
