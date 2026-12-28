// The main area of the card editors: the empty picture, the pairs of cards, or the settings step's preview.
//
// Owns: components/src/module/_groups/cards/edit/main/{dom,state}.rs, except render_main_cards (main-cards.tsx).
// Consumers: groups/cards/edit/kind/state.ts.
// Cases: pair/card/card.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, type Component } from "solid-js";
import { routedEffect } from "../../../../../lib/routed";
import { MainEmpty } from "../../../../../ui/main-empty/main-empty";
import { isEmptySignal, type CardsBase, type CardsRawData } from "../state";
import { MainCards } from "./main-cards";

const STR_EMPTY = "Add content to get started";

export interface MainProps<RawData extends CardsRawData, Extra> {
  base: CardsBase<RawData, Extra>;
  /** The settings step's main area. */
  MainSettings: Component<{ base: CardsBase<RawData, Extra> }>;
}

export function Main<RawData extends CardsRawData, Extra>(props: MainProps<RawData, Extra>): JSX.Element {
  return (
    <Show
      when={isEmptySignal(props.base) && !(props.base.mode === "Images" && props.base.step.signal() === "One")}
      fallback={<Content base={props.base} MainSettings={props.MainSettings} />}
    >
      <MainEmpty message={STR_EMPTY} host={{ "data-testid": "cards.mainEmpty", style: { "grid-column": "1", "grid-row": "1" } }} />
    </Show>
  );
}

function Content<RawData extends CardsRawData, Extra>(props: MainProps<RawData, Extra>): JSX.Element {
  const { base, MainSettings } = props;
  // A step starts without a selection.
  routedEffect(
    () => base.step.signal(),
    () => base.selectedPair.set(null),
  );
  return (
    <Show when={base.step.signal()} keyed>
      {(step) => (step === "Three" ? <MainSettings base={base} /> : <MainCards base={base} step={step} />)}
    </Show>
  );
}
