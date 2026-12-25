// Where an overlay goes: the anchor arithmetic of overlay-content and its tooltips.
//
// Owns: getAnchors, the position search and what an overlay can be anchored to (elements/src/core/overlays/content.ts).
// Consumers: ui/overlay-content, ui/tooltip-container, the tooltips. Cases: position.test.ts.

/**
 * "track" follows the target, "dispatchClose" reports a close when the target moves, "" and "none" do nothing. Any
 * other value polls the target and does nothing (PB-Q-_shared-chrome-39: the Rust tooltips send "destroy").
 */
export type MoveStrategy = "" | "none" | "dispatchClose" | "track" | "destroy";

export type TrackerSource = HTMLElement | DOMRect | Window;
/**
 * What to anchor to or stay inside. A string is a selector, except "window" and "mainOrWindow" (the stage
 * of a module player when the page has one). A function is called once, when the overlay is mounted.
 */
export type TrackerProp = TrackerSource | string | (() => TrackerSource | null | undefined);

type V = "t" | "m" | "b";
type H = "l" | "m" | "r";

/** A corner, edge middle or centre of a box: vertical then horizontal. */
export type Anchor = `${V}${H}`;
/**
 * Legacy behavior: elements/src/core/overlays/content.ts:296-324,500-502 (PB-T070-ui-content-anchor-rt): the Hebrew
 * keyboard and the background popups pass "rt", horizontal first. Its letters match no side, so the box's top left
 * corner goes on the target's anchor without the margins, until a flip puts a real letter in place of one of them.
 */
export type ContentAnchor = Anchor | "rt" | "oppositeV" | "oppositeH" | "oppositeVH";
/** A content anchor in use: also "rt" with one letter flipped. */
export type UsedContentAnchor = ContentAnchor | `${V | "r"}${H | "t"}`;

export interface AnchorChange {
  contentAnchor: UsedContentAnchor;
  targetAnchor: Anchor;
}

export interface Anchors {
  contentV: V | "r";
  contentH: H | "t";
  targetV: V;
  targetH: H;
}

const VERTICAL: { readonly [key in Anchor]: V } = { tl: "t", tm: "t", tr: "t", ml: "m", mm: "m", mr: "m", bl: "b", bm: "b", br: "b" };
const HORIZONTAL: { readonly [key in Anchor]: H } = { tl: "l", tm: "m", tr: "r", ml: "l", mm: "m", mr: "r", bl: "l", bm: "m", br: "r" };
const OPPOSITE_V: { [key in V]: V } = { t: "b", m: "m", b: "t" };
const OPPOSITE_H: { [key in H]: H } = { l: "r", m: "m", r: "l" };

/** getAnchors (content.ts:500-525). */
export function getAnchors(contentAnchor: UsedContentAnchor, targetAnchor: Anchor): Anchors {
  const targetV = VERTICAL[targetAnchor];
  const targetH = HORIZONTAL[targetAnchor];
  switch (contentAnchor) {
    case "oppositeV":
      return { contentV: OPPOSITE_V[targetV], contentH: targetH, targetV, targetH };
    case "oppositeH":
      return { contentV: targetV, contentH: OPPOSITE_H[targetH], targetV, targetH };
    case "oppositeVH":
      return { contentV: OPPOSITE_V[targetV], contentH: OPPOSITE_H[targetH], targetV, targetH };
    default:
      return { contentV: verticalLetter(contentAnchor), contentH: horizontalLetter(contentAnchor), targetV, targetH };
  }
}

function verticalLetter(anchor: string): V | "r" {
  const letter = anchor.charAt(0);
  return letter === "t" || letter === "m" || letter === "b" ? letter : "r";
}

function horizontalLetter(anchor: string): H | "t" {
  const letter = anchor.charAt(1);
  return letter === "l" || letter === "m" || letter === "r" ? letter : "t";
}

/** The part of a DOMRect the search reads. */
export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface PositionInput {
  target: Box;
  content: Box;
  /** Undefined when the container was not found: the position is then taken as it is. */
  container: Box | undefined;
  contentAnchor: ContentAnchor;
  targetAnchor: Anchor;
  marginX: number;
  marginY: number;
}

export interface Position {
  x: number;
  y: number;
  anchors: AnchorChange;
}

const MAX_RECURSE_DEPTH = 3;

/**
 * The position of the content's top left corner (content.ts:285-441): the anchors as asked, then up to two tries with
 * the anchors flipped on the sides that overflow the container; the third try is pushed inside the container.
 * Margins move the content away from the target's side it is anchored to; a centred axis moves by the positive margin.
 */
export function findPosition(input: PositionInput): Position {
  return search(input, input.contentAnchor, input.targetAnchor, MAX_RECURSE_DEPTH);
}

function search(input: PositionInput, contentAnchor: UsedContentAnchor, targetAnchor: Anchor, depth: number): Position {
  const { target, content, container, marginX, marginY } = input;
  const { targetH, targetV, contentH, contentV } = getAnchors(contentAnchor, targetAnchor);

  let x = target.x;
  if (targetH === "m") x += target.width / 2;
  else if (targetH === "r") x += target.width;
  if (contentH === "l") x += marginX;
  else if (contentH === "m") x = x - content.width / 2 + marginX;
  else if (contentH === "r") x = x - content.width - marginX;

  let y = target.y;
  if (targetV === "m") y += target.height / 2;
  else if (targetV === "b") y += target.height;
  if (contentV === "t") y += marginY;
  else if (contentV === "m") y = y - content.height / 2 + marginY;
  else if (contentV === "b") y = y - content.height - marginY;

  if (container !== undefined) {
    const lastResort = depth <= 1;
    const right = container.x + container.width;
    const bottom = container.y + container.height;
    let newContentH: H | undefined;
    let newContentV: V | undefined;
    let newTargetH: H | undefined;
    let newTargetV: V | undefined;
    if (x + content.width > right) {
      if (lastResort) x = right - (content.width + marginX);
      else [newTargetH, newContentH] = ["l", "r"];
    }
    if (y + content.height > bottom) {
      if (lastResort) y = bottom - (content.height + marginY);
      else [newTargetV, newContentV] = ["t", "b"];
    }
    if (x < container.x) {
      if (lastResort) x = container.x + marginX;
      else [newTargetH, newContentH] = ["r", "l"];
    }
    if (y < container.y) {
      if (lastResort) y = container.y + marginY;
      else [newTargetV, newContentV] = ["b", "t"];
    }
    if (newContentH !== undefined || newContentV !== undefined) {
      const content: UsedContentAnchor = `${newContentV ?? contentV}${newContentH ?? contentH}`;
      return search(input, content, `${newTargetV ?? targetV}${newTargetH ?? targetH}`, depth - 1);
    }
  }
  return { x, y, anchors: { contentAnchor, targetAnchor } };
}
