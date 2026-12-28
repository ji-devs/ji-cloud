// The reader on drawn pictures of the QR codes of ui/kidzone/cards. jsdom has no canvas, so one is stood in for.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { qrSvg } from "../../../ui/kidzone/cards";
import { createQrReader } from "./read-qr-code";

// Drawing and reading are nothing but work, which takes many times as long on a busy machine.
vi.setConfig({ testTimeout: 60_000 });

const drawImage = vi.fn();
const sizes: string[] = [];
let picture: Uint8ClampedArray;
let hasContext: boolean;

beforeEach(() => {
  // The clock stands still: a look goes through the whole picture, however slow the machine.
  vi.spyOn(performance, "now").mockReturnValue(0);
  drawImage.mockClear();
  sizes.length = 0;
  hasContext = true;
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (this: HTMLCanvasElement) {
    sizes.push(`${String(this.width)}x${String(this.height)}`);
    const context: unknown = hasContext ? { drawImage, getImageData: () => ({ data: picture.slice() }) } : null;
    return context as never;
  });
});
afterEach(() => vi.restoreAllMocks());

const video = (videoWidth: number, videoHeight: number): HTMLVideoElement => Object.defineProperties(document.createElement("video"), { videoWidth: { value: videoWidth }, videoHeight: { value: videoHeight } });
const white = (width: number, height: number): Uint8ClampedArray => new Uint8ClampedArray(width * height * 4).fill(255);

const CODE = 200;
/** The dots of a code in its square of 200, white border and all. */
function dotsOf(text: string): Uint8Array {
  const dots = new Uint8Array(CODE * CODE);
  for (const [, x, y, dot] of qrSvg(text).matchAll(/M(\d+) (\d+)h(\d+)/g)) for (let row = Number(y); row < Number(y) + Number(dot); row += 1) dots.fill(1, row * CODE + Number(x), row * CODE + Number(x) + Number(dot));
  return dots;
}

interface Placed {
  text: string;
  /** Its corner on the paper, and its side there. */
  x: number;
  y: number;
  side: number;
}
interface Shot {
  width: number;
  height: number;
  /** What is in the middle of the picture, pixels for a unit of paper, and the turn in degrees. */
  middle: readonly [number, number];
  scale: number;
  turn: number;
}

/** What a camera sees of codes on white paper: each pixel is the mean of nine points, in the light of a room. */
function shoot(codes: readonly Placed[], { width, height, middle, scale, turn }: Shot): Uint8ClampedArray {
  const drawn = codes.map((code) => ({ ...code, dots: dotsOf(code.text) }));
  const [cos, sin] = [Math.cos((turn * Math.PI) / 180) / scale, Math.sin((turn * Math.PI) / 180) / scale];
  const isInk = (px: number, py: number): boolean => {
    const x = middle[0] + px * cos + py * sin;
    const y = middle[1] - px * sin + py * cos;
    return drawn.some((code) => {
      const [u, v] = [Math.floor(((x - code.x) / code.side) * CODE), Math.floor(((y - code.y) / code.side) * CODE)];
      return u >= 0 && v >= 0 && u < CODE && v < CODE && code.dots[v * CODE + u] === 1;
    });
  };
  const pixels = white(width, height);
  for (let at = 0; at < width * height; at += 1) {
    let ink = 0;
    for (let point = 0; point < 9; point += 1) if (isInk((at % width) + ((point % 3) + 0.5) / 3 - width / 2, Math.floor(at / width) + (Math.floor(point / 3) + 0.5) / 3 - height / 2)) ink += 1;
    pixels.fill(215 - ink * 20, at * 4, at * 4 + 3);
  }
  return pixels;
}

const cardOf = (student: number): string => `https://sandbox.jigzi.org/kids#card=${"abcdefghijklmnopqrstuvwxyz0123456789ABCDEFG".slice(student)}${"0".repeat(student)}`;
/** A printed page: the places are those of ui/kidzone/cards-style, a card every 334 units. */
const PAGE: readonly Placed[] = [0, 1, 2, 3, 4].map((at) => ({ text: cardOf(at), x: 480, y: 186 + 334 * at, side: 132 }));

