import { describe, expect, it } from "vitest";
import { findPosition, getAnchors, type PositionInput } from "./position";

const box = (x: number, y: number, width: number, height: number) => ({ x, y, width, height });
const input = (changes: Partial<PositionInput>): PositionInput => ({
  target: box(100, 100, 40, 20),
  content: box(0, 0, 50, 30),
  container: box(0, 0, 1000, 800),
  contentAnchor: "oppositeH",
  targetAnchor: "tr",
  marginX: 10,
  marginY: 5,
  ...changes,
});

it("resolves the opposite anchors against the target's", () => {
  expect(getAnchors("oppositeH", "tr")).toEqual({ contentV: "t", contentH: "l", targetV: "t", targetH: "r" });
  expect(getAnchors("oppositeV", "br")).toMatchObject({ contentV: "t", contentH: "r" });
  expect(getAnchors("oppositeVH", "bl")).toMatchObject({ contentV: "t", contentH: "r" });
  expect(getAnchors("oppositeVH", "mm")).toMatchObject({ contentV: "m", contentH: "m" });
});

describe("findPosition", () => {
  it("puts the content's anchor on the target's, moved away by the margins", () => {
    expect(findPosition(input({}))).toMatchObject({ x: 150, y: 105 });
    expect(findPosition(input({ targetAnchor: "bm", contentAnchor: "oppositeV" }))).toMatchObject({ x: 105, y: 125 });
    expect(findPosition(input({ targetAnchor: "tl", contentAnchor: "br" }))).toMatchObject({ x: 40, y: 65 });
  });

  it("flips on the side that overflows and reports the anchors in use", () => {
    const result = findPosition(input({ target: box(960, 100, 40, 20) }));
    expect(result).toEqual({ x: 900, y: 105, anchors: { contentAnchor: "tr", targetAnchor: "tl" } });
  });

  it("pushes the content inside on the third try", () => {
    // Too wide for either side: right, then left, then right again and pushed in.
    const result = findPosition(input({ target: box(480, 100, 40, 20), content: box(0, 0, 600, 30) }));
    expect(result.anchors).toEqual({ contentAnchor: "tl", targetAnchor: "tr" });
    expect(result.x).toBe(1000 - (600 + 10));
  });

  it("does not flip without a container", () => {
    expect(findPosition(input({ target: box(960, 100, 40, 20), container: undefined })).x).toBe(1010);
  });

  it("takes the letters of rt for no side: no margins until a flip", () => {
    expect(findPosition(input({ contentAnchor: "rt" }))).toMatchObject({ x: 140, y: 100, anchors: { contentAnchor: "rt" } });
    const flipped = findPosition(input({ contentAnchor: "rt", target: box(960, 100, 40, 20) }));
    expect(flipped).toEqual({ x: 900, y: 100, anchors: { contentAnchor: "rr", targetAnchor: "tl" } });
  });
});
