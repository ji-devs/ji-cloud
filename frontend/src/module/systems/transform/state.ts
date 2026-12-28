// The transform of one sticker or trace while it is edited: the saved value, the size, the drag in progress.
//
// Owns: components/src/transform/state.rs. What a drag does is actions.ts, the box around the thing transform.tsx.
// The pixel reads take the current ResizeInfo and are reactive (the *_signal methods); the get* reads are for handlers.
// Consumers: systems/stickers, systems/traces, the Drag & Drop editor. Cases: actions.test.ts, transform.test.tsx.
import { rustNumberDisplay, type Transform } from "../../../contract/index";
import { unwrapJi } from "../../../lib/crash";
import type { Drag } from "../../../lib/drag";
import { aabbNoRotationTransformPx, type Bounds } from "../../../lib/math/bounds";
import { rotationMatrixString } from "../../../lib/math/transform";
import { identityTransform } from "../../../lib/module-body/body";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { getPosDenormalized, getResizeInfo, resizeInfo, type Pair, type ResizeInfo } from "../../../lib/stage";
import type { TransformBoxHandle } from "./transform-box";

export interface TransformCallbacks {
  /** A drag ended that changed something, or an arrow key was released. */
  readonly onActionFinished?: ((transform: Transform) => void) | undefined;
  readonly onDoubleClick?: (() => void) | undefined;
  /** The focus left both the box and its open menu. */
  readonly onBlur?: (() => void) | undefined;
}

export type ScaleFrom = "Left" | "Right" | "Top" | "Bottom" | "TopLeft" | "TopRight" | "BottomLeft" | "BottomRight";
export type LockAspect = boolean;
export type Action = { readonly kind: "Move" } | { readonly kind: "Rotate" } | { readonly kind: "Scale"; readonly from: ScaleFrom; readonly lockAspect: LockAspect };

/** ResizeLevel::to_str: which handles the box has. */
export type ResizeLevel = "full" | "keep-aspect-ratio" | "none";

export interface InitScale {
  readonly basisVecX: Pair;
  readonly basisVecY: Pair;
  readonly vecToPoint: Pair;
  readonly scale: Pair;
}

export interface TransformState {
  /** The native size in design px; null until it is known. */
  readonly size: Mutable<Pair | null>;
  /** Where the kebab button was when it was clicked, in viewport px; null: the menu is closed. */
  readonly menuPos: Mutable<Pair | null>;
  /** The translation is measured from the middle of the stage (stickers) or from its corner (traces). */
  readonly coordsInCenter: boolean;
  readonly isTransforming: Mutable<boolean>;
  /** get_inner_*: the value itself. */
  readonly transform: Mutable<Transform>;
  readonly callbacks: TransformCallbacks;
  readonly drag: Mutable<Drag<undefined> | null>;
  /** What transform.tsx and actions.ts keep between events. */
  readonly live: {
    action: Action | null;
    /** The transform when the action began. */
    initTransform: Transform | null;
    rotationVec: Pair | null;
    initScale: InitScale | null;
    altPressed: boolean;
    box: TransformBoxHandle | null;
    overlayDragElement: HTMLElement | null;
  };
}

/** TransformState::new. */
export function createTransformState(transform: Transform, size: Pair | null, coordsInCenter: boolean, callbacks: TransformCallbacks): TransformState {
  return {
    size: createMutable(size),
    menuPos: createMutable<Pair | null>(null),
    coordsInCenter,
    isTransforming: createMutable(false),
    transform: createMutable(transform),
    callbacks,
    drag: createMutable<Drag<undefined> | null>(null),
    live: { action: null, initTransform: null, rotationVec: null, initScale: null, altPressed: false, box: null, overlayDragElement: null },
  };
}

/** TransformState::reset. */
export function resetTransform(state: TransformState): void {
  state.transform.set(identityTransform());
}

// ---------- reads now, for handlers ----------

export function getAabbNoRotationBoundsPx(state: TransformState, coordsInCenter: boolean): Bounds {
  return aabbNoRotationTransformPx(coordsInCenter, state.transform.get(), state.size.get(), getResizeInfo());
}

/** TransformState::get_center, in stage px. A state without a size crashes. */
export function getCenter(state: TransformState, info: ResizeInfo): Pair {
  const { translation } = state.transform.get();
  const [x, y] = getPosDenormalized(info, translation[0], translation[1]);
  const size = unwrapJi(state.size.get());
  const width = size[0] * info.scale;
  const height = size[1] * info.scale;
  const middle: Pair = [x + width / 2, y + height / 2];
  if (!state.coordsInCenter) return middle;
  return [middle[0] + (info.width - width) / 2, middle[1] + (info.height - height) / 2];
}

// ---------- reactive reads ----------

/** x_px, y_px, width_px and height_px signals in one: the box before its rotation, in stage px. */
export function transformBoxPx(state: Pick<TransformState, "coordsInCenter" | "transform" | "size">): Bounds {
  return aabbNoRotationTransformPx(state.coordsInCenter, state.transform.signal(), state.size.signal(), resizeInfo());
}

/** `format!("{}px", x)`. */
export function px(value: number): string {
  return `${rustNumberDisplay(value)}px`;
}

/** What every edited thing puts on its element: absolute, rotated, at the box's corner. */
export function transformPositionStyle(state: TransformState) {
  const { x, y } = transformBoxPx(state);
  return { position: "absolute", transform: rotationMatrixString(state.transform.signal()), top: px(y), left: px(x) } as const;
}

/** transformPositionStyle with the box's size (apply_transform of stickers/embed/dom.rs:229-246). */
export function transformBoxStyle(state: TransformState) {
  const { width, height } = transformBoxPx(state);
  return { ...transformPositionStyle(state), width: px(width), height: px(height) } as const;
}
