// The screen of the activity's game, in the player and on the editor's canvas.
//
// Consumers: ../play/base/base.tsx, ../edit/base/main/main.tsx. Cases: the tests of the games.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { BalloonsView } from "../balloons/balloons";
import { BuildTheSoundView } from "../build-the-sound/build-the-sound";
import { ExploreView } from "../explore/explore";
import { SayItFastView } from "../say-it-fast/say-it-fast";
import { WordBuilderView } from "../word-builder/word-builder";
import type { Game } from "./state";

export function GameView(props: { readonly game: Game }): JSX.Element {
  const shown = untrack(() => props.game);
  switch (shown.mode) {
    case "Explore":
      return <ExploreView explore={shown.game} />;
    case "BuildTheSound":
      return <BuildTheSoundView game={shown.game} />;
    case "SayItFast":
      return <SayItFastView game={shown.game} />;
    case "WordBuilder":
      return <WordBuilderView game={shown.game} />;
    default:
      return <BalloonsView game={shown.game} />;
  }
}
