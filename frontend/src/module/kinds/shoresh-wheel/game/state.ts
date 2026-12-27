// The game of an activity: the state of the mode that was chosen.
//
// Consumers: ./game.tsx, ../play, ../edit. Cases: ../play/index.test.ts.
import { createBuildTheShoresh, type BuildTheShoresh } from "../build-the-shoresh/state";
import type { GameContent } from "../common/choices";
import type { GameEnv } from "../common/env";
import { createExplore, type Explore } from "../explore/state";
import { createMakeTheVerb, type MakeTheVerb } from "../make-the-verb/state";
import type { VerbWheel } from "../wheel/state";

export type Game =
  | { readonly mode: "ExploreVerbs"; readonly game: Explore }
  | { readonly mode: "BuildTheShoresh"; readonly game: BuildTheShoresh }
  | { readonly mode: "MakeTheVerb"; readonly game: MakeTheVerb };

export function createGame(content: GameContent, env: GameEnv): Game {
  const { mode } = content;
  switch (mode) {
    case "ExploreVerbs":
      return { mode, game: createExplore(content, env) };
    case "BuildTheShoresh":
      return { mode, game: createBuildTheShoresh(content, env) };
    case "MakeTheVerb":
      return { mode, game: createMakeTheVerb(content, env) };
  }
}

export const verbWheelOf = (shown: Game): VerbWheel => (shown.mode === "ExploreVerbs" ? shown.game.wheel : shown.game.check.wheel);
