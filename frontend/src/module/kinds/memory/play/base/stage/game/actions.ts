// What a click on a card does, and what follows when two cards are turned over.
//
// Owns: entry/module/memory/play/src/base/stage/game/actions.rs. Every sound goes through the game's one slot, so a
// new one stops the one before and with it whatever was to follow that.
// Consumers: game.tsx. Cases: actions.test.ts.
import { audioMixer, audioPathCdn, audioPathLib, audioPathNegative, audioPathPositive, type AudioPath, type PlayOutcome } from "../../../../../../../lib/audio";
import { FLIPPED_AUDIO_EFFECT } from "../../../../../../groups/cards/play/card/card-dom";
import { exchangePartners, partnerOf, type Base } from "../../state";

/** How long two cards that do not match stay turned over (actions.rs:127). */
export const MISMATCH_DELAY_MS = 2000;

/** Turns a card over. The two ids when this makes a pair to evaluate, the clicked one first. */
export function cardClick(state: Base, id: number): readonly [number, number] | undefined {
  // Legacy behavior: entry/module/memory/play/src/base/stage/game/dom.rs:46-50 (PB-Q-memory-27): the play phase is not
  // checked, so cards turn over behind the instructions too.
  const [first, second] = state.flipState.get();
  if (first === undefined) {
    state.flipState.set([id]);
    const card = state.cards.find((other) => other.id === id);
    state.audio.set(
      audioMixer.playOnEnded(audioPathCdn(FLIPPED_AUDIO_EFFECT), false, () => {
        if (card?.card.audio) state.audio.set(audioMixer.play(audioPathLib(card.card.audio), false));
      }),
    );
    return undefined;
  }
  if (second !== undefined || first === id) return undefined;
  // Legacy behavior: entry/module/memory/play/src/base/stage/game/actions.rs:45-52 (PB-Q-memory-25): the second card
  // turns over without the flip sound.
  state.flipState.set([id, first]);
  return [id, first];
}

/** The last clicked card's audio, then a random feedback sound. */
function playEffect(state: Base, id: number, positive: boolean): void {
  const card = state.cards.find((other) => other.id === id);
  if (card === undefined) return;
  const playFeedback = (): void => {
    const path = positive ? audioPathPositive(audioMixer.getRandomPositive()) : audioPathNegative(audioMixer.getRandomNegative());
    state.audio.set(audioMixer.play(path, false));
  };
  if (card.card.audio === null) playFeedback();
  else state.audio.set(audioMixer.playOnEnded(audioPathLib(card.card.audio), false, playFeedback));
}

function playUntilEnded(state: Base, path: AudioPath): Promise<PlayOutcome> {
  const { handle, ended } = audioMixer.playUntilEnded(path);
  state.audio.set(handle);
  return ended;
}

/** Starts in the next microtask, as a spawned future. */
export async function evaluate(state: Base, id1: number, id2: number): Promise<void> {
  await Promise.resolve();
  if (partnerOf(state, id1) === id2 || exchangePartners(state, id1, id2)) {
    const foundIndex = state.foundPairs.get().length;
    const foundPairs = state.foundPairs.update((found) => [...found, [id1, id2]]);
    for (const id of [id1, id2]) state.cards.find((card) => card.id === id)?.foundIndex.set(foundIndex);

    if (foundPairs.length * 2 === state.cards.length) {
      // The last pair: the game ends only once its sounds are over.
      // Legacy behavior: entry/module/memory/play/src/base/stage/game/actions.rs:108-120 (PB-Q-memory-26): when one of
      // them is stopped, the cards stay turned over and the game never ends.
      const audio = state.cards.find((card) => card.id === id1)?.card.audio ?? null;
      if (audio !== null && (await playUntilEnded(state, audioPathLib(audio))) === "dropped") return;
      if ((await playUntilEnded(state, audioPathPositive(audioMixer.getRandomPositive()))) === "dropped") return;
    } else {
      playEffect(state, id1, true);
    }
  } else {
    playEffect(state, id1, false);
    await new Promise((resolve) => setTimeout(resolve, MISMATCH_DELAY_MS));
  }
  state.flipState.set([]);
}
