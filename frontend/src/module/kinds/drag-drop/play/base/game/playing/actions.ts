// What dragging an item does, and what follows a drop: right or wrong, the points and the end of the game.
//
// Owns: entry/module/drag-drop/play/src/base/game/playing/actions.rs. A drop counts for the trace that the item's box
// covers most (systems/collision; PB-Q-drag-drop-05), not for the one under the pointer.
// Consumers: playing.tsx. Cases: actions.test.ts.
import type { TargetTransform, Trace, Transform } from "../../../../../../../contract/index";
import { audioMixer, audioPathCdn, audioPathLib, audioPathPositive } from "../../../../../../../lib/audio";
import { handleCrash } from "../../../../../../../lib/crash";
import { Drag } from "../../../../../../../lib/drag";
import { postToJigPlayer } from "../../../../../../../lib/iframe";
import { addTranslation2d, getTranslation2d, setTranslation2d } from "../../../../../../../lib/math/transform";
import { moduleAssistHasContent } from "../../../../../../../lib/module-body/body";
import { stickerTransform } from "../../../../../../../lib/module-body/design";
import { getPxNormalized, getResizeInfo } from "../../../../../../../lib/stage";
import { wait } from "../../../../../../../lib/wait";
import { error as toastError } from "../../../../../../../ui/toasts/toasts";
import { setPlayPhase } from "../../../../../../shell/play/entry/state";
import { logInfo } from "../../../../../../shell/play/log";
import { MAX_POINTS_PER_ITEM } from "../../../../../../shell/play/scoring";
import { getHitIndex } from "../../../../../../systems/collision/stickers-traces/pixels";
import { DRAG_MOVE_THRESHOLD_PX, END_DELAY, GLIDE_TIME } from "../../../../config";
import type { Base } from "../../state";
import type { Game } from "../state";
import { getHitSource, type InteractiveItem, type PlayState } from "./state";

/** The sounds of a drop: the item stays (Correct) or goes back (Wrong). */
const AUDIO_EFFECT = { Correct: "module/drag-drop/correct.mp3", Wrong: "module/drag-drop/wrong.mp3" } as const;

const STR_SAVE_ERROR = "Error saving progress";

function tracesOf(base: Base): Trace[] {
  return base.targetAreas.map((area) => area.trace);
}

/**
 * Once the items are measured. An older body says only where the teacher put each item: it belongs to the area it lies on
 * there. The report leaves out the items that belong nowhere.
 */
export function setTargets(state: PlayState): void {
  const { base } = state.game;
  if (base.itemTargets.length === 0) {
    const traces = tracesOf(base);
    state.items.forEach((item, sticker_idx) => {
      const transform = item.kind === "Interactive" ? item.item.targetTransform : null;
      if (item.kind === "Static" || transform === null) return;
      const source = getHitSource(item.item, transform);
      const trace_idx = source === undefined ? undefined : getHitIndex(source, traces);
      if (trace_idx !== undefined) base.itemTargets.push({ sticker_idx, trace_idx, transform });
    });
  }
  for (const at of base.playReport.items.keys()) if (!hasTarget(base, at)) base.playReport.items.delete(at);
}

function hasTarget({ itemTargets }: Base, itemIndex: number): boolean {
  return itemTargets.some(({ sticker_idx }) => sticker_idx === itemIndex);
}

/** Whether every item that belongs somewhere is placed; one without a target, or without its picture, does not count. */
export function evaluateAllCompleted(state: PlayState): boolean {
  return state.items.every(
    (item, at) => item.kind === "Static" || item.item.loadFailed.get() || !hasTarget(state.game.base, at) || item.item.completed.get(),
  );
}

/** The trace the item was dropped on, when the item belongs there. */
function findTarget(state: PlayState, itemIndex: number, item: InteractiveItem): TargetTransform | undefined {
  const { base } = state.game;
  const source = getHitSource(item, item.currTransform.get());
  const hit = source === undefined ? undefined : getHitIndex(source, tracesOf(base));
  return base.itemTargets.find((target) => target.sticker_idx === itemIndex && target.trace_idx === hit);
}

/** Whether the middle of the item is on the area, and not only its edge. */
function isWellOn({ base }: Game, item: InteractiveItem, traceIdx: number): boolean {
  const source = getHitSource(item, item.currTransform.get());
  if (source === undefined) return false;
  const [width, height] = source.size;
  return getHitIndex({ ...source, size: [width / 4, height / 4] }, tracesOf(base)) === traceIdx;
}

/** PlayState::evaluate: runs in the next microtask, as a spawned future. */
export function evaluate(state: PlayState, itemIndex: number, item: InteractiveItem): void {
  queueMicrotask(() => evaluateNow(state, itemIndex, item));
}

