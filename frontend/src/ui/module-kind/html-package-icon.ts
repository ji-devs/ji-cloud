// The pictures of a Custom Activity: four pieces of a puzzle, the last of which falls into place in the "hover" one.
//
// Consumers: moduleIconFallback, the editor of the kind. They are here because they are drawn with code; one of the
// same name on the media host would be shown instead.
const PIECES = {
  topLeft: "M8 0H44a8 8 0 0 1 8 8V19a8 8 0 1 1 0 14V44a8 8 0 0 1 -8 8H33a8 8 0 1 0 -14 0H8a8 8 0 0 1 -8 -8V8a8 8 0 0 1 8 -8z",
  topRight: "M8 0H44a8 8 0 0 1 8 8V44a8 8 0 0 1 -8 8H33a8 8 0 1 1 -14 0H8a8 8 0 0 1 -8 -8V33a8 8 0 1 0 0 -14V8a8 8 0 0 1 8 -8z",
  bottomLeft: "M8 0H19a8 8 0 1 1 14 0H44a8 8 0 0 1 8 8V19a8 8 0 1 1 0 14V44a8 8 0 0 1 -8 8H8a8 8 0 0 1 -8 -8V8a8 8 0 0 1 8 -8z",
  bottomRight: "M8 0H19a8 8 0 1 0 14 0H44a8 8 0 0 1 8 8V44a8 8 0 0 1 -8 8H8a8 8 0 0 1 -8 -8V33a8 8 0 1 0 0 -14V8a8 8 0 0 1 8 -8z",
} as const;

/** From one piece to the next. */
const PITCH = 54;

interface Colors {
  readonly topLeft: string;
  readonly topRight: string;
  readonly bottomLeft: string;
  readonly bottomRight: string;
}

const COLORS: Colors = { topLeft: "#e2e5eb", topRight: "#6ea3ff", bottomLeft: "#73d08f", bottomRight: "#fd9087" };
/** All the small icons of the sidebar have this color. */
const SMALL = "#d0e1fe";

function picture(size: string, colors: Colors, lastPiece: string): string {
  const piece = (name: keyof Colors, transform: string): string => `<path fill="${colors[name]}" transform="${transform}" d="${PIECES[name]}"/>`;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" ${size}>` +
    piece("topLeft", "translate(0 0)") +
    piece("topRight", `translate(${PITCH} 0)`) +
    piece("bottomLeft", `translate(0 ${PITCH})`) +
    piece("bottomRight", lastPiece) +
    "</svg>";
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const IN_PLACE = `translate(${PITCH} ${PITCH})`;
const LARGE = 'width="150" height="128" viewBox="-12 -9 150 128"';

export const HTML_PACKAGE_LOOSE = picture(LARGE, COLORS, "translate(79 63) rotate(14 26 26)");
export const HTML_PACKAGE_JOINED = picture(LARGE, COLORS, IN_PLACE);
const HTML_PACKAGE_SMALL = picture('width="48" height="48" viewBox="-15 -15 136 136"', { topLeft: SMALL, topRight: SMALL, bottomLeft: SMALL, bottomRight: SMALL }, IN_PLACE);

/** The picture for a path on the media host. */
export function htmlPackageIcon(path: string): string {
  if (path.includes("/small/")) return HTML_PACKAGE_SMALL;
  return path.includes("-hover") ? HTML_PACKAGE_JOINED : HTML_PACKAGE_LOOSE;
}
