// The found pairs beside the Memory board, and the flight of each card to its place there.
//
// Owns: entry/module/memory/play/src/base/sidebar/dom.rs and the play-sidebar element
// (elements/src/module/memory/play/sidebar.ts). Every card is here from the start, hidden until its flight begins.
// Consumers: base.tsx. Cases: ../base.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, untrack } from "solid-js";
import { rustNumberDisplay } from "../../../../../../contract/index";
import { routedEffect } from "../../../../../../lib/routed";
import { hostAttrs } from "../../../../../../ui/host";
import { PlayCard } from "../../../../../groups/cards/play/card/card";
import { hasEnded, isFound, type CardState } from "../card/state";
import type { Base } from "../state";
import { startAnimation } from "./actions";
import styles from "./sidebar.module.css";

/** The height a landed pair takes, in rem before the card's scale (sidebar/dom.rs:69). */
export const PAIR_OFFSET = 222;

export interface SidebarProps {
  readonly state: Base;
}

export function Sidebar(props: SidebarProps): JSX.Element {
  const state = untrack(() => props.state);
  const rootAttrs = hostAttrs("PlaySidebar", styles["root"], () => ({ "data-slot": "sidebar", "data-testid": "memory.sidebar" }));
  return (
    <span
      {...rootAttrs}
      data-animating={state.isAnimating.signal() > 0 ? "" : undefined}
    >
      <div class={styles["wrapper"]}>
        <div class={styles["pairs"]}>
          <For each={state.cards}>{(card) => <SidebarCard state={state} card={card} />}</For>
        </div>
      </div>
    </span>
  );
}

/** Reactive. The newest pair is on top: each later one moves the landed cards down. */
export function sidebarTransform(state: Base, card: CardState): string {
  const found = state.foundPairs.signal().length;
  const flight = card.animation.signal()?.state.signal();
  if (flight === undefined) return "none";
  const offset = flight.finished ? (Math.max(found - 1, 0) - (card.foundIndex.get() ?? 0)) * PAIR_OFFSET : 0;
  return `scale(${rustNumberDisplay(flight.scale)}) translate(${rustNumberDisplay(flight.x)}rem, ${rustNumberDisplay(flight.y + offset)}rem)`;
}

function SidebarCard(props: SidebarProps & { readonly card: CardState }): JSX.Element {
  const { state, card } = untrack(() => ({ state: props.state, card: props.card }));
  routedEffect(
    () => card.foundIndex.signal(),
    (foundIndex) => {
      if (foundIndex !== undefined) startAnimation(state, card);
    },
  );
  routedEffect(
    () => hasEnded(card),
    (isOver) => {
      if (isOver) state.isAnimating.update((count) => count - 1);
    },
  );
  return (
    <PlayCard
      card={card.card}
      themeId={state.themeId}
      mode={state.mode}
      side={card.side}
      size="Memory"
      flipped
      hasTransform
      host={{
        "data-testid": "memory.sidebarCard",
        style: { display: isFound(card) ? "block" : "none", transform: sidebarTransform(state, card) },
      }}
    />
  );
}
