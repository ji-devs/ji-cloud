// The Shoresh Wheel player's view: the screen of its game.
//
// Consumers: ../index.ts (the kind's View). Cases: ../index.test.ts, the tests of the games.
import type { JSX } from "@solidjs/web";
import { GameView } from "../../game/game";
import type { Base } from "./state";

export const ShoreshWheelView = (props: { readonly base: Base }): JSX.Element => <GameView game={props.base.game} />;
