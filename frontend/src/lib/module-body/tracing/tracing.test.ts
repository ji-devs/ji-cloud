// Every output of tracing-path.json and tracing-validation.json, written by the Rust these files copy
// (shared/rust/tests/contract/module_body.rs), reproduced by the copies.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { TraceItem } from "../../../contract/index";
import { DEFAULT_PASSING_SCORE, MAX_ITEMS } from "./index";
import { flatten, parsePath, type Point } from "./path";
import {
  GLYPH_BOX,
  MAX_LABEL_CHARS,
  MAX_LANE_WIDTH,
  MAX_STROKE_PATH_BYTES,
  MAX_STROKES_PER_ITEM,
  MIN_LANE_WIDTH,
  validateItem,
} from "./validation";

const read = <T>(name: string): T => JSON.parse(readFileSync(path.resolve(__dirname, `../../../contract/generated/fixtures/${name}.json`), "utf8")) as T;

/** Points are written as "x y x y ...", in the shortest form that reads back as the same f32. */
type PointsLine = string;
type Failed = { ok: false; error: unknown };

const pathFixture = read<{
  steps: number[];
  paths: {
    path: string;
    parsed: { ok: true; value: { start: PointsLine; segments: { kind: string; points: PointsLine }[]; flat: PointsLine[] } } | Failed;
  }[];
  letters: { letter: string; first: { ok: true } | Failed; later: { ok: true } | Failed }[];
}>("tracing-path");

const validationFixture = read<{
  MIN_LANE_WIDTH: number;
  MAX_LANE_WIDTH: number;
  GLYPH_BOX: number;
  MAX_ITEMS: number;
  DEFAULT_PASSING_SCORE: number;
  MAX_STROKES_PER_ITEM: number;
  MAX_LABEL_CHARS: number;
  MAX_STROKE_PATH_BYTES: number;
  items: { item: TraceItem; valid: unknown }[];
  padded: { head: string; pad: string; times: number; bytes: number; valid: unknown }[];
}>("tracing-validation");

const numbers = (line: PointsLine): number[] => line.split(" ").map((text) => Math.fround(Number(text)));
const coordinates = (points: readonly Point[]): number[] => points.flatMap(({ x, y }) => [x, y]);

describe("tracing-path.json", () => {
  it("parses and flattens every path, or refuses it for the same reason", () => {
    expect([pathFixture.paths.length, pathFixture.steps.length]).toEqual([45, 3]);
    expect(new Set(pathFixture.paths.map(({ parsed }) => parsed.ok))).toEqual(new Set([true, false]));
    for (const { path: text, parsed } of pathFixture.paths) {
      const label = JSON.stringify(text);
      const mine = parsePath(text);
      if (!parsed.ok || !mine.ok) {
        expect(mine, label).toEqual(parsed);
        continue;
      }
      expect(coordinates([mine.value.start]), label).toEqual(numbers(parsed.value.start));
      expect(mine.value.segments.map(({ kind, points }) => ({ kind, points: coordinates(points) })), label).toEqual(
        parsed.value.segments.map(({ kind, points }) => ({ kind, points: numbers(points) })),
      );
      for (const [i, step] of pathFixture.steps.entries()) {
        expect(coordinates(flatten(mine.value, step)), `${label} in steps of ${step}`).toEqual(numbers(parsed.value.flat[i] as string));
      }
    }
  });

  it("takes every letter as the Rust does, as the first and as a later command", () => {
    expect(pathFixture.letters).toHaveLength(52);
    const answer = (text: string): unknown => {
      const parsed = parsePath(text);
      return parsed.ok ? { ok: true, value: null } : parsed;
    };
    for (const { letter, first, later } of pathFixture.letters) {
      expect(answer(`${letter}1 2 3 4 5 6`), letter).toEqual(first);
      expect(answer(`M1 2 ${letter}3 4 5 6 7 8`), letter).toEqual(later);
    }
  });
});

describe("tracing-validation.json", () => {
  it("limits", () => {
    const { items: _items, padded: _padded, ...limits } = validationFixture;
    expect(limits).toMatchObject({
      MIN_LANE_WIDTH,
      MAX_LANE_WIDTH,
      GLYPH_BOX,
      MAX_ITEMS,
      DEFAULT_PASSING_SCORE,
      MAX_STROKES_PER_ITEM,
      MAX_LABEL_CHARS,
      MAX_STROKE_PATH_BYTES,
    });
  });

  it("items at and around every limit, and for every error", () => {
    expect(validationFixture.items).toHaveLength(36);
    for (const { item, valid } of validationFixture.items) expect(validateItem(item), JSON.stringify(item)).toEqual(valid);
  });

  it("the longest stroke path, in bytes", () => {
    expect(validationFixture.padded.map(({ bytes }) => bytes - MAX_STROKE_PATH_BYTES)).toEqual([0, 1, 0, 2]);
    for (const { head, pad, times, bytes, valid } of validationFixture.padded) {
      const item = { label: "A", lane_width: 160, strokes: [{ path: head + pad.repeat(times) }] };
      expect(validateItem(item), `${bytes} bytes`).toEqual(valid);
    }
  });
});
