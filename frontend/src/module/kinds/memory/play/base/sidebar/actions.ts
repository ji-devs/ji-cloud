// Sends a found card on its way to the sidebar.
//
// Owns: entry/module/memory/play/src/base/sidebar/actions.rs. Consumers: sidebar.tsx. Cases: ../base.test.tsx.
import { unwrapJi } from "../../../../../../lib/crash";
import { startCardAnimation } from "../card/animation";
import type { CardState } from "../card/state";
import type { Base } from "../state";

export function startAnimation(state: Base, card: CardState): void {
  state.isAnimating.update((count) => count + 1);
  card.animation.set(startCardAnimation(unwrapJi(card.mainElem), card.side));
}
