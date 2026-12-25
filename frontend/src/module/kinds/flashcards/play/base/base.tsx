// The Flashcards player's view: the background and the game.
//
// Owns: the kind's part of entry/module/flashcards/play/src/base/dom.rs; the rest is groups/cards/play/kind/base/base.tsx.
// Consumers: ../index.ts (the kind's View). Cases: base.test.tsx.
import type { JSX } from "@solidjs/web";
import { CardsGameView } from "../../../../groups/cards/play/kind/base/base";
import { GameView } from "./game/game";
import type { Base } from "./state";

export function FlashcardsView(props: { readonly base: Base }): JSX.Element {
  return <CardsGameView base={props.base} GameView={GameView} />;
}
