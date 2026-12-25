import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import { qrCodeSvg } from "./qr-code";

// Pictures that a decoder (macOS CIDetector) read back as the text, with error correction H and this version.
function dots(svg: string, size: number, dot: number, margin: number): string[] {
  const rows = Array.from({ length: size }, () => Array.from({ length: size }, () => "."));
  for (const [, x, y] of svg.matchAll(/M(\d+) (\d+)h/g)) {
    const row = rows[(Number(y) - margin) / dot];
    if (row === undefined) throw new Error("a dot outside the picture");
    row[(Number(x) - margin) / dot] = "#";
  }
  return rows.map((row) => row.join(""));
}

it("draws the code of a text in whole pixels", () => {
  const svg = qrCodeSvg("a", 200);
  expect(svg).toContain('<svg width="200" height="200" shape-rendering="crispEdges"');
  expect(dots(svg, 21, 8, 16)).toMatchInlineSnapshot(`
    [
      "#######..#..#.#######",
      "#.....#...##..#.....#",
      "#.###.#.#..##.#.###.#",
      "#.###.#.##....#.###.#",
      "#.###.#..###..#.###.#",
      "#.....#...###.#.....#",
      "#######.#.#.#.#######",
      ".........####........",
      "...##.##.#.#.....##..",
      "##..##..#.###.####..#",
      ".###.##.#.#....#.#..#",
      ".#..##.#.....####..#.",
      "#..######..#.########",
      "........####.##...##.",
      "#######.###......##..",
      "#.....#.....#.....###",
      "#.###.#.#.##..#.#.#.#",
      "#.###.#.##....###....",
      "#.###.#..##....###.##",
      "#.....#..###.#.#.#.##",
      "#######..#..#..##.#..",
    ]
  `);
});

it("draws a student's address in version 4", () => {
  expect(dots(qrCodeSvg("https://jigzi.org/kids/001234", 200), 33, 5, 17)).toMatchInlineSnapshot(`
    [
      "#######..#.#.#...###..#.#.#######",
      "#.....#.......##..#.###.#.#.....#",
      "#.###.#.#..#.###...#.#.##.#.###.#",
      "#.###.#.#...###.#.##.#.##.#.###.#",
      "#.###.#..##.##..#.#..###..#.###.#",
      "#.....#....#..#..####.#.#.#.....#",
      "#######.#.#.#.#.#.#.#.#.#.#######",
      "..........#..#...##....#.........",
      "...##.##.....#..#.##..##.....##..",
      "##...#..###..#...#.##..###.###...",
      ".#...##..#..###.#....#.#...#...##",
      "..#..#...###..#...#.#.....###.#.#",
      "#....###...#..#....####.#.####.#.",
      ".......##.......##.#####.#....##.",
      "...##.###..#...#..##....#..##....",
      "#.##...#....###..#.....#..###.###",
      ".#.#####.##..#.##.#......####..#.",
      "##.###.##..##.#..##.#.#.######.##",
      ".##.####.#.#.###....#.##....#####",
      "#..##..###.##.##.#.#...###..###.#",
      "###.#.#..#...#.#.#.#......#..#.#.",
      "#.#.##.#.#...###......#.#.###....",
      "#..#####.##.###.....##.#..#.#.#.#",
      "#.#....####..####.#...###..##.###",
      "##.##.#...#.#...#.###.########..#",
      "........#####.#..###.##.#...#..#.",
      "#######.#...#.###.#.#..##.#.##...",
      "#.....#..###.##########.#...####.",
      "#.###.#.#..#.#...#.#.#########.#.",
      "#.###.#.##...####..#.##..#.#.###.",
      "#.###.#..#..#.##.###..###...#..##",
      "#.....#....#.##.#...##...#....###",
      "#######..#####....#.##..#...##...",
    ]
  `);
});

it("takes up to 119 bytes", () => {
  expect(qrCodeSvg("z".repeat(119), 200)).toContain("<path");
  expect(() => qrCodeSvg("z".repeat(120), 200)).toThrow("too long");
});

/** The correction level that a code names in the row under its first finder, as its two bits without their mask. */
function levelOf(svg: string, size: number): string {
  const dot = Math.floor(200 / (size + 2));
  const row = dots(svg, size, dot, Math.floor((200 - dot * size) / 2))[8] ?? "";
  return { "##": "L", "#.": "M", ".#": "Q", "..": "H" }[row.slice(0, 2)] ?? "";
}

it.each([
  [7, 21, "H"],
  [8, 21, "Q"],
  [11, 21, "Q"],
  [12, 21, "M"],
  [14, 21, "M"],
  [15, 25, "Q"],
])("raises the medium correction of %i bytes as far as %i dots allow, to %s", (length, size, level) => {
  expect(levelOf(qrCodeSvg("z".repeat(length), 200, "medium"), size)).toBe(level);
});

it("draws the same whichever correction was asked for when the highest fits", () => {
  expect(qrCodeSvg("a", 200, "medium")).toBe(qrCodeSvg("a", 200, "high"));
  expect(qrCodeSvg("z".repeat(12), 200, "medium")).not.toBe(qrCodeSvg("z".repeat(12), 200, "high"));
});

it("takes up to 213 bytes with the medium correction", () => {
  expect(qrCodeSvg("z".repeat(213), 200, "medium")).toContain("<path");
  expect(() => qrCodeSvg("z".repeat(214), 200, "medium")).toThrow("too long");
});

it("draws the same path as the old build, with the medium correction", () => {
  // The hash of the path in the window "Show your family" of the old KidZone (qrcode-generator 4.1.9), read from its page.
  const svg = qrCodeSvg("http://localhost:4211/kids/family#00000000-0000-4000-8000-000000000050", 200, "medium");
  const path = / d="([^"]*)"/.exec(svg)?.[1] ?? "";
  expect(createHash("sha256").update(path).digest("hex")).toBe("dffbc480e832428a296d5cc4793580aa37244c0a4f3860338b615dd179fb6339");
});
