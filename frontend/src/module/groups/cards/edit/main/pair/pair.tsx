// One pair of cards in the editor, with its number and, while a card's text is edited, the Hebrew helpers above it.
//
// Owns: components/src/module/_groups/cards/edit/main/pair/{dom,state}.rs and
// elements/src/module/_groups/cards/edit/main/card-pair/pair.ts.
// Consumers: ../main-cards.tsx.
// Cases: card/card.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { CardsStep } from "../../../../../../contract/index";
import { createMutable } from "../../../../../../lib/mutable";
import { HebrewButtons } from "../../../../../../ui/hebrew-buttons/hebrew-buttons";
import { hostAttrs } from "../../../../../../ui/host";
import type { CardsBase, CardsRawData, Pair as PairOfCards } from "../../state";
import { Card } from "./card/card";
import { createMainCard } from "./card/state";
import styles from "./pair.module.css";

export interface PairProps<RawData extends CardsRawData, Extra> {
  base: CardsBase<RawData, Extra>;
  step: CardsStep;
  pair: PairOfCards;
  /** Its place in the list, from 0. */
  row: number;
}

export function Pair<RawData extends CardsRawData, Extra>(props: PairProps<RawData, Extra>): JSX.Element {
  const root = hostAttrs("Pair", styles["host"], () => undefined);
  const { base, step, pair } = props;
  const left = createMainCard(base, step, pair, "left");
  const right = createMainCard(base, step, pair, "right");
  const hebrewButtonsOpen = createMutable(false);
  return (
    <span {...root} data-testid="cards.pair">
      <section>
        <div class={styles["cards"]}>
          <div class={styles["right"]}>
            <Card state={right} />
          </div>
          <div class={styles["left"]}>
            <Card state={left} />
          </div>
          <Show when={left.editingActive.signal() || right.editingActive.signal() || hebrewButtonsOpen.signal()}>
            <HebrewButtons kind="full" onOpenToggle={(open) => hebrewButtonsOpen.setNeq(open)} host={{ class: styles["hebrewButtons"] }} />
          </Show>
        </div>
      </section>
      <div class={styles["index"]} data-testid="cards.pairIndex">
        {props.row + 1}
      </div>
    </span>
  );
}
