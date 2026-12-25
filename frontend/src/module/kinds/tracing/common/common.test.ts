// The golden vectors of the scoring and the stars (common.golden.json): tries drawn on the old build with a real pointer.
import { describe, expect, it } from "vitest";
import type { TracingContent } from "../../../../contract/index";
import { stars } from "../config";
import { boardInk } from "./board";
import golden from "./common.golden.json";
import { point } from "./geometry";
import { createTry, inkOf, pointerDown, pointerMove, pointerUp, type TryScore } from "./scoring";

type Settings = TracingContent["play_settings"];
const oneDecimal = (value: number): string => String(Math.round(value * 10) / 10);

/** The path of each piece of ink, as the board's `d` was read: one decimal at most; a dot is a line of 0.1. */
function inkPaths(state: Parameters<typeof inkOf>[0]): string[] {
  return boardInk(inkOf(state)).map(({ points }) => {
    const at = points.flatMap((x, i) => (i % 3 === 0 ? [[x, points[i + 1] ?? 0] as const] : []));
    const [first] = at;
    const drawn = at.length === 1 && first !== undefined ? [first, [first[0] + 0.1, first[1]] as const] : at;
    return `M${drawn.map((pair) => pair.map(oneDecimal).join(" ")).join(" L")}`;
  });
}

describe("tries of the old build", () => {
  it("cover every number of stars and every strictness", () => {
    expect(new Set(golden.tries.map(({ expect: { stars: count } }) => count))).toEqual(new Set([1, 2, 3]));
    expect(new Set(golden.tries.map(({ strictness }) => strictness))).toEqual(new Set(["Gentle", "Medium", "Strict"]));
  });

  it.each(golden.tries.map((entry) => [entry.case, entry] as const))("%s scores the same", (_, entry) => {
    const strokes = entry.strokes.map((path) => ({ path }));
    const state = createTry({ strokes, lane_width: entry.lane }, entry.strictness as Settings["strictness"], entry.out_of_order as Settings["out_of_order"]);
    let finished: TryScore | null = null;
    for (const [first, ...rest] of entry.traces) {
      const [x = NaN, y = NaN] = first ?? [];
      const down = pointerDown(state, point(x, y), 0);
      for (const [toX = NaN, toY = NaN] of rest) if (down.kind !== "DotRejected") pointerMove(state, point(toX, toY));
      const up = pointerUp(state);
      if (up.kind === "Accepted") finished = up.finished;
    }
    const { score, inside, order, stars: count, ink } = entry.expect;
    // There a tap finished a yod, which is a short stroke and not a dot.
    if (entry.case === "MC-tracing-103") {
      expect(finished).toBeNull();
      return;
    }
    expect(finished).toEqual({ score, inside, order });
    expect(stars(score, true)).toBe(count);
    expect(inkPaths(state)).toEqual(ink);
  });
});
