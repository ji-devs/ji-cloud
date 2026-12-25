// What dragging an item does, and what follows a drop: right or wrong, the points and the end of the game.
//
// Owns: entry/module/drag-drop/play/src/base/game/playing/actions.rs. A drop counts for the trace that the item's box
// covers most (systems/collision; PB-Q-drag-drop-05), not for the one under the pointer.
// Consumers: playing.tsx. Cases: actions.test.ts.
import type { TargetTransform, Trace } from "../../../../../../../contract/index";
import { audioMixer, audioPathCdn, audioPathLib, audioPathPositive } from "../../../../../../../lib/audio";
import { unwrapJi } from "../../../../../../../lib/crash";
import { Drag } from "../../../../../../../lib/drag";
import { PANIC_MODE } from "../../../../../../../lib/env";
import { postToJigPlayer } from "../../../../../../../lib/iframe";
import { addTranslation2d, getTranslation2d, setTranslation2d } from "../../../../../../../lib/math/transform";
import { moduleAssistHasContent } from "../../../../../../../lib/module-body/body";
import { stickerTransform } from "../../../../../../../lib/module-body/design";
import { getPxNormalized, getResizeInfo } from "../../../../../../../lib/stage";
import { error as toastError } from "../../../../../../../ui/toasts/toasts";
import { setPlayPhase } from "../../../../../../shell/play/entry/state";
import { logInfo } from "../../../../../../shell/play/log";
import { MAX_POINTS_PER_ITEM } from "../../../../../../shell/play/scoring";
import { debugRenderHitTrace, getHitIndex } from "../../../../../../systems/collision/stickers-traces/pixels";
import { DRAG_MOVE_THRESHOLD_PX } from "../../../../config";
import type { Base } from "../../state";
import { getHitSource, interactiveItems, type InteractiveItem, type PlayState } from "./state";

/** The sounds of a drop: the item stays (Correct) or slides back (Wrong). */
const AUDIO_EFFECT = { Correct: "module/drag-drop/correct.mp3", Wrong: "module/drag-drop/wrong.mp3" } as const;

/** DEBUGGING_EVALUATION_RESULT (play/src/debug.rs:27-35): true in the build that stands for the unoptimized one. */
const SHOW_HIT_TRACE = PANIC_MODE === "overlay";

const STR_SAVE_ERROR = "Error saving progress";

function tracesOf(base: Base): Trace[] {
  return base.targetAreas.map((area) => area.trace);
}

/**
 * Legacy behavior: playing/actions.rs:21-44 (PB-Q-drag-drop-03): looks up the trace under each item's older target. Nothing
 * reads the answer; the lookup stays because it can crash, and the items show only after it.
 */
export function setTargets(state: PlayState): void {
  const traces = tracesOf(state.game.base);
  for (const item of interactiveItems(state)) getHitIndex(unwrapJi(getHitSource(item, "Target")), traces);
}

/** Whether every item that belongs somewhere is placed; an item without a target does not count. */
export function evaluateAllCompleted(state: PlayState): boolean {
  const { itemTargets } = state.game.base;
  return state.items.every((item, at) => item.kind === "Static" || !itemTargets.some((target) => target.sticker_idx === at) || item.item.completed.get());
}

/** The trace the item was dropped on, when the item belongs there. */
function findTarget(state: PlayState, itemIndex: number, item: InteractiveItem): TargetTransform | undefined {
  const { base } = state.game;
  const source = getHitSource(item, "Current");
  if (source === undefined) return undefined;
  const traces = tracesOf(base);
  const hit = getHitIndex(source, traces);
  if (hit === undefined) return undefined;
  // Legacy behavior: playing/actions.rs:101-105 (PB-Q-drag-drop-24): a local build leaves the area that was hit in red on
  // the page, whether the item belongs there or not.
  if (SHOW_HIT_TRACE) debugRenderHitTrace(hit, traces);
  return base.itemTargets.find((target) => target.sticker_idx === itemIndex && target.trace_idx === hit);
}

/** PlayState::evaluate: runs in the next microtask, as a spawned future. */
export function evaluate(state: PlayState, itemIndex: number, item: InteractiveItem): void {
  queueMicrotask(() => evaluateNow(state, itemIndex, item));
}

function evaluateNow(state: PlayState, itemIndex: number, item: InteractiveItem): void {
  const { base } = state.game;
  const target = findTarget(state, itemIndex, item);
  if (target === undefined) {
    // Legacy behavior: playing/actions.rs:110-114 (PB-Q-drag-drop-08): the item jumps back at once.
    moveBackToOrigin(item);
    audioMixer.playOneshot(audioPathCdn(AUDIO_EFFECT.Wrong));
    unwrapJi(base.playReport.items.get(itemIndex)).failed_tries += 1;
    return;
  }

  // Where only one item belongs, it goes to the teacher's position; where several do, it stays where it was dropped.
  if (base.itemTargets.filter(({ trace_idx }) => trace_idx === target.trace_idx).length === 1) {
    item.currTransform.update((t) => setTranslation2d(t, ...getTranslation2d(target.transform)));
  }
  item.completed.setNeq(true);

  // Legacy behavior: playing/actions.rs:146-158 (PB-Q-drag-drop-11): no points are sent too.
  postToJigPlayer({ AddPoints: calculatePointCount(unwrapJi(base.playReport.items.get(itemIndex)).failed_tries) });

  if (!evaluateAllCompleted(state)) {
    audioMixer.playOneshot(audioPathCdn(AUDIO_EFFECT.Correct));
    return;
  }
  // Legacy behavior: playing/actions.rs:160-166 (PB-Q-drag-drop-10): the last item has only the feedback sound of the JIG.
  audioMixer.playOneshotOnEnded(audioPathPositive(audioMixer.getRandomPositive()), () => endGame(base));
}

/** After the sound, so that it does not play over the audio of the feedback. */
function endGame(base: Base): void {
  if (!postToJigPlayer({ AddCodeSessionInfo: { DragDrop: base.playReport } }).ok) {
    toastError(STR_SAVE_ERROR);
    logInfo(STR_SAVE_ERROR);
  }
  if (moduleAssistHasContent(base.endFeedback)) base.feedback.set(base.endFeedback);
  else setPlayPhase(base.playPhase, { Ending: "Next" });
}

/** Two points, less one for every failed try, and never below none. */
export function calculatePointCount(triedCount: number): number {
  return Math.max(0, MAX_POINTS_PER_ITEM - triedCount);
}

/** Legacy behavior: playing/actions.rs:223-246 (PB-Q-drag-drop-25): the item's audio plays for a press without a drag too. */
export function startDrag(item: InteractiveItem, x: number, y: number): void {
  if (item.completed.get()) return;
  if (item.audio !== null) item.audioSlot.set(audioMixer.play(audioPathLib(item.audio), false));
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
  return item.dragMoved;
}

function moveBackToOrigin(item: InteractiveItem): void {
  item.currTransform.set(stickerTransform(item.sticker));
}
