// The grid of card pairs, with "Add a pair" at its end in the content step.
//
// Owns: render_main_cards (components/src/module/_groups/cards/edit/main/dom.rs) and
// elements/src/module/_groups/cards/edit/main/main.ts.
// Consumers: ./main.tsx; the settings step's main area of Memory.
// Cases: pair/card/card.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { CardsStep } from "../../../../../contract/index";
import { onCapture } from "../../../../../lib/listen";
import { hostAttrs } from "../../../../../ui/host";
import { addPair } from "../actions";
import { isEmptySignal, type CardsBase, type CardsRawData } from "../state";
import { AddPair } from "./add-pair";
import styles from "./main-cards.module.css";
import { Pair } from "./pair/pair";

export interface MainCardsProps<RawData extends CardsRawData, Extra> {
  base: CardsBase<RawData, Extra>;
  /** The step the cards are shown for; it does not change. */
  step: CardsStep;
}

export function MainCards<RawData extends CardsRawData, Extra>(props: MainCardsProps<RawData, Extra>): JSX.Element {
  const root = hostAttrs("MainCards", styles["host"], () => undefined);
  const { base, step } = props;
  return (
    <span {...root} data-testid="cards.pairList">
      <section class={styles["pairs"]}>
        <For each={base.pairs.signal()}>{(pair, row) => <Pair base={base} step={step} pair={pair} row={row()} />}</For>
        {/* Images mode has no word list that could make the first pair. */}
        <Show when={base.step.signal() === "One" && (base.mode === "Images" || !isEmptySignal(base))}>
          <AddPair themeId={base.themeId.signal()} host={{ "data-testid": "cards.addPair", ref: onCapture("click", () => addPair(base)) }} />
        </Show>
      </section>
    </span>
  );
}
