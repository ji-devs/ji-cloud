// The course of a Matching game: the deck, the next round and the end.
//
// Owns: entry/module/matching/play/src/base/game/actions.rs, and Game::new of its state.rs.
// Consumers: ../state.ts, ./card/actions.ts. Cases: ../state.test.ts, ./game.test.tsx.
import { postToJigPlayer } from "../../../../../../lib/iframe";
import { moduleAssistHasContent } from "../../../../../../lib/module-body/body";
import { error as toastError } from "../../../../../../ui/toasts/toasts";
import { setPlayPhase } from "../../../../../shell/play/entry/state";
import { logInfo } from "../../../../../shell/play/log";
import type { Base } from "../state";
import { createCurrent, createGameState, type Game } from "./state";

const STR_SAVE_ERROR = "Error saving progress";

/** Game::new. */
export function createGame(base: Base): Game {
  const game = createGameState(base);
  resetDeck(game);
  next(game);
  return game;
}

/**
 * Game::next: the next round, or the end.
 * Differs from card-quiz: entry/module/matching/play/src/base/game/actions.rs:20-46: a sound that still plays goes on into
 * the next round (PB-Q-matching-26); only the end stops it.
 */
export function next(game: Game): void {
  const { base, roundsPlayed } = game;
  const { n_rounds } = base.settings;
  if (roundsPlayed >= n_rounds) {
    end(game);
    return;
  }
  if (game.remaining.length === 0) {
    logInfo("deck finished, re-shuffling!");
    resetDeck(game);
  }
  game.current.set(createCurrent(game));
  game.roundsPlayed = roundsPlayed + 1;
  logInfo(`playing round ${roundsPlayed + 1} of ${n_rounds}`);
}

function end({ base, audio }: Game): void {
  audio.set(undefined);
  if (!postToJigPlayer({ AddCodeSessionInfo: { Matching: base.playReport } }).ok) {
    toastError(STR_SAVE_ERROR);
    logInfo(STR_SAVE_ERROR);
  }
  if (moduleAssistHasContent(base.endFeedback)) {
    base.feedback.set(base.endFeedback);
    return;
  }
  base.phase.set({ kind: "Ending" });
  setPlayPhase(base.playPhase, { Ending: "Next" });
}

function resetDeck(game: Game): void {
  game.remaining = game.base.random.shuffle(game.base.rawPairs.map(([left, right], id) => ({ left, right, id })));
  game.used = [];
  game.current.set(undefined);
}
