// The game of an activity: the state of the mode that was chosen.
//
// Consumers: ./game.tsx, ../play, ../edit. Cases: ../play/index.test.ts.
import type { BalloonMode } from "../balloons/deal";
import { createBalloons, type Balloons } from "../balloons/state";
import { createBuildTheSound, hearTarget, type BuildTheSound } from "../build-the-sound/state";
import type { GameContent } from "../common/content";
import type { GameEnv } from "../../../groups/wheel/alef-bet/wheel-state";
import { createExplore, type Explore } from "../explore/state";
import { createSayItFast, type SayItFast } from "../say-it-fast/state";
import { createWordBuilder, hearSound, type WordBuilder } from "../word-builder/state";

export type Game =
  | { readonly mode: "Explore"; readonly game: Explore }
  | { readonly mode: "BuildTheSound"; readonly game: BuildTheSound }
  | { readonly mode: "SayItFast"; readonly game: SayItFast }
  | { readonly mode: "WordBuilder"; readonly game: WordBuilder }
  | { readonly mode: BalloonMode; readonly game: Balloons };

export function createGame(content: GameContent, env: GameEnv): Game {
  const { mode } = content;
  switch (mode) {
    case "BuildTheSound":
      return { mode, game: createBuildTheSound(content, env) };
    case "SayItFast":
      return { mode, game: createSayItFast(content, env) };
    case "WordBuilder":
      return { mode, game: createWordBuilder(content, env) };
    case "LetterBalloons":
    case "WordBalloons":
    case "PictureBalloons":
      return { mode, game: createBalloons(mode, content, env) };
    case "Explore":
      return { mode, game: createExplore(content, env) };
  }
}

/** The play starts: a game that asks for a sound says it. */
export function begin(shown: Game): void {
  if (shown.mode === "BuildTheSound" && shown.game.playSounds) hearTarget(shown.game);
  if (shown.mode === "WordBuilder" && shown.game.playSounds) hearSound(shown.game);
}
