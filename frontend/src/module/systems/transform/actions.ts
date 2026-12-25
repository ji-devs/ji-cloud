// Moving, turning and resizing with the pointer, and moving with the arrow keys.
//
// Owns: components/src/transform/actions.rs and the key handling of transform/dom.rs. Pointer coordinates are viewport
// px and are cut to integers. A press starts an action; it takes effect once the pointer passed lib/drag's threshold.
// Consumers: transform.tsx, the sticker menus (closeMenu), Drag & Drop (moves an item without a transform box).
// Cases: actions.test.ts.
import { unwrapJi } from "../../../lib/crash";
import { Drag } from "../../../lib/drag";
import { isMoveKey, MOVE_MULTIPLIER, translationFromKey, type KeyEvent } from "../../../lib/keyboard";
import { addTranslation2d, getScale2d, getTranslation2d, rotateZ, setScale2d, setScaleX, setScaleY, setTranslation2d } from "../../../lib/math/transform";
import { angle, crossValue, len, project, rotateByQuat } from "../../../lib/math/vec2";
import { getPosDenormalized, getPosNormalized, getPosPx, getResizeInfo, type Pair } from "../../../lib/stage";
import { getCenter, type Action, type ScaleFrom, type TransformState } from "./state";

/** No handle makes a thing smaller than this part of its size at the start of the drag. */
const MIN_SCALE_PERC = 0.01;

/** The vector from the middle of the thing to a viewport point, in stage px. */
function centerToPoint(state: TransformState, x: number, y: number): Pair {
  const info = getResizeInfo();
  const [centerX, centerY] = getCenter(state, info);
  const [posX, posY] = getPosPx(info, x, y);
  return [posX - centerX, posY - centerY];
}

/** get_basis_vectors: from the middle to the grabbed sides, turned as the thing is, without its scale. */
function basisVectors(state: TransformState, from: ScaleFrom): [Pair, Pair] {
  const { scale } = getResizeInfo();
  const size = unwrapJi(state.size.get());
  const width = size[0] * scale;
  const height = size[1] * scale;
  const x = from.endsWith("Right") ? width / 2 : from.endsWith("Left") ? -width / 2 : 0;
  const y = from.startsWith("Top") ? -height / 2 : from.startsWith("Bottom") ? height / 2 : 0;
  const { rotation } = state.transform.get();
  return [rotateByQuat([x, 0], rotation), rotateByQuat([0, y], rotation)];
}

export function startTrackingAction(state: TransformState, action: Action, viewportX: number, viewportY: number): void {
  const x = Math.trunc(viewportX);
  const y = Math.trunc(viewportY);
  state.live.action = action;
  state.isTransforming.setNeq(true);
  let anchor: Pair = [0, 0];
  switch (action.kind) {
    case "Move": {
      const info = getResizeInfo();
      const [screenX, screenY] = getPosPx(info, x, y);
      const [translationX, translationY] = getPosDenormalized(info, ...getTranslation2d(state.transform.get()));
      anchor = [screenX - translationX, screenY - translationY];
      break;
    }
    case "Rotate":
      state.live.rotationVec = centerToPoint(state, x, y);
      break;
    case "Scale": {
      const [basisVecX, basisVecY] = basisVectors(state, action.from);
      state.live.initScale = { basisVecX, basisVecY, vecToPoint: centerToPoint(state, x, y), scale: getScale2d(state.transform.get()) };
      break;
    }
  }
  state.drag.set(new Drag(x, y, anchor[0], anchor[1], false, undefined));
}

/** mouse_move: every pointer move of the window; nothing happens without a drag. */
export function mouseMove(state: TransformState, viewportX: number, viewportY: number): void {
  const move = state.drag.get()?.update(viewportX, viewportY);
  const { action } = state.live;
  if (move === undefined || action === null) return;
  const { x, y } = move.pos;
  switch (action.kind) {
    case "Move": {
      const [toX, toY] = getPosNormalized(getResizeInfo(), x, y);
      state.transform.update((transform) => setTranslation2d(transform, toX, toY));
      return;
    }
    case "Rotate":
      rotateTo(state, centerToPoint(state, x, y));
      return;
    case "Scale":
      scaleTo(state, action.from, action.lockAspect, centerToPoint(state, x, y));
      return;
  }
}

