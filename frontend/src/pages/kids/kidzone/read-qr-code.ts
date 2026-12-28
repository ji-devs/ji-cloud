// Reads a QR code from a video's current picture (frontend/apps/crates/entry/kids/src/kidzone/scan.rs:163-202). Nothing
// leaves the device.
//
// Owns: createQrReader, and the package jsqr, which stands for the crate rqrr. Consumer: scanner.
// rqrr finds every code in a picture and takes the first it can read. jsQR looks for one code, and reads none when parts
// of a second one are in view, as with a page of five cards. So a picture that gives nothing is read again in squares
// that overlap, from its middle outwards. With several codes in view the one that is read may differ from rqrr's.
// Cases: read-qr-code.test.ts.
import jsQR from "jsqr";
import { index, rethrowIfCrash } from "../../../lib/crash";

/** Pictures are read at about this width: enough for a card held at arm's length. */
const WIDTH = 640;

/** The sides of the squares, in parts of the picture's shorter side. */
const SQUARES = [0.8, 0.6, 0.42];
/** How far apart squares of a size are at most, in parts of their side. */
const STEP = 0.34;
/** After this long the page gets its turn; the next picture is searched from the next square on. */
const SEARCH_MS = 80;

interface Picture {
  /** Grey, as RGBA. */
  readonly pixels: Uint8ClampedArray;
  readonly width: number;
  readonly height: number;
}

interface Square {
  readonly x: number;
  readonly y: number;
  readonly side: number;
}

/** The text of a QR code in the video's picture; undefined when none is found. */
export type QrReader = (video: HTMLVideoElement) => string | undefined;

export function createQrReader(): QrReader {
  const canvas = document.createElement("canvas");
  let squares: readonly Square[] = [];
  let squaresOf = "";
  let next = 0;
  return (video) => {
    const picture = pictureOf(video, canvas);
    if (picture === undefined) return undefined;
    const { width, height } = picture;
    const started = performance.now();
    const whole = read(picture);
    if (whole !== undefined) return whole;
    if (squaresOf !== `${width}x${height}`) {
      squaresOf = `${width}x${height}`;
      squares = squaresIn(width, height);
      next = 0;
    }
    for (let count = 0; count < squares.length; count += 1) {
      const text = read(cut(picture, index(squares, next)));
      next = (next + 1) % squares.length;
      if (text !== undefined) return text;
      if (performance.now() - started > SEARCH_MS) return undefined;
    }
    return undefined;
  };
}

function pictureOf(video: HTMLVideoElement, canvas: HTMLCanvasElement): Picture | undefined {
  const { videoWidth, videoHeight } = video;
  if (videoWidth === 0 || videoHeight === 0) return undefined;
  const scale = Math.min(WIDTH / videoWidth, 1);
  const width = Math.trunc(videoWidth * scale);
  const height = Math.trunc(videoHeight * scale);
  canvas.width = width;
  canvas.height = height;
  let pixels: Uint8ClampedArray;
  try {
    const context = canvas.getContext("2d");
    if (context === null) return undefined;
    context.drawImage(video, 0, 0, width, height);
    pixels = context.getImageData(0, 0, width, height).data;
  } catch (error) {
    rethrowIfCrash(error);
    return undefined;
  }
  toGrey(pixels);
  return { pixels, width, height };
}

/** Every colour counts the same (scan.rs:191-195). */
function toGrey(pixels: Uint8ClampedArray): void {
  for (let at = 0; at < pixels.length; at += 4) {
    const grey = Math.floor(((pixels[at] ?? 0) + (pixels[at + 1] ?? 0) + (pixels[at + 2] ?? 0)) / 3);
    pixels.fill(grey, at, at + 3);
  }
}

function read({ pixels, width, height }: Picture): string | undefined {
  const text = jsQR(pixels, width, height, { inversionAttempts: "dontInvert" })?.data;
  // Empty for a code whose bytes are no text, which rqrr passes over.
  return text === "" ? undefined : text;
}

/** Where squares of this side start, from edge to edge. */
function startsOf(length: number, side: number): number[] {
  const steps = Math.ceil((length - side) / (side * STEP));
  return Array.from({ length: steps + 1 }, (_, at) => (steps === 0 ? 0 : Math.round(((length - side) * at) / steps)));
}

/** The squares to look at, the nearest to the middle first: that is where the student holds the card. */
function squaresIn(width: number, height: number): Square[] {
  const fromMiddle = ({ x, y, side }: Square): number => Math.hypot(x + (side - width) / 2, y + (side - height) / 2);
  return SQUARES.flatMap((part) => {
    const side = Math.trunc(Math.min(width, height) * part);
    // A few dots across hold no code.
    if (side < 21) return [];
    return startsOf(height, side).flatMap((y) => startsOf(width, side).map((x) => ({ x, y, side })));
  }).toSorted((a, b) => fromMiddle(a) - fromMiddle(b));
}

function cut({ pixels, width }: Picture, { x, y, side }: Square): Picture {
  const part = new Uint8ClampedArray(side * side * 4);
  for (let row = 0; row < side; row += 1) {
    const from = ((y + row) * width + x) * 4;
    part.set(pixels.subarray(from, from + side * 4), row * side * 4);
  }
  return { pixels: part, width: side, height: side };
}
