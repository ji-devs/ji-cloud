// What a click on a card does, and what follows when two cards are turned over.
//
// Owns: entry/module/memory/play/src/base/stage/game/actions.rs. Every sound goes through the game's one slot, so a
// new one stops the one before and with it whatever was to follow that.
// Consumers: game.tsx. Cases: actions.test.ts.
import { audioMixer, audioPathCdn, audioPathLib, audioPathNegative, audioPathPositive, type AudioPath, type PlayOutcome } from "../../../../../../../lib/audio";
import { wait } from "../../../../../../../lib/wait";
import { isBehindInstructions } from "../../../../../../shell/play/entry/state";
import { FLIPPED_AUDIO_EFFECT } from "../../../../../../groups/cards/play/card/card-dom";
import { exchangePartners, partnerOf, type Base } from "../../state";

/** How long two cards that do not match stay turned over (actions.rs:127). */
export const MISMATCH_DELAY_MS = 2000;

/** Turns a card over. The two ids when this makes a pair to evaluate, the clicked one first. */
export function cardClick(state: Base, id: number): readonly [number, number] | undefined {
  if (isBehindInstructions(state)) return undefined;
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
  state.flipState.set([id, first]);
  return [id, first];
}

function playUntilEnded(state: Base, path: AudioPath): Promise<PlayOutcome> {
  const { handle, ended } = audioMixer.playUntilEnded(path);
  state.audio.set(handle);
  return ended;
}

/** The turn of the second card, its audio, then a random feedback sound, until another card is turned over. */
async function playEffect(state: Base, id: number, isPair: boolean): Promise<void> {
  const audio = state.cards.find((card) => card.id === id)?.card.audio ?? null;
  if ((await playUntilEnded(state, audioPathCdn(FLIPPED_AUDIO_EFFECT))) === "dropped") return;
  if (audio !== null && (await playUntilEnded(state, audioPathLib(audio))) === "dropped") return;
  const path = isPair ? audioPathPositive(audioMixer.getRandomPositive()) : audioPathNegative(audioMixer.getRandomNegative());
  await playUntilEnded(state, path);
}

/** Starts in the next microtask, as a spawned future. */
export async function evaluate(state: Base, id1: number, id2: number): Promise<void> {
  await Promise.resolve();
  if (partnerOf(state, id1) === id2 || exchangePartners(state, id1, id2)) {
    const foundIndex = state.foundPairs.get().length;
    const foundPairs = state.foundPairs.update((found) => [...found, [id1, id2]]);
    for (const id of [id1, id2]) state.cards.find((card) => card.id === id)?.foundIndex.set(foundIndex);

    const sounds = playEffect(state, id1, true);
    // The last pair: the game ends only once its sounds are over.
    if (foundPairs.length * 2 === state.cards.length) await sounds;
  } else {
    void playEffect(state, id1, false);
    await wait(MISMATCH_DELAY_MS);
  }
  state.flipState.set([]);
}
