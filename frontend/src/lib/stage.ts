// The stage scaling model: one module for the old frontend/ts-utils/resize.ts (measuring the stage and writing
// the CSS variables) and frontend/apps/crates/utils/src/resize.rs (the shared ResizeInfo and its coordinate
// conversions).
//
// The root font-size is 1px in /static/head.css and this module rewrites it to `scale` px whenever the stage
// resizes, so 1rem is one design pixel of the stage on every page. Never a 16px rem base, never a transform.
// Owns: the stage sizes, the resize observer, the CSS variables on :root, the current ResizeInfo.
// Consumers: the module page and iframe stage components (editor, player, Legacy player), and every module
// system that converts between screen pixels, rem and normalized coordinates (stickers, traces, drag, transform).
// Cases: unit tests (stage.test.ts); every module case runs through it.
import { createSignal, type Accessor } from "solid-js";

export interface ResizeStageConfig {
  width: number;
  height: number;
  paddingX: number;
  paddingY: number;
  marginX: number;
  marginY: number;
}

export const STAGE_EDIT: ResizeStageConfig = {
  width: 1920,
  height: 1080,
  paddingX: 0,
  paddingY: 0,
  marginX: 40,
  marginY: 0,
};
export const STAGE_PLAYER: ResizeStageConfig = {
  width: 1920,
  height: 1080,
  paddingX: 0,
  paddingY: 0,
  marginX: 0,
  marginY: 0,
};
export const STAGE_LEGACY: ResizeStageConfig = {
  width: 1024,
  height: 768,
  paddingX: 0,
  paddingY: 0,
  marginX: 0,
  marginY: 0,
};

export interface ResizeInfo {
  scale: number;
  x: number;
  y: number;
  width: number;
  height: number;
  contentX: number;
  contentY: number;
  contentWidth: number;
  contentHeight: number;
}

/** ResizeInfo::default(), the value before the first resize (resize.rs:12) and resize.ts's first `lastInfo`. */
export const EMPTY_RESIZE_INFO: ResizeInfo = Object.freeze({
  scale: 0,
  x: 0,
  y: 0,
  width: 0,
  height: 0,
  contentX: 0,
  contentY: 0,
  contentWidth: 0,
  contentHeight: 0,
});

export interface StageBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Fit the stage's aspect ratio inside `bounds`, centred (resize.ts:99-129). */
export function computeResizeInfo(bounds: StageBounds, stage: ResizeStageConfig): ResizeInfo {
  const targetRatio = stage.width / stage.height;
  let width = bounds.width;
  let height = bounds.height;
  const ratio = width / height;
  if (ratio > targetRatio) {
    width = height * targetRatio;
  } else {
    height = width / targetRatio;
  }
  const x = bounds.x + (bounds.width - width) / 2;
  const y = bounds.y + (bounds.height - height) / 2;
  const scale = width / stage.width;
  return {
    scale,
    x,
    y,
    width,
    height,
    contentX: stage.paddingX,
    contentY: stage.paddingY,
    contentWidth: width - stage.paddingX * 2,
    contentHeight: height - stage.paddingY * 2,
  };
}

export function resizeInfoEqual(a: ResizeInfo, b: ResizeInfo): boolean {
  return (
    a.scale === b.scale &&
    a.x === b.x &&
    a.y === b.y &&
    a.width === b.width &&
    a.height === b.height &&
    a.contentX === b.contentX &&
    a.contentY === b.contentY &&
    a.contentWidth === b.contentWidth &&
    a.contentHeight === b.contentHeight
  );
}

/**
 * External contract: these custom properties and the root font-size are read by the module CSS of every kind
 * and by theme CSS (resize.ts:50-60). Names and units must not change.
 */
export function setResizeOnStyle(style: CSSStyleDeclaration, info: ResizeInfo): void {
  const fontSize = 1 * info.scale;
  style.setProperty("font-size", `${fontSize}px`);
  style.setProperty("--scale", `${info.scale}`);
  style.setProperty("--x", `${info.x}px`);
  style.setProperty("--y", `${info.y}px`);
  style.setProperty("--width", `${info.width}px`);
  style.setProperty("--height", `${info.height}px`);
  style.setProperty("--content-x", `${info.contentX}px`);
  style.setProperty("--content-y", `${info.contentY}px`);
  style.setProperty("--content-width", `${info.contentWidth}px`);
  style.setProperty("--content-height", `${info.contentHeight}px`);
}

/** Writes on :root (document.documentElement). */
export function setResizeOnDocumentRoot(info: ResizeInfo): void {
  setResizeOnStyle(document.documentElement.style, info);
}

export interface ResizerOptions {
  stage: ResizeStageConfig;
  canvas: HTMLElement;
  /** What moves the canvas when it changes its size, such as a header above it once its title is there. */
  around?: Iterable<Element> | undefined;
}

/**
 * Measure `canvas` now and on every size change, and call `onResize` when the result differs from the last
 * one. The first measurement is compared with EMPTY_RESIZE_INFO, so an all-zero first result is not reported
 * (resize.ts:87-146). Returns the cancel function.
 */
