// The arrow of a tooltip: which side it sits on, and its box (elements/src/core/overlays/tooltip/container.ts:141-342).
// The numbers place the arrow so that it looks right; there is no deeper rule.
// Consumers: ui/tooltip-container. Cases: tooltip-container.test.tsx.
import { getAnchors, type Anchor, type UsedContentAnchor } from "../overlay-content/position";

const TRIANGLE_WIDTH = 18;
const TRIANGLE_HEIGHT = 10;
const BASE_ARROW_NUDGE = 24;

/** The drawing of the arrow, with an outline as thick as the bubble's. */
export interface ArrowShape {
  width: number;
  height: number;
  /** The filled triangle without an outline. */
  triangle: string;
  /** The outline of its two sides, and of the gaps the round corners leave next to them. */
  outlines: readonly string[];
}

export function arrowShape(outline: number): ArrowShape {
  const width = TRIANGLE_WIDTH + outline * 2;
  const right = outline + TRIANGLE_WIDTH;
  const middle = outline + TRIANGLE_WIDTH / 2;
  const bottom = outline + TRIANGLE_HEIGHT;
  const side = bottom - outline / 2;
  return {
    width,
    height: TRIANGLE_HEIGHT + outline * 2,
    triangle: `M ${outline},${bottom} ${middle},${outline} ${right},${bottom} z`,
    outlines: [
      `M ${outline},${side} ${middle},${outline} z`,
      `M 0,${side} ${outline},${side} z`,
      `M ${right},${side} ${middle},${outline} z`,
      `M ${width},${side} ${right},${side} z`,
    ],
  };
}

/** Where the arrow is on the content: an anchor, or a corner with the arrow on its top or bottom edge. */
export type ArrowAnchor = Anchor | "ttr" | "ttl" | "bbr" | "bbl";

/** updateAnchor (container.ts:160-172). */
export function getArrowAnchor(contentAnchor: UsedContentAnchor, targetAnchor: Anchor): ArrowAnchor {
  const { targetV, contentV, contentH } = getAnchors(contentAnchor, targetAnchor);
  // No tooltip is anchored by "rt", which has no arrow.
  if (contentV === "r" || contentH === "t") return "mm";
  if (contentV === "t" && contentH !== "m" && targetV === "b") return `tt${contentH}`;
  if (contentV === "b" && contentH !== "m" && targetV === "t") return `bb${contentH}`;
  return `${contentV}${contentH}`;
}

export interface Arrow {
  /** Before the content in the row or column, or after it. */
  isFirst: boolean;
  containerStyle: string;
  style: string;
}

type Side = "left" | "right" | "top" | "bottom";
type Placement = { side: Side; baseNudge: number; flip: boolean };

const PLACEMENTS: { [key in Exclude<ArrowAnchor, "mm">]: Placement } = {
  ml: { side: "left", baseNudge: 0, flip: false },
  tl: { side: "left", baseNudge: BASE_ARROW_NUDGE, flip: false },
  bl: { side: "left", baseNudge: BASE_ARROW_NUDGE, flip: true },
  mr: { side: "right", baseNudge: 0, flip: false },
  tr: { side: "right", baseNudge: BASE_ARROW_NUDGE, flip: false },
  br: { side: "right", baseNudge: BASE_ARROW_NUDGE, flip: true },
  tm: { side: "top", baseNudge: 0, flip: false },
  ttl: { side: "top", baseNudge: BASE_ARROW_NUDGE, flip: false },
  ttr: { side: "top", baseNudge: BASE_ARROW_NUDGE, flip: true },
  bm: { side: "bottom", baseNudge: 0, flip: false },
  bbl: { side: "bottom", baseNudge: BASE_ARROW_NUDGE, flip: false },
  bbr: { side: "bottom", baseNudge: BASE_ARROW_NUDGE, flip: true },
};

/** The arrow's place and styles; undefined for a tooltip centred on its target, which has none. */
export function getArrow(anchor: ArrowAnchor, userNudge: number, { width, height }: ArrowShape): Arrow | undefined {
  if (anchor === "mm") return undefined;
  const { side, baseNudge, flip } = PLACEMENTS[anchor];
  const nudge = (baseNudge + userNudge) * (flip ? -1 : 1);
  const rotation = { left: -90, right: 90, top: 0, bottom: 180 }[side];
  // The arrow's base lies on the inner edge of the bubble's border.
  const x = { left: height - 4, right: -(height + 4), top: nudge, bottom: nudge }[side];
  const y = { left: nudge, right: nudge, top: height, bottom: -height }[side];
  const upright = side === "top" || side === "bottom";
  return {
    isFirst: side === "left" || side === "top",
    containerStyle: `position: relative; transform: translateX(${x}px) translateY(${y}px); width: ${upright ? width : height}px; height: ${upright ? height : width}px;`,
    style: `position: absolute; transform: rotate(${rotation}deg); width: ${width}px; height: ${height}px;`,
  };
}
