// What an image sticker and an animation sticker have in common: their box on the stage and the hit test of a click.
//
// Owns: entry/module/legacy/play/src/base/design/sticker/helpers.rs and the style both draw with.
// Consumers: image/, animation/. Cases: helpers.test.ts.
import type { JSX } from "@solidjs/web";
import { rustNumberDisplay } from "../../../../../../contract/index";
import { boundsFromRect, containsPoint, sizeHeightCenterRem, sizeWidthCenterRem } from "../../../../../../lib/math/bounds";
import { denormalizeMatrix, matrixString, type Matrix4 } from "../../../../../../lib/math/mat4";
import type { Pair, ResizeInfo } from "../../../../../../lib/stage";
import type { StageClick } from "../../actions";

/** A side in rem; "0" before the sticker has a size. */
export function sideRem(side: number | undefined): string {
  return side === undefined ? "0" : `${rustNumberDisplay(side)}rem`;
}

/** In the middle of the stage, then moved by the matrix, whose translation is a fraction of the stage. */
export function stickerStyle(size: Pair | null, matrix: Matrix4, isInteractive: boolean, info: ResizeInfo): JSX.CSSProperties {
  return {
    cursor: isInteractive ? "pointer" : "initial",
    display: "block",
    position: "absolute",
    width: sideRem(size?.[0]),
    height: sideRem(size?.[1]),
    top: sizeHeightCenterRem(size, info),
    left: sizeWidthCenterRem(size, info),
    transform: matrixString(denormalizeMatrix(matrix, info)),
  };
}

/** The upright box around the sticker, however it is turned. A sticker that is not there yet takes no click. */
export function isClickOn(element: Element | undefined, { x, y }: StageClick): boolean {
  return element !== undefined && containsPoint(boundsFromRect(element.getBoundingClientRect()), x, y);
}
