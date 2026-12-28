// Dragging a card of a Matching round: the start, the place under it, and the drop with its sound, points and tries.
//
// Owns: entry/module/matching/play/src/base/game/card/actions.rs.
// Consumers: ./card.tsx. Cases: ../game.test.tsx.
import { audioMixer, audioPathLib, audioPathNegative, audioPathPositive, type AudioPath, type PlayOutcome } from "../../../../../../../lib/audio";
import { unwrapJi, unwrapSome } from "../../../../../../../lib/crash";
import { postToJigPlayer } from "../../../../../../../lib/iframe";
import { boundsFromRect, overlap } from "../../../../../../../lib/math/bounds";
import { wait } from "../../../../../../../lib/wait";
import { ROUND_PAUSE } from "../../../../config";
import { areExchangeable } from "../../../../../../groups/cards/play/same-card";
import { MAX_POINTS_PER_ITEM } from "../../../../../../shell/play/scoring";
import { next } from "../actions";
import type { Current, Game } from "../state";
import { createCardDrag, dragBounds, isDragOver, isLanded, setDragOver, type CardBottom, type CardDrag, type CardTop } from "./state";

/** Takes a card, which plays its sound. */
export function startDrag(state: CardBottom, element: Element, x: number, y: number): void {
  const { game, card } = state;
  game.cardSound = undefined;
  state.phase.set("Remove");
  const current = game.current.get();
  if (current === undefined) return;
  current.drag.set(createCardDrag(state, element, x, y));
  if (card.audio !== null) game.cardSound = playUntilEnded(game, audioPathLib(card.audio));
}

function playUntilEnded({ audio }: Game, path: AudioPath): Promise<PlayOutcome> {
  const { handle, ended } = audioMixer.playUntilEnded(path);
  audio.set(handle);
  return ended;
}

/** Marks the empty place that the card covers most. Call it once the card is drawn where it is now. */
export function evaluateDragOver(state: CardDrag): void {
  const current = state.game.current.get();
  const bounds = dragBounds(state);
  if (current === undefined || bounds === undefined) return;
  const covered = current.top.map((top) => (top.elem === undefined ? 0 : overlap(bounds, boundsFromRect(top.elem.getBoundingClientRect()))));
  const most = Math.max(...covered);
  const under = most > 0 ? covered.indexOf(most) : -1;
  current.top.forEach((top, at) => setDragOver(top, at === under));
}

/**
 * Whether the dragged card is right under `top`. A card of another pair is, when the two pairs can exchange their cards;
 * its own place then takes the card that `top` had, so that the round can always be finished.
 */
function belongsUnder(current: Current, top: CardTop, pairId: number): boolean {
  if (top.otherPairId === pairId) return true;
  const own = current.top.find((place) => place.otherPairId === pairId);
  if (own === undefined || !areExchangeable([top.card, top.other], [own.card, own.other])) return false;
  [top.other, own.other] = [own.other, top.other];
  [top.otherPairId, own.otherPairId] = [own.otherPairId, top.otherPairId];
  return true;
}

/** The card is let go: on its place, on a wrong one, or beside them, which is no try. */
export function onRelease(state: CardDrag): void {
  const { game, pairId } = state;
  const current = game.current.get();
  if (current === undefined) return;
  evaluateDragOver(state);
  const top = current.top.find(isDragOver);
  const bottom = unwrapJi(current.bottom.find((choice) => choice.pairId === pairId));
  const isMatch = top !== undefined && belongsUnder(current, top, pairId);
  current.drag.set(undefined);
  if (isMatch) {
    top.phase.set({ kind: "Landed" });
    bottom.phase.set("Landed");
    // The result is not looked at.
    postToJigPlayer({ AddPoints: calculatePointCount(bottom.triedCount) });
  } else {
    bottom.phase.set("Show");
    if (top === undefined) return;
    setDragOver(top, false);
    bottom.triedCount += 1;
    unwrapSome(unwrapSome(game.base.playReport.rounds.at(-1)).get(pairId)).failed_tries += 1;
  }
  answer(game, current, isMatch);
}

/** The card's own sound to its end, then the one of a right or wrong answer; after the last card of a round the next round. */
function answer(game: Game, current: Current, isMatch: boolean): void {
  const { cardSound } = game;
  const isRoundComplete = current.top.every(isLanded);
  game.transition.load(async (run) => {
    // Another sound took its place: that one is heard instead.
    const isFree = cardSound === undefined || (await run(cardSound)) === "ended";
    if (isFree) {
      const path = isMatch ? audioPathPositive(audioMixer.getRandomPositive()) : audioPathNegative(audioMixer.getRandomNegative());
      await run(playUntilEnded(game, path));
    }
    if (!isRoundComplete) return;
    await run(wait(ROUND_PAUSE));
    next(game);
  });
}

/** Two points, less one for every failed try, and never below none. */
export function calculatePointCount(triedCount: number): number {
  return Math.max(0, MAX_POINTS_PER_ITEM - triedCount);
}