export function startResizer({ canvas, stage, around = [] }: ResizerOptions, onResize: (info: ResizeInfo) => void): () => void {
  let lastInfo: ResizeInfo = EMPTY_RESIZE_INFO;
  const resize = (): void => {
    const info = computeResizeInfo(canvas.getBoundingClientRect(), stage);
    if (!resizeInfoEqual(info, lastInfo)) {
      onResize(info);
      lastInfo = info;
    }
  };
  const observer = new ResizeObserver(resize);
  for (const element of [canvas, ...around]) observer.observe(element);
  resize();
  return () => observer.disconnect();
}

// The current ResizeInfo, shared by the whole page as resize.rs's RESIZE_INFO global was. `getResizeInfo` is
// synchronous like get_resize_info (a write is visible at once); `resizeInfo` is the reactive read, which in
// Solid 2 sees a write after the next flush.
// A stage component starts the resizer in routedOnSettled (lib/routed), once its canvas is mounted (the Lit
// firstUpdated of frontend/elements/src/core/module-page/grid-resize.ts:89), and returns the cancel function
// there. Starting it in a component body or a ref callback writes this signal inside an owner, which Solid's dev
// build rejects with REACTIVE_WRITE_IN_OWNED_SCOPE; that guard is wanted (stage.test.ts pins both).
let currentResizeInfo: ResizeInfo = EMPTY_RESIZE_INFO;
const [resizeInfoSignal, setResizeInfoSignal] = createSignal<ResizeInfo>(EMPTY_RESIZE_INFO);

export function setResizeInfo(info: ResizeInfo): void {
  currentResizeInfo = info;
  setResizeInfoSignal(info);
}

export function getResizeInfo(): ResizeInfo {
  return currentResizeInfo;
}

export const resizeInfo: Accessor<ResizeInfo> = resizeInfoSignal;

export type Pair = [number, number];

// Coordinate conversions, one per ResizeInfo method of resize.rs (same names, camelCase).

/** Given a px value relative to the viewport, get normalized coordinates (resize.rs:49). */
export function getPxNormalized(info: ResizeInfo, x: number, y: number): Pair {
  return [x / info.width, y / info.height];
}

/** Given normalized coordinates, get the current relative value in pixels (resize.rs:57). */
export function getPxDenormalized(info: ResizeInfo, x: number, y: number): Pair {
  return [x * info.width, y * info.height];
}

/** Alias of getPxDenormalized (resize.rs:61). */
export function getPosDenormalized(info: ResizeInfo, x: number, y: number): Pair {
  return getPxDenormalized(info, x, y);
}

/** Given absolute coordinates, get the coordinates within the stage (resize.rs:66). */
export function getPosPx(info: ResizeInfo, x: number, y: number): Pair {
  return [x - (info.x + info.contentX), y - (info.y + info.contentY)];
}

/** Given coordinates within the stage, get absolute coordinates in the window (resize.rs:75). */
export function getFixedPosPx(info: ResizeInfo, x: number, y: number): Pair {
  return [x + (info.x + info.contentX), y + (info.y + info.contentY)];
}

/** Given absolute coordinates, get normalized coordinates within the stage (resize.rs:83). */
export function getPosNormalized(info: ResizeInfo, x: number, y: number): Pair {
  const [px, py] = getPosPx(info, x, y);
  return getPxNormalized(info, px, py);
}

export function getSizeDenormalized(info: ResizeInfo, width: number, height: number): Pair {
  return [width * info.width, height * info.height];
}

/** Given the current pixel size, get the size in rem (design pixels) (resize.rs:92). */
export function getSizeRem(info: ResizeInfo, width: number, height: number): Pair {
  return [width / info.scale, height / info.scale];
}

/** Given the full (design) size, get the current size in px (resize.rs:96). */
export function getSizePx(info: ResizeInfo, width: number, height: number): Pair {
  return [width * info.scale, height * info.scale];
}

/** Given a normalized size, get the full (design) size (resize.rs:107). */
export function getSizeFull(info: ResizeInfo, width: number, height: number): Pair {
  const [fullWidth, fullHeight] = fullSize(info);
  return [width * fullWidth, height * fullHeight];
}

/** The full size in current px (resize.rs:114). */
export function getFullSizePx(info: ResizeInfo): Pair {
  const [fullWidth, fullHeight] = fullSize(info);
  return getSizePx(info, fullWidth, fullHeight);
}

/** Given absolute coordinates, get the position within the stage in rem (resize.rs:122). */
export function getPosRem(info: ResizeInfo, x: number, y: number): Pair {
  const [px, py] = getPosPx(info, x, y);
  return [px / info.scale, py / info.scale];
}

/** The element's top-left corner within the stage, in rem (resize.rs:128). */
export function getElementPosRem(info: ResizeInfo, element: Element): Pair {
  const rect = element.getBoundingClientRect();
  return getPosRem(info, rect.left, rect.top);
}

/** The element's top-left corner within the stage, in px (resize.rs:136). */
export function getElementPosPx(info: ResizeInfo, element: Element): Pair {
  const rect = element.getBoundingClientRect();
  return getPosPx(info, rect.left, rect.top);
}

/** The stage's design size, recovered from the current size and scale (resize.rs:145). */
export function fullSize(info: ResizeInfo): Pair {
  const unscale = 1.0 / info.scale;
  return [info.width * unscale, info.height * unscale];
}
