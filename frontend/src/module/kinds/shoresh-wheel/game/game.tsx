// The screen of the activity's game, in the player and on the editor's canvas.
//
// Consumers: ../play/base/base.tsx, ../edit/base/main/main.tsx. Cases: the tests of the games.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { BuildTheShoreshView } from "../build-the-shoresh/build-the-shoresh";
import { ExploreView } from "../explore/explore";
import { MakeTheVerbView } from "../make-the-verb/make-the-verb";
import type { Game } from "./state";

export function GameView(props: { readonly game: Game }): JSX.Element {
  const shown = untrack(() => props.game);
  switch (shown.mode) {
    case "ExploreVerbs":
      return <ExploreView explore={shown.game} />;
    case "BuildTheShoresh":
      return <BuildTheShoreshView game={shown.game} />;
    case "MakeTheVerb":
      return <MakeTheVerbView game={shown.game} />;
  }
}