/** Turns by the angle between the pointer's last direction from the middle and this one. */
function rotateTo(state: TransformState, next: Pair): void {
  const last = unwrapJi(state.live.rotationVec);
  const turned = angle(last, next);
  if (Number.isNaN(turned)) return;
  state.transform.update((transform) => rotateZ(transform, crossValue(last, next) < 0 ? -turned : turned));
  state.live.rotationVec = next;
}

/** Scales by how far the pointer is along the line it started on, seen from the middle. */
function scaleTo(state: TransformState, from: ScaleFrom, lockAspect: boolean, current: Pair): void {
  const { basisVecX, basisVecY, vecToPoint, scale } = unwrapJi(state.live.initScale);
  const part = (along: Pair): number => project(current, along) / len(along);
  const all = part(vecToPoint);
  switch (from) {
    case "Left":
    case "Right":
      if (all >= MIN_SCALE_PERC) state.transform.update((transform) => setScaleX(transform, scale[0] * all));
      return;
    case "Top":
    case "Bottom":
      if (all >= MIN_SCALE_PERC) state.transform.update((transform) => setScaleY(transform, scale[1] * all));
      return;
    case "TopLeft":
    case "TopRight":
    case "BottomLeft":
    case "BottomRight": {
      // Without the aspect lock the scale is measured from the unscaled size, so the first move jumps to the pointer.
      const x = lockAspect ? scale[0] * all : part(basisVecX);
      const y = lockAspect ? scale[1] * all : part(basisVecY);
      if (x >= MIN_SCALE_PERC && y >= MIN_SCALE_PERC) state.transform.update((transform) => setScale2d(transform, x, y));
    }
  }
}

/**
 * stop_tracking_action: every primary pointer up of the window.
 * Legacy behavior: frontend/apps/crates/components/src/transform/actions.rs:62-75 (PB-T107-press-saves): a press on a handle
 * reports a finished action also when the pointer never passed the threshold, and the owner saves.
 */
export function stopTrackingAction(state: TransformState): void {
  if (state.drag.replace(null) === null) return;
  if (state.live.action !== null) state.callbacks.onActionFinished?.(state.transform.get());
  state.live.action = null;
  state.isTransforming.setNeq(false);
}

export function closeMenu(state: TransformState): void {
  state.menuPos.set(null);
}

/**
 * A key went down anywhere in the window. An arrow moves by one px, with Shift by ten; nothing is reported yet.
 * Legacy behavior: the focus is not looked at, so arrows typed into a text field move the selected thing too
 * (frontend/apps/crates/components/src/transform/dom.rs:88-111, PB-Q-shared-board-512).
 */
export function onTransformKeyDown(state: TransformState, event: KeyEvent): void {
  if (event.alt) state.live.altPressed = true;
  if (!isMoveKey(event.key)) return;
  const [x, y] = translationFromKey(event.key);
  const times = event.shift ? MOVE_MULTIPLIER : 1;
  state.transform.update((transform) => addTranslation2d(transform, x * times, y * times));
}

/**
 * A key came up anywhere in the window: the end of an arrow's nudge is reported.
 * Legacy behavior: the keyup of Alt itself comes without the flag, so Alt stays "pressed" until another key is released
 * while it is held (frontend/apps/crates/components/src/transform/dom.rs:115-117, PB-T107-alt-release).
 */
export function onTransformKeyUp(state: TransformState, event: KeyEvent): void {
  if (event.alt) state.live.altPressed = false;
  if (isMoveKey(event.key)) state.callbacks.onActionFinished?.(state.transform.get());
}

export function focusWithin(element: Element | null | undefined): boolean {
  return element?.matches(":focus-within") ?? false;
}

/** on_focus_out: reports a blur unless the focus is, a moment later, in the box or in its menu. */
export function onFocusOut(state: TransformState, box: Element): void {
  setTimeout(() => {
    if (!focusWithin(box) && !focusWithin(state.live.overlayDragElement)) state.callbacks.onBlur?.();
  }, 0);
}
