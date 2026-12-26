// The sidebar of the card editors: the sidebar of the open step. The preview step has none.
//
// Owns: components/src/module/_groups/cards/edit/sidebar/dom.rs.
// Consumers: groups/cards/edit/kind/state.ts.
// Cases: sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { Match, Show, Switch } from "solid-js";
import { keepTab } from "../../../../shell/edit/kept-tab";
import type { CardsRawData } from "../state";
import type { SidebarState } from "./state";
import { Step1 } from "./step-1/step-1";
import { createStep1 } from "./step-1/state";
import { Step2 } from "./step-2/step-2";
import { createStep2 } from "./step-2/state";
import { Step3 } from "./step-3/step-3";
import { createStep3 } from "./step-3/state";

export interface SidebarProps<RawData extends CardsRawData, Extra> {
  /** Read once. */
  state: SidebarState<RawData, Extra>;
}

export function Sidebar<RawData extends CardsRawData, Extra>(props: SidebarProps<RawData, Extra>): JSX.Element {
  const { state } = props;
  const firstStep = state.base.step.get();
  return (
    <Show when={state.base.step.signal()} keyed>
      {(step) => {
        // A step opens on its own first tab.
        state.tabKind.set(undefined);
        if (step !== firstStep) keepTab(undefined);
        return (
          <Switch>
            <Match when={step === "One"}>
              <Step1 state={createStep1(state)} />
            </Match>
            <Match when={step === "Two"}>
              <Step2 state={createStep2(state)} />
            </Match>
            <Match when={step === "Three"}>
              <Step3 state={createStep3(state)} />
            </Match>
          </Switch>
        );
      }}
    </Show>
  );
}
