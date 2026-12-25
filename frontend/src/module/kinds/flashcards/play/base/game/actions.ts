// The course of a Flashcards game: turning a card over, the next pair and the end.
//
// Owns: entry/module/flashcards/play/src/base/game/actions.rs; the deck's functions are in state.ts.
// Consumers: game.tsx. Cases: actions.test.ts.
import { wait } from "../../../../../../lib/wait";
import type { Audio } from "../../../../../../contract/index";
import type { Run } from "../../../../../../lib/async-loader";
import { audioMixer, audioPathCdn, audioPathLib, type AudioPath, type PlayOutcome } from "../../../../../../lib/audio";
import { unwrapJi } from "../../../../../../lib/crash";
import { moduleAssistHasContent } from "../../../../../../lib/module-body/body";
import { FLIPPED_AUDIO_EFFECT } from "../../../../../groups/cards/play/card/card-dom";
import { isBehindInstructions, setPlayPhase } from "../../../../../shell/play/entry/state";
import { logInfo } from "../../../../../shell/play/log";
import { FLIP_TIME, SHOW_TIME, TIME_AFTER_SOUND } from "../../../config";
import { getCurrent, getFreshDeck, type Game } from "./state";

/** The next pair, or the end after the last one. A pair counts as played also when it was not turned over. */
export function next(game: Game): void {
  const { base, gate, current } = game;
  const total = base.rawPairs.length;
  // 0, which older activities can have, is no choice of a number.
  const maxRounds = Math.min(base.settings.view_pairs || total, total);
  if (game.roundsPlayed >= maxRounds) return;
  game.animation.cancel();
  game.audio.set(undefined);
  game.roundsPlayed += 1;

  logInfo(`${game.roundsPlayed} >= ${maxRounds}`);

  if (game.roundsPlayed < maxRounds) {
    gate.setNeq("Waiting");
    const following = getCurrent(base, game.deck);
    if (following === undefined) resetDeck(game);
    else current.set(following);
    return;
  }
  if (moduleAssistHasContent(base.endFeedback)) {
    base.feedback.set(base.endFeedback);
    return;
  }
  base.phase.set({ kind: "Ending" });
  setPlayPhase(base.playPhase, { Ending: "Next" });
}

/** Never reached (PB-Q-flashcards-30): the end comes before the deck is empty. */
function resetDeck(game: Game): void {
  const deck = getFreshDeck(game.base, game.random);
  const current = unwrapJi(getCurrent(game.base, deck));
  game.deck = deck;
  game.current.set(current);
}

/** Turns the card over, plays its sounds, turns it back a while after them and goes on to the next pair. */
export function flip(game: Game): void {
  const { gate } = game;
  if (gate.get() !== "Waiting" || isBehindInstructions(game.base)) return;
  gate.set("Flipping");
  const { audio } = game.current.get().other;
  game.animation.load(async (run) => {
    const shown = wait(SHOW_TIME);
    await narrate(game, audio, run);
    await run(Promise.all([shown, wait(TIME_AFTER_SOUND)]));
    gate.set("FinishingFlip");
    await run(wait(FLIP_TIME));
    gate.set("Waiting");
    next(game);
  });
}

/** The sound of the turn, then the other card's audio. A sound that is stopped by another one is over too. */
async function narrate(game: Game, audio: Audio | null, run: Run): Promise<void> {
  await run(playUntilEnded(game, audioPathCdn(FLIPPED_AUDIO_EFFECT)));
  if (audio !== null) await run(playUntilEnded(game, audioPathLib(audio)));
}

function playUntilEnded(game: Game, path: AudioPath): Promise<PlayOutcome> {
  const { handle, ended } = audioMixer.playUntilEnded(path);
  game.audio.set(handle);
  return ended;
}
