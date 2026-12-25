// Registration: the account at /user/register, then three steps of details at /user/continue-registration
// (frontend/apps/crates/entry/user/src/register/dom.rs).
// Legacy behavior: the steps have no URL of their own and no way back (register/dom.rs:21-30, PB-Q-user-auth-31).
// Consumers: pages/user/router.tsx.
import type { JSX } from "@solidjs/web";
import { Match, Switch } from "solid-js";
import type { RegisterQuery } from "../../../contract/index";
import { createMutable } from "../../../lib/mutable";
import { RegisterStart } from "./start/start";
import type { Step } from "./state";
import { RegisterStep1 } from "./step-1/step-1";
import { RegisterStep2 } from "./step-2/step-2";
import { RegisterStep3 } from "./step-3/step-3";

export interface RegisterPageProps {
  /** Both are read once. */
  readonly step: Step;
  readonly query: RegisterQuery;
}

export function RegisterPage(props: RegisterPageProps): JSX.Element {
  const { step: first, query } = props;
  const step = createMutable<Step>(first);
  const at = <K extends Step["kind"]>(kind: K): Extract<Step, { kind: K }> | undefined => {
    const now = step.signal();
    return isStep(now, kind) ? now : undefined;
  };
  return (
    <span>
      <Switch>
        <Match when={at("start")} keyed>
          {(_start) => <RegisterStart loginBeforeRegister={query.login_before_register} />}
        </Match>
        <Match when={at("one")} keyed>
          {(one) => <RegisterStep1 oauthProfile={one.oauthProfile} onNext={(step1) => step.set({ kind: "two", step1 })} />}
        </Match>
        <Match when={at("two")} keyed>
          {(two) => <RegisterStep2 step1={two.step1} onNext={(step2) => step.set({ kind: "three", step2 })} />}
        </Match>
        <Match when={at("three")} keyed>
          {(three) => <RegisterStep3 step2={three.step2} />}
        </Match>
      </Switch>
    </span>
  );
}

function isStep<K extends Step["kind"]>(step: Step, kind: K): step is Extract<Step, { kind: K }> {
  return step.kind === kind;
}