it.each(["a", "https://jigzi.org/kids/123456", "https://sandbox.jigzi.org/kids/family#00000000-0000-4000-8000-000000000001", "z".repeat(213)])("reads %s as it was drawn", (text) => {
  picture = shoot([{ text, x: 0, y: 0, side: CODE }], { width: CODE, height: CODE, middle: [CODE / 2, CODE / 2], scale: 1, turn: 0 });
  expect(createQrReader()(video(CODE, CODE))).toBe(text);
});

it("reads coloured ink by its light", () => {
  picture = shoot([{ text: "a", x: 0, y: 0, side: CODE }], { width: CODE, height: CODE, middle: [CODE / 2, CODE / 2], scale: 1, turn: 0 });
  // Pure blue: dark when every colour counts the same.
  for (let at = 0; at < picture.length; at += 4) if ((picture[at] ?? 0) < 128) picture.set([0, 0, 255], at);
  expect(createQrReader()(video(CODE, CODE))).toBe("a");
});

const LANDSCAPE = { width: 640, height: 480 };
it.each([
  ["a page of cards, straight", LANDSCAPE, 0.8, 0],
  ["a page of cards, held aslant", LANDSCAPE, 0.75, 8],
  ["a page of cards, held close", LANDSCAPE, 1.4, 6],
  ["a page of cards, on a wide camera", { width: 640, height: 360 }, 0.7, 5],
  ["a page of cards, on a phone held upright", { width: 640, height: 1138 }, 0.8, 4],
])("reads a card on %s", (_name, size, scale, turn) => {
  picture = shoot(PAGE, { ...size, middle: [546, 252 + 334 * 2], scale, turn });
  expect(PAGE.map(({ text }) => text)).toContain(createQrReader()(video(size.width, size.height)));
});

it.each([
  ["above", 0, -136],
  ["beside", 150, 0],
])("reads a card with a part of its neighbour %s in the picture", (_name, dx, dy) => {
  // The neighbour is cut by the edge: only its near half is there.
  const middle = [66 + (dx === 0 ? 0 : 150 - 320 + 66), 66 + (dy === 0 ? 0 : -136 + 240 + 50)] as const;
  picture = shoot([{ text: cardOf(1), x: 0, y: 0, side: 132 }, { text: cardOf(2), x: dx, y: dy, side: 132 }], { ...LANDSCAPE, middle, scale: 1, turn: 0 });
  expect(createQrReader()(video(640, 480))).toBe(cardOf(1));
});

it("goes on in the next picture where its time ran out", () => {
  // Every look at the clock finds a second gone: one square a picture.
  let now = 0;
  vi.spyOn(performance, "now").mockImplementation(() => (now += 1000));
  // Two cards near the middle, so that few pictures are needed: each takes real work, and a busy machine is slow.
  picture = shoot([{ text: cardOf(1), x: 0, y: 0, side: 132 }, { text: cardOf(2), x: 270, y: 0, side: 132 }], { ...LANDSCAPE, middle: [201, 66], scale: 1, turn: 0 });
  const look = createQrReader();
  let looks = 0;
  let text: string | undefined;
  while (text === undefined && looks < 100) {
    text = look(video(640, 480));
    looks += 1;
  }
  expect([cardOf(1), cardOf(2)]).toContain(text);
  expect(looks).toBeGreaterThan(1);
});

it("finds nothing in an empty picture, and does not look before there is one", () => {
  picture = white(CODE, CODE);
  const look = createQrReader();
  expect(look(video(0, 0))).toBeUndefined();
  expect(drawImage).not.toHaveBeenCalled();
  expect(look(video(CODE, CODE))).toBeUndefined();
  expect(drawImage).toHaveBeenCalledTimes(1);
  hasContext = false;
  expect(look(video(CODE, CODE))).toBeUndefined();
  expect(drawImage).toHaveBeenCalledTimes(1);
});

it("looks at a large picture 640 pixels wide, and at a small one as it is", () => {
  const look = createQrReader();
  picture = white(640, 360);
  look(video(1920, 1080));
  picture = white(320, 180);
  look(video(320, 180));
  expect(sizes).toEqual(["640x360", "320x180"]);
});
