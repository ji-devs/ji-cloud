// The Memory board: every card in its place, found ones hidden.
//
// Owns: entry/module/memory/play/src/base/stage/game/dom.rs and the play-main element
// (elements/src/module/memory/play/main.ts). Consumers: stage.tsx, until the game is over.
// Cases: ../../base.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, untrack } from "solid-js";
import { onCapture } from "../../../../../../../lib/listen";
import { routedOnCleanup } from "../../../../../../../lib/routed";
import { hostAttrs } from "../../../../../../../ui/host";
import { PlayCard } from "../../../../../../groups/cards/play/card/card";
import { isFlipped, isFound, type CardState } from "../../card/state";
import type { Base } from "../../state";
import { cardClick, evaluate } from "./actions";
import { gridColumns, gridNames, lastRowStart } from "./play-main";
import styles from "./play-main.module.css";

export interface GameProps {
  readonly state: Base;
}

export function Game(props: GameProps): JSX.Element {
  const state = untrack(() => props.state);
  const count = state.cards.length;
  routedOnCleanup(() => state.audio.set(undefined));
  const root = hostAttrs("PlayMain", styles["host"], () => ({ "data-testid": "memory.board" }));
  return (
    <span {...root} data-ncards={count}>
      <section class={[styles["grid"], styles["slotParent"], styles[`cols${gridColumns(count)}`]]} data-testid="memory.grid" data-grid={gridNames(count)}>
        <For each={state.cards}>{(card, at) => <MainCard state={state} card={card} isSecondColumn={at() === lastRowStart(count)} />}</For>
      </section>
    </span>
  );
}

interface MainCardProps {
  readonly state: Base;
  readonly card: CardState;
  readonly isSecondColumn: boolean;
}

/** A found card keeps its place in the grid: it is invisible, not removed. */
function MainCard(props: MainCardProps): JSX.Element {
  const click = (): void => {
    const pair = cardClick(props.state, props.card.id);
    if (pair !== undefined) void evaluate(props.state, pair[0], pair[1]);
  };
  const keepElement = (element: HTMLElement): void => {
    props.card.mainElem = element;
  };
  return (
    <PlayCard
      card={props.card.card}
      themeId={props.state.themeId}
      mode={props.state.mode}
      side={props.card.side}
      size="Memory"
      flipped={isFlipped(props.card.id, props.state.flipState.signal())}
      host={{
        "data-testid": "memory.card",
        class: props.isSecondColumn ? styles["secondColumn"] : undefined,
        style: { visibility: isFound(props.card) ? "hidden" : "visible" },
        ref: [onCapture("click", click), keepElement],
      }}
    />
  );
}
