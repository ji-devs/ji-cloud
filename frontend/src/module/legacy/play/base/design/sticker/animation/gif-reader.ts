// Reads a GIF and decodes its frames. The reader half of omggif, with its licence:
//
// (c) Dean McNamee <dean@gmail.com>, 2013.
//
// https://github.com/deanm/omggif
//
// Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to
// deal in the Software without restriction, including without limitation the
// rights to use, copy, modify, merge, publish, distribute, sublicense, and/or
// sell copies of the Software, and to permit persons to whom the Software is
// furnished to do so, subject to the following conditions:
//
// The above copyright notice and this permission notice shall be included in
// all copies or substantial portions of the Software.
//
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
// IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
// FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
// AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
// LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
// FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS
// IN THE SOFTWARE.
//
// The worker gets this function as text (make-worker.ts), so it uses nothing from outside itself but the globals.
// Consumers: make-worker.ts. Cases: gif-reader.test.ts.

/** A frame's place, colours and data in the file; the names are those of the worker message (contract FrameInfo). */
export interface GifFrame {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly has_local_palette: boolean;
  /** null without any palette. */
  readonly palette_offset: number | null;
  readonly palette_size: number | null;
  readonly data_offset: number;
  readonly data_length: number;
  readonly transparent_index: number | null;
  readonly interlaced: boolean;
  /** Hundredths of a second. */
  readonly delay: number;
  readonly disposal: number;
}

export interface GifReader {
  readonly width: number;
  readonly height: number;
  readonly frames: readonly GifFrame[];
  /** Writes the frame into the RGBA pixels of the whole picture; transparent pixels stay as they are. */
  decodeInto(frameIndex: number, pixels: Uint8ClampedArray): void;
}

