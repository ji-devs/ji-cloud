import { expect, it } from "vitest";
import { createGifReader } from "./gif-reader";

// 3x2, palette red, green, blue, black. Frame 0 fills it with red; frame 1 is blue on 2x1 at (1, 0), disposal 2; frame 2
// is one pixel of the colour that is transparent, disposal 3. Written by dev/modules/media.ts encodeGif.
const GIF = "R0lGODlhAwACAJEAAP8AAAD/AAAA/wAAACH/C05FVFNDQVBFMi4wAwEAAAAh+QQECgAAACwAAAAAAwACAAACAoRfACH5BAgFAAAALAEAAAACAAEAAAIClAoAIfkEDQUAAwAsAAAAAAEAAQAAAgJcAQA7";
const bytesOf = (text: string): Uint8Array => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
const file = bytesOf(GIF);
const NAMES: Readonly<Record<string, string>> = { "255,0,0,255": "R", "0,0,255,255": "B", "0,0,0,0": "-" };
const names = (pixels: Uint8ClampedArray): string => Array.from({ length: pixels.length / 4 }, (_, at) => NAMES[pixels.slice(at * 4, at * 4 + 4).join()] ?? "?").join("");

it("reads the size, and the place, delay and disposal of every frame", () => {
  const reader = createGifReader(file);
  expect([reader.width, reader.height]).toEqual([3, 2]);
  expect(reader.frames).toMatchObject([
    { x: 0, y: 0, width: 3, height: 2, delay: 10, disposal: 1, transparent_index: null, has_local_palette: false, interlaced: false },
    { x: 1, y: 0, width: 2, height: 1, delay: 5, disposal: 2, transparent_index: null },
    { x: 0, y: 0, width: 1, height: 1, delay: 5, disposal: 3, transparent_index: 3 },
  ]);
});

it("writes a frame over the pixels it is given, and leaves them where it is transparent", () => {
  const reader = createGifReader(file);
  const pixels = new Uint8ClampedArray(3 * 2 * 4);
  reader.decodeInto(1, pixels);
  expect(names(pixels)).toBe("-BB---");
  reader.decodeInto(0, pixels);
  expect(names(pixels)).toBe("RRRRRR");
  reader.decodeInto(1, pixels);
  reader.decodeInto(2, pixels);
  expect(names(pixels)).toBe("RBBRRR");
});

// Written by the GifWriter of the old gif-converter.js. Every palette is gray, 32 apart: the red of a pixel names its colour.
const grays = (pixels: Uint8ClampedArray): number[] => Array.from({ length: pixels.length / 4 }, (_, at) => (pixels[at * 4] ?? 0) / 32);

it("puts the rows of an interlaced frame in their places, in the colours of its own palette", () => {
  const reader = createGifReader(bytesOf("R0lGODlhAQAIAIAAAAAAAP///ywAAAAAAQAIAMIAAAAgICBAQEBgYGCAgICgoKDAwMDg4OADBggkFlMnAQA7"));
  expect(reader.frames).toMatchObject([{ interlaced: true, has_local_palette: true, palette_size: 8 }]);
  const pixels = new Uint8ClampedArray(8 * 4);
  reader.decodeInto(0, pixels);
  expect(grays(pixels)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
});

it("reads codes that grow from 3 bits as the table fills", () => {
  const reader = createGifReader(bytesOf("R0lGODlhGAAYAIEAAAAAACAgIEBAQGBgYCwAAAAAGAAYAAAClUQgYhgzIaBCQ9RwwAAmHpwkEqcoT8MdyRI50EhZHrd1mCGJK8KftapQNR6RneyS+c1AIVhJg/khggxXcXKcaVLL3JXUi6amrOHLWEHSuDemDhtGsagtojOtVba9zrh0JWR1J3OzZfPBZ+Q3Blhlh0aYxIYY8sVjIjZXJgipZvhC2aSIKQe0+YiFV6gX+gZG+kdnVlQAADs="));
  const pixels = new Uint8ClampedArray(24 * 24 * 4);
  reader.decodeInto(0, pixels);
  expect(grays(pixels)).toEqual(Array.from({ length: 24 * 24 }, (_, i) => ((i * i + (i >> 3)) % 7) % 4));
});

it.each([
  ["no GIF", new Uint8Array(20)],
  ["a cut file", file.slice(0, 60)],
  ["an empty file", new Uint8Array()],
])("refuses %s", (_name, bytes) => {
  expect(() => createGifReader(bytes)).toThrow();
});

it("refuses a frame that is not there", () => {
  expect(() => createGifReader(file).decodeInto(3, new Uint8ClampedArray(24))).toThrow();
});
