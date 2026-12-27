// The Alef-Bet Wheel player's view: the screen of its game.
//
// Consumers: ../index.ts (the kind's View). Cases: ../index.test.ts, the tests of the games.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { routedEffect } from "../../../../../lib/routed";
import { GameView } from "../../game/game";
import { begin } from "../../game/state";
import type { Base } from "./state";

export function AlefBetWheelView(props: { readonly base: Base }): JSX.Element {
  const { game, playPhase } = untrack(() => props.base);
  let isBegun = false;
  routedEffect(
    () => playPhase.signal(),
    (phase) => {
      if (phase !== "Playing" || isBegun) return;
      isBegun = true;
      begin(game);
    },
  );
  return <GameView game={game} />;
}