function evaluateNow(state: PlayState, itemIndex: number, item: InteractiveItem): void {
  const { game } = state;
  const { base } = game;
  const tries = base.playReport.items.get(itemIndex);
  const target = findTarget(state, itemIndex, item);
  if (target === undefined) {
    glideTo(item, stickerTransform(item.sticker));
    game.interactiveAudio.set(undefined);
    audioMixer.playOneshot(audioPathCdn(AUDIO_EFFECT.Wrong));
    if (tries !== undefined) tries.failed_tries += 1;
    return;
  }

  // Where several items belong, one stays where it was dropped, unless every item has its own place there.
  const isShared = base.itemTargets.filter(({ trace_idx }) => trace_idx === target.trace_idx).length > 1;
  if (!isShared || base.buildsText || !isWellOn(game, item, target.trace_idx)) {
    glideTo(item, setTranslation2d(item.currTransform.get(), ...getTranslation2d(target.transform)));
  }
  item.completed.setNeq(true);

  const points = calculatePointCount(tries?.failed_tries ?? 0);
  if (points > 0) postToJigPlayer({ AddPoints: points });

  if (evaluateAllCompleted(state)) {
    sendReport(base);
    void endGame(game).then(undefined, handleCrash);
  } else {
    void playCorrect(game).then(undefined, handleCrash);
  }
}

/** After the item's own audio; not at all when another item was pressed meanwhile. */
async function playCorrect(game: Game): Promise<void> {
  if ((await game.itemAudioEnded) === "ended") audioMixer.playOneshot(audioPathCdn(AUDIO_EFFECT.Correct));
}

function sendReport({ playReport }: Base): void {
  if (postToJigPlayer({ AddCodeSessionInfo: { DragDrop: playReport } }).ok) return;
  toastError(STR_SAVE_ERROR);
  logInfo(STR_SAVE_ERROR);
}

/** Every sound is heard to its end: the item's audio, the drop, the one of the JIG and then the feedback. */
async function endGame(game: Game): Promise<void> {
  const { base } = game;
  await game.itemAudioEnded;
  for (const path of [audioPathCdn(AUDIO_EFFECT.Correct), audioPathPositive(audioMixer.getRandomPositive())]) {
    const { handle, ended } = audioMixer.playUntilEnded(path);
    game.interactiveAudio.set(handle);
    // Dropped: the page is gone, as when the time of the JIG is up.
    if ((await ended) === "dropped") return;
  }
  if (moduleAssistHasContent(base.endFeedback)) {
    base.feedback.set(base.endFeedback);
    return;
  }
  await wait(END_DELAY);
  setPlayPhase(base.playPhase, { Ending: "Next" });
}

/** Two points, less one for every failed try, and never below none. */
export function calculatePointCount(triedCount: number): number {
  return Math.max(0, MAX_POINTS_PER_ITEM - triedCount);
}

/** The item's audio plays for a press without a drag too, so that it can be heard again. */
export function startDrag(game: Game, item: InteractiveItem, x: number, y: number): void {
  if (item.completed.get()) return;
  item.stopGlide?.();
  if (item.audio === null) {
    game.itemAudioEnded = Promise.resolve("ended");
    game.interactiveAudio.set(undefined);
  } else {
    const { handle, ended } = audioMixer.playUntilEnded(audioPathLib(item.audio));
    game.itemAudioEnded = ended;
    game.interactiveAudio.set(handle);
  }
  item.dragMoved = false;
  item.dragMovementPx = [0, 0];
  item.drag = new Drag(x, y, 0, 0, true, null);
}

/** The item follows once the pointer is DRAG_MOVE_THRESHOLD_PX away, and then makes up for the whole way. */
export function tryMoveDrag(item: InteractiveItem, x: number, y: number): void {
  const move = item.drag?.update(x, y);
  if (move === undefined) return;
  const { diff } = move;
  const accumulated = [item.dragMovementPx[0] + diff.x, item.dragMovementPx[1] + diff.y] as const;
  item.dragMovementPx = accumulated;

  let movement: readonly [number, number];
  if (item.dragMoved) {
    movement = [diff.x, diff.y];
  } else if (accumulated[0] ** 2 + accumulated[1] ** 2 >= DRAG_MOVE_THRESHOLD_PX ** 2) {
    item.dragMoved = true;
    item.dragging.setNeq(true);
    movement = accumulated;
  } else {
    return;
  }
  const [diffX, diffY] = getPxNormalized(getResizeInfo(), ...movement);
  item.currTransform.update((t) => addTranslation2d(t, -diffX, -diffY));
}

/** Whether the item was dragged, and not only pressed. */
export function tryEndDrag(item: InteractiveItem): boolean {
  if (item.drag === undefined) return false;
  item.drag = undefined;
  item.dragging.setNeq(false);
  return item.dragMoved;
}

/** Moves the item there, at once for somebody who wants no motion. */
function glideTo(item: InteractiveItem, to: Transform): void {
  item.stopGlide?.();
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    item.currTransform.set(to);
    return;
  }
  const [[fromX, fromY], [toX, toY]] = [getTranslation2d(item.currTransform.get()), getTranslation2d(to)];
  const start = performance.now();
  let frame = 0;
  const step = (): void => {
    const part = Math.min(1, (performance.now() - start) / GLIDE_TIME);
    if (part === 1) {
      item.currTransform.set(to);
      return;
    }
    const eased = 1 - (1 - part) ** 3;
    item.currTransform.update((t) => setTranslation2d(t, fromX + (toX - fromX) * eased, fromY + (toY - fromY) * eased));
    frame = requestAnimationFrame(step);
  };
  item.stopGlide = () => cancelAnimationFrame(frame);
  step();
}
