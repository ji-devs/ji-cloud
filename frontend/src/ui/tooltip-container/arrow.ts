// The arrow of a tooltip: which side it sits on, and its box (elements/src/core/overlays/tooltip/container.ts:141-342).
// The numbers place the arrow so that it looks right; there is no deeper rule.
// Consumers: ui/tooltip-container. Cases: tooltip-container.test.tsx.
import { getAnchors, type Anchor, type UsedContentAnchor } from "../overlay-content/position";

const TRIANGLE_WIDTH = 18;
const TRIANGLE_HEIGHT = 10;
export const OUTLINE_SIZE = 3;
const BASE_ARROW_NUDGE = 24;

export const BOX_WIDTH = TRIANGLE_WIDTH + OUTLINE_SIZE * 2;
export const BOX_HEIGHT = TRIANGLE_HEIGHT + OUTLINE_SIZE * 2;

const LEFT = OUTLINE_SIZE;
const RIGHT = OUTLINE_SIZE + TRIANGLE_WIDTH;
const MIDDLE = OUTLINE_SIZE + TRIANGLE_WIDTH / 2;
const TOP = OUTLINE_SIZE;
const BOTTOM = OUTLINE_SIZE + TRIANGLE_HEIGHT;
const SIDE_BOTTOM = BOTTOM - OUTLINE_SIZE / 2;

/** The filled triangle without an outline. */
export const TRIANGLE_PATH = `M ${LEFT},${BOTTOM} ${MIDDLE},${TOP} ${RIGHT},${BOTTOM} z`;
/** The outline of its two sides, and of the gaps the round corners leave next to them. */
export const OUTLINE_PATHS = [
  `M ${LEFT},${SIDE_BOTTOM} ${MIDDLE},${TOP} z`,
  `M 0,${SIDE_BOTTOM} ${LEFT},${SIDE_BOTTOM} z`,
  `M ${RIGHT},${SIDE_BOTTOM} ${MIDDLE},${TOP} z`,
  `M ${BOX_WIDTH},${SIDE_BOTTOM} ${RIGHT},${SIDE_BOTTOM} z`,
] as const;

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
export function getArrow(anchor: ArrowAnchor, userNudge: number): Arrow | undefined {
  if (anchor === "mm") return undefined;
  const { side, baseNudge, flip } = PLACEMENTS[anchor];
  const nudge = (baseNudge + userNudge) * (flip ? -1 : 1);
  const rotation = { left: -90, right: 90, top: 0, bottom: 180 }[side];
  const x = { left: BOX_HEIGHT / 2 + OUTLINE_SIZE, right: -(BOX_HEIGHT + OUTLINE_SIZE), top: nudge, bottom: nudge }[side];
  const y = { left: nudge, right: nudge, top: BOX_HEIGHT, bottom: -(BOX_HEIGHT / 2 + OUTLINE_SIZE * 2) }[side];
  const upright = side === "top" || side === "bottom";
  return {
    isFirst: side === "left" || side === "top",
    containerStyle: `position: relative; transform: translateX(${x}px) translateY(${y}px); width: ${upright ? BOX_WIDTH : BOX_HEIGHT}px; height: ${upright ? BOX_HEIGHT : BOX_WIDTH}px;`,
    style: `position: absolute; transform: rotate(${rotation}deg); width: ${BOX_WIDTH}px; height: ${BOX_HEIGHT}px;`,
  };
}
