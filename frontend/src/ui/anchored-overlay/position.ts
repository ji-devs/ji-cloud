// Where an anchored overlay goes: beside its anchor, on the other side when only that one has room, with a maximal
// size when neither has (elements/src/core/overlays/anchored-overlay.ts:125-350). Consumer: AnchoredOverlay.
// Cases: position.test.ts.

export type PositionX = "left-out" | "right-out" | "left-in" | "right-in" | "center";
export type PositionY = "top-out" | "bottom-out" | "top-in" | "bottom-in" | "center";

/** px kept free above and below an overlay that is moved along its anchor. */
const WINDOW_MARGIN = 8;

type PlaceAt = "either" | "before" | "after";

const FLIPPED_X: Readonly<Record<PositionX, PositionX>> = {
  "left-in": "right-in",
  "left-out": "right-out",
  "right-in": "left-in",
  "right-out": "left-out",
  center: "center",
};
const FLIPPED_Y: Readonly<Record<PositionY, PositionY>> = {
  "top-in": "bottom-in",
  "top-out": "bottom-out",
  "bottom-in": "top-in",
  "bottom-out": "top-out",
  center: "center",
};

/** left-out and right-in both extend to the left; the vertical pairs likewise extend up or down. */
function extendsTo(position: PositionX | PositionY, side: PlaceAt): boolean {
  if (side === "either") return true;
  if (side === "before") return position === "left-out" || position === "right-in" || position === "top-out" || position === "bottom-in";
  return position === "right-out" || position === "left-in" || position === "bottom-out" || position === "top-in";
}

function fits(length: number, before: number, after: number): { side: PlaceAt; scrollbar: boolean } {
  if (length <= before && length <= after) return { side: "either", scrollbar: false };
  if (length <= before) return { side: "before", scrollbar: false };
  if (length <= after) return { side: "after", scrollbar: false };
  return { side: before > after ? "before" : "after", scrollbar: true };
}

function topOf(position: PositionY, anchor: DOMRect, overlay: DOMRect): number {
  switch (position) {
    case "top-out":
      return anchor.top - overlay.height;
    case "bottom-out":
      return anchor.bottom;
    case "top-in":
      return anchor.top;
    case "bottom-in":
      return anchor.bottom - overlay.height;
    case "center":
      return anchor.top + (anchor.height / 2 - overlay.height / 2);
  }
}

function leftOf(position: PositionX, anchor: DOMRect, overlay: DOMRect): number {
  switch (position) {
    case "left-out":
      return anchor.left - overlay.width;
    case "right-out":
      return anchor.right;
    case "left-in":
      return anchor.left;
    case "right-in":
      return anchor.right - overlay.width;
    case "center":
      return anchor.left + (anchor.width / 2 - overlay.width / 2);
  }
}

/** Measures both elements and writes top, left and, where the overlay fits on no side, max-height and max-width. */
export function placeOverlay(anchorElement: HTMLElement, overlayElement: HTMLElement, wantedX: PositionX, wantedY: PositionY): void {
  const overlay = overlayElement.getBoundingClientRect();
  const anchor = anchorElement.getBoundingClientRect();
  const space = {
    left: anchor.left,
    right: window.innerWidth - anchor.right,
    top: anchor.top,
    bottom: window.innerHeight - anchor.bottom,
  };
  const fitX = fits(overlay.width, space.left, space.right);
  const fitY = fits(overlay.height, space.top, space.bottom);
  // "center" is never on the side that fits, and its flipped form is itself.
  const x = extendsTo(wantedX, fitX.side) ? wantedX : FLIPPED_X[wantedX];
  const y = extendsTo(wantedY, fitY.side) ? wantedY : FLIPPED_Y[wantedY];

  const left = leftOf(x, anchor, overlay);
  // An overlay that lies along its anchor needs the room of neither side alone: it moves up as far as it has to.
  const isAlong = y === "top-in" || y === "bottom-in";
  const lowest = window.innerHeight - overlay.height - WINDOW_MARGIN;
  const top = isAlong && fitY.scrollbar ? Math.max(WINDOW_MARGIN, Math.min(topOf(y, anchor, overlay), lowest)) : topOf(y, anchor, overlay);
  overlayElement.style.setProperty("top", `${top}px`);
  overlayElement.style.setProperty("left", `${left}px`);
  if (fitX.scrollbar || fitY.scrollbar) {
    const maxHeight = isAlong ? window.innerHeight - (fitY.scrollbar ? top : WINDOW_MARGIN) - WINDOW_MARGIN : y === "top-out" ? space.top : space.bottom;
    overlayElement.style.setProperty("max-height", `${maxHeight}px`);
    overlayElement.style.setProperty("max-width", `${window.innerWidth - left}px`);
  }
}
