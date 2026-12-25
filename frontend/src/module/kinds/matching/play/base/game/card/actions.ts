// Dragging a card of a Matching round: the start, the place under it, and the drop with its sound, points and tries.
//
// Owns: entry/module/matching/play/src/base/game/card/actions.rs.
// Consumers: ./card.tsx. Cases: ../game.test.tsx.
import { audioMixer, audioPathLib, audioPathNegative, audioPathPositive, type PlayOutcome } from "../../../../../../../lib/audio";
import { unwrapJi, unwrapSome } from "../../../../../../../lib/crash";
import { postToJigPlayer } from "../../../../../../../lib/iframe";
import { boundsFromRect, intersects } from "../../../../../../../lib/math/bounds";
import { areExchangeable } from "../../../../../../groups/cards/play/same-card";
import { MAX_POINTS_PER_ITEM } from "../../../../../../shell/play/scoring";
import { next } from "../actions";
import type { Current } from "../state";
import { createCardDrag, dragBounds, isDragOver, isLanded, setDragOver, type CardBottom, type CardDrag, type CardTop } from "./state";

/**
 * Legacy behavior: entry/module/matching/play/src/base/game/card/actions.rs:149-164 (PB-Q-matching-30,
 * PB-C10-matching-sounds-replace): the play phase is not checked, and every press plays the card's audio, or stops the sound
 * that plays.
 */
export function startDrag(state: CardBottom, element: Element, x: number, y: number): void {
  const { game, card } = state;
  state.phase.set("Remove");
  const current = game.current.get();
  if (current === undefined) return;
  current.drag.set(createCardDrag(state, element, x, y));
  game.audio.set(card.audio === null ? undefined : audioMixer.play(audioPathLib(card.audio), false));
}

/** The first place in the order of the row that the card touches, not the one it covers most (PB-Q-matching-28). */
export function evaluateDragOver(state: CardDrag): void {
  const current = state.game.current.get();
  const bounds = dragBounds(state);
  if (current === undefined || bounds === undefined) return;
  let found = false;
  for (const top of current.top) {
    const isOver: boolean = !found && top.elem !== undefined && intersects(bounds, boundsFromRect(top.elem.getBoundingClientRect()));
    setDragOver(top, isOver);
    found ||= isOver;
  }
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
export function onRelease({ game, pairId }: CardDrag): void {
  const current = game.current.get();
  if (current === undefined) return;
  const { base, audio } = game;
  const top = current.top.find(isDragOver);
  const bottom = unwrapJi(current.bottom.find((choice) => choice.pairId === pairId));
  const isMatch = top !== undefined && belongsUnder(current, top, pairId);

  if (isMatch) top.phase.set({ kind: "Landed" });
  else bottom.phase.set("Show");

  const report = unwrapSome(unwrapSome(base.playReport.rounds.at(-1)).get(pairId));
  const roundComplete = current.top.every(isLanded);
  const finalRound = game.roundsPlayed >= base.settings.n_rounds;
  let feedbackEnded: Promise<PlayOutcome> | undefined;

  if (isMatch) {
    const path = audioPathPositive(audioMixer.getRandomPositive());
    if (roundComplete && finalRound) {
      const { handle, ended } = audioMixer.playUntilEnded(path);
      feedbackEnded = ended;
      audio.set(handle);
    } else {
      audio.set(audioMixer.play(path, false));
    }
    // The result is not looked at.
    postToJigPlayer({ AddPoints: calculatePointCount(bottom.triedCount) });
  } else if (top !== undefined) {
    // Legacy behavior: actions.rs:73-86 (PB-T-M04-stale-drag-over): the place stays marked until the next move, so a press
    // and release without a move counts for it again.
    audio.set(audioMixer.play(audioPathNegative(audioMixer.getRandomNegative()), false));
    bottom.triedCount += 1;
    report.failed_tries += 1;
  }

  current.drag.set(undefined);

  if (feedbackEnded !== undefined) {
    const ended = feedbackEnded;
    game.transition.load(async (run) => {
      // Also when another sound took its place: the game ends then at once.
      await run(ended);
      if (game.current.get() === current) next(game);
    });
  } else if (roundComplete) {
    next(game);
  }
}

/** Two points, less one for every failed try, and never below none. */
export function calculatePointCount(triedCount: number): number {
  return Math.max(0, MAX_POINTS_PER_ITEM - triedCount);
}