/** A truncated or damaged file throws. */
export function createGifReader(file: Uint8Array): GifReader {
  /** "NETSCAPE2.0" */
  const NETSCAPE = [0x4e, 0x45, 0x54, 0x53, 0x43, 0x41, 0x50, 0x45, 0x32, 0x2e, 0x30];
  const CODE_TABLE_SIZE = 4096;
  /** No palette index has this value. */
  const NOT_TRANSPARENT = 256;

  let p = 0;
  // Behind the end every comparison is false, so a read there never passes for a byte.
  const at = (offset: number): number => file[offset] ?? Number.NaN;
  const byte = (): number => at(p++);
  const word = (): number => {
    const low = byte();
    return low | (byte() << 8);
  };
  const skipSubBlocks = (): void => {
    for (;;) {
      const size = byte();
      if (!(size >= 0)) throw new Error("Invalid block size");
      if (size === 0) return;
      p += size;
    }
  };

  const header = [byte(), byte(), byte(), byte(), byte(), byte()];
  const isVersionKnown = (((header[4] ?? 0) + 1) & 0xfd) === 0x38;
  if (header[0] !== 0x47 || header[1] !== 0x49 || header[2] !== 0x46 || header[3] !== 0x38 || !isVersionKnown || header[5] !== 0x61) {
    throw new Error("Invalid GIF 87a/89a header.");
  }

  const width = word();
  const height = word();
  const screenFlags = byte();
  // The background colour and the pixel aspect ratio are not used.
  p += 2;
  let globalPaletteOffset: number | null = null;
  let globalPaletteSize: number | null = null;
  if (screenFlags >> 7 !== 0) {
    globalPaletteOffset = p;
    globalPaletteSize = 1 << ((screenFlags & 0x7) + 1);
    p += globalPaletteSize * 3;
  }

  const frames: GifFrame[] = [];
  let delay = 0;
  let transparentIndex: number | null = null;
  let disposal = 0;

  const readExtension = (): void => {
    const label = byte();
    switch (label) {
      case 0xff: {
        const isNetscape = NETSCAPE.every((code, i) => at(p + 1 + i) === code) && at(p + 12) === 0x03 && at(p + 13) === 0x01 && at(p + 16) === 0;
        if (at(p) !== 0x0b || isNetscape) {
          // The loop count, which nothing uses: the player has its own rule.
          p += 17;
        } else {
          p += 12;
          skipSubBlocks();
        }
        return;
      }
      case 0xf9: {
        if (byte() !== 0x4 || at(p + 4) !== 0) throw new Error("Invalid graphics extension block.");
        const flags = byte();
        delay = word();
        const index = byte();
        transparentIndex = (flags & 1) === 0 ? null : index;
        disposal = (flags >> 2) & 0x7;
        p++;
        return;
      }
      case 0xfe:
        skipSubBlocks();
        return;
      default:
        throw new Error(`Unknown graphic control label: 0x${label.toString(16)}`);
    }
  };

  const readImage = (): void => {
    const [x, y, frameWidth, frameHeight] = [word(), word(), word(), word()];
    const flags = byte();
    const hasLocalPalette = flags >> 7 !== 0;
    let paletteOffset = globalPaletteOffset;
    let paletteSize = globalPaletteSize;
    if (hasLocalPalette) {
      paletteOffset = p;
      paletteSize = 1 << ((flags & 0x7) + 1);
      p += paletteSize * 3;
    }
    const dataOffset = p;
    // The code size.
    p++;
    skipSubBlocks();
    frames.push({
      x,
      y,
      width: frameWidth,
      height: frameHeight,
      has_local_palette: hasLocalPalette,
      palette_offset: paletteOffset,
      palette_size: paletteSize,
      data_offset: dataOffset,
      data_length: p - dataOffset,
      transparent_index: transparentIndex,
      interlaced: ((flags >> 6) & 1) !== 0,
      delay,
      disposal,
    });
  };

  while (p < file.length) {
    const block = byte();
    if (block === 0x21) readExtension();
    else if (block === 0x2c) readImage();
    else if (block === 0x3b) break;
    else throw new Error(`Unknown gif block: 0x${block.toString(16)}`);
  }

  return {
    width,
    height,
    frames,
    decodeInto: (frameIndex, pixels) => {
      const frame = frames[frameIndex];
      if (frame === undefined) throw new Error("Frame index out of range.");
      blitFrame(frame, pixels);
    },
  };

  function blitFrame(frame: GifFrame, pixels: Uint8ClampedArray): void {
    const indices = decodeLzw(frame.data_offset, frame.width * frame.height);
    const paletteOffset = frame.palette_offset ?? 0;
    const transparent = frame.transparent_index ?? NOT_TRANSPARENT;
    const stride = (width - frame.width) * 4;
    const begin = (frame.y * width + frame.x) * 4;
    const end = begin + frame.height * width * 4;
    // An interlaced picture comes in passes: every eighth row, then those between, each time closer.
    let interlaceSkip = 8;
    let rowSkip = stride + (frame.interlaced ? width * 4 * 7 : 0);
    let left = frame.width;
    let op = begin;
    for (const index of indices) {
      if (left === 0) {
        op += rowSkip;
        left = frame.width;
        if (op >= end) {
          rowSkip = stride + width * 4 * (interlaceSkip - 1);
          op = begin + width * (interlaceSkip << 1);
          interlaceSkip >>= 1;
        }
      }
      if (index !== transparent) {
        const color = paletteOffset + index * 3;
        pixels[op] = file[color] ?? 0;
        pixels[op + 1] = file[color + 1] ?? 0;
        pixels[op + 2] = file[color + 2] ?? 0;
        pixels[op + 3] = 255;
      }
      op += 4;
      left--;
    }
  }

  /** The palette indices of a frame. Data that is too short leaves zeros; data that is too long stops the decoding. */
  function decodeLzw(start: number, length: number): Uint8Array {
    const output = new Uint8Array(length);
    let p = start;
    const byte = (): number => file[p++] ?? Number.NaN;
    const minCodeSize = byte();
    const clearCode = 1 << minCodeSize;
    const endCode = clearCode + 1;
    let nextCode = endCode + 1;
    let codeSize = minCodeSize + 1;
    let codeMask = (1 << codeSize) - 1;
    // An entry is the code of its prefix in 12 bits, then its last byte in 8.
    const table = new Int32Array(CODE_TABLE_SIZE);
    const entry = (code: number): number => table[code] ?? 0;
    let bits = 0;
    let bitCount = 0;
    let blockSize = byte();
    let previous: number | null = null;
    let op = 0;

    for (;;) {
      while (bitCount < 16 && blockSize !== 0) {
        bits |= byte() << bitCount;
        bitCount += 8;
        // The size of the next block follows the last byte of this one.
        if (blockSize === 1) blockSize = byte();
        else blockSize--;
      }
      if (bitCount < codeSize) break;
      const code = bits & codeMask;
      bits >>= codeSize;
      bitCount -= codeSize;
      if (code === clearCode) {
        nextCode = endCode + 1;
        codeSize = minCodeSize + 1;
        codeMask = (1 << codeSize) - 1;
        previous = null;
        continue;
      }
      if (code === endCode) break;

      // A code that is not in the table yet is the previous text and its own first byte once more.
      const textCode: number = code < nextCode ? code : (previous ?? 0);
      const isExtended = textCode !== code;
      let textLength = 0;
      let first = textCode;
      while (first > clearCode) {
        first = entry(first) >> 8;
        textLength++;
      }
      const textEnd = op + textLength + (isExtended ? 1 : 0);
      if (textEnd > length) {
        console.log("Warning, gif stream longer than expected.");
        return output;
      }
      output[op++] = first;
      op += textLength;
      let back = op;
      if (isExtended) output[op++] = first;
      let rest = textCode;
      while (textLength-- > 0) {
        const value = entry(rest);
        output[--back] = value & 0xff;
        rest = value >> 8;
      }

      if (previous !== null && nextCode < CODE_TABLE_SIZE) {
        table[nextCode++] = (previous << 8) | first;
        if (nextCode >= codeMask + 1 && codeSize < 12) {
          codeSize++;
          codeMask = (codeMask << 1) | 1;
        }
      }
      previous = code;
    }
    if (op !== length) console.log("Warning, gif stream shorter than expected.");
    return output;
  }
}
