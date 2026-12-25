// The course of a Flashcards game: turning a card over, the next pair and the end.
//
// Owns: entry/module/flashcards/play/src/base/game/actions.rs; the deck's functions are in state.ts.
// Consumers: game.tsx. Cases: actions.test.ts.
import type { Audio } from "../../../../../../contract/index";
import type { Run } from "../../../../../../lib/async-loader";
import { audioMixer, audioPathCdn, audioPathLib, type AudioPath, type PlayOutcome } from "../../../../../../lib/audio";
import { unwrapJi } from "../../../../../../lib/crash";
import { moduleAssistHasContent } from "../../../../../../lib/module-body/body";
import { FLIPPED_AUDIO_EFFECT } from "../../../../../groups/cards/play/card/card-dom";
import { setPlayPhase } from "../../../../../shell/play/entry/state";
import { logInfo } from "../../../../../shell/play/log";
import { FLIP_TIME, SHOW_TIME } from "../../../config";
import { getCurrent, getFreshDeck, type Game } from "./state";

/**
 * The next pair, or the end after the last one.
 * Legacy behavior: entry/module/flashcards/play/src/base/game/actions.rs:42-65 (PB-Q-flashcards-29, PB-Q-flashcards-35,
 * PB-C10-flashcards-feedback-repost): a pair counts as played also when it was not turned over, a number of 0 shows one
 * pair, and after the end every click sends the feedback again.
 */
export function next(game: Game): void {
  const { base, gate, current } = game;
  game.animation.cancel();
  game.audio.set(undefined);
  game.roundsPlayed += 1;

  const total = base.rawPairs.length;
  const { view_pairs } = base.settings;
  const maxRounds = Math.min(view_pairs ?? total, total);
  logInfo(view_pairs === null ? "None" : `Some(${view_pairs})`);
  logInfo(String(total));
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

/**
 * Turns the card over, plays its sounds, turns it back and goes on to the next pair.
 * Legacy behavior: entry/module/flashcards/play/src/base/game/actions.rs:70-124 (PB-Q-flashcards-28, PB-Q-flashcards-31): a
 * turned card does not stay, and when its sound is stopped by another one it stays turned, and only the next button goes on.
 */
export function flip(game: Game): void {
  const { gate } = game;
  if (gate.get() !== "Waiting") return;
  gate.set("Flipping");
  const { audio } = game.current.get().other;
  game.animation.load(async (run) => {
    const shown = wait(SHOW_TIME);
    const [finished] = await run(Promise.all([narrate(game, audio, run), shown]));
    if (!finished) return;
    gate.set("FinishingFlip");
    await run(wait(FLIP_TIME));
    gate.set("Waiting");
    next(game);
  });
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** The sound of the turn, then the other card's audio. False when one of them was stopped. */
async function narrate(game: Game, audio: Audio | null, run: Run): Promise<boolean> {
  if ((await run(playUntilEnded(game, audioPathCdn(FLIPPED_AUDIO_EFFECT)))) === "dropped") return false;
  return audio === null || (await run(playUntilEnded(game, audioPathLib(audio)))) !== "dropped";
}

function playUntilEnded(game: Game, path: AudioPath): Promise<PlayOutcome> {
  const { handle, ended } = audioMixer.playUntilEnded(path);
  game.audio.set(handle);
  return ended;
}
