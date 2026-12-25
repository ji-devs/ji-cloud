// The pictures of the old slides on the developer page: images (PNG) and animations (GIF) built from the small
// descriptions in samples/legacy.json, so nothing binary is committed for them. Consumers: server.ts, catalog.ts.
import zlib from 'node:zlib';

/** An RGBA colour, each channel 0-255. */
export type Rgba = readonly [number, number, number, number];

/** A rectangle of one colour over a PNG's base colour (its alpha replaces the base's, so a PNG can carry alpha). */
export interface PngRect {
  x: number;
  y: number;
  width: number;
  height: number;
  color: Rgba;
}

export interface PngSpec {
  png: { width: number; height: number; color: Rgba; rects?: PngRect[] };
}

export interface GifFrameSpec {
  /** Frame rectangle inside the logical screen. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Index into the GIF's palette that fills the frame rectangle. */
  fill: number;
  /** Delay before the next frame, in hundredths of a second (GIF graphic control extension). */
  delayCs: number;
  /** GIF disposal method of the frame: 0/1 leave it, 2 restore to background, 3 restore to previous. */
  disposal: 0 | 1 | 2 | 3;
  /** Palette index the frame marks transparent (graphic control extension flag); absent: no transparency. */
  transparent?: number;
}

export interface GifSpec {
  gif: { width: number; height: number; palette: Rgba[]; background: number; frames: GifFrameSpec[] };
}

export type MediaSpec = PngSpec | GifSpec;

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = (CRC_TABLE[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'ascii');
  const body = Buffer.concat([head.subarray(4), Buffer.from(data)]);
  const tail = Buffer.alloc(4);
  tail.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([head.subarray(0, 4), body, tail]);
}

/** A PNG of one colour (8-bit RGBA), with optional rectangles of other colours painted over it in order. */
export function encodePng(width: number, height: number, color: Rgba, rects: readonly PngRect[] = []): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  const rows = Array.from({ length: height }, (_, y) => {
    const row = Buffer.alloc(1 + width * 4);
    for (let x = 0; x < width; x += 1) {
      const over = rects.findLast((r) => x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height);
      row.set(over?.color ?? color, 1 + x * 4);
    }
    return row;
  });
  const raw = Buffer.concat(rows);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), pngChunk('IHDR', header), pngChunk('IDAT', zlib.deflateSync(raw)), pngChunk('IEND', new Uint8Array())]);
}

/** GIF LZW: the image data sub-blocks of one frame's indices. */
function lzw(indices: Uint8Array, minCodeSize: number): Buffer {
  const clear = 1 << minCodeSize;
  const end = clear + 1;
  const out: number[] = [];
  let bits = 0;
  let acc = 0;
  let size = minCodeSize + 1;
  const emit = (code: number): void => {
    acc |= code << bits;
    bits += size;
    while (bits >= 8) {
      out.push(acc & 0xff);
      acc >>>= 8;
      bits -= 8;
    }
  };
  let dict = new Map<string, number>();
  let next = end + 1;
  const reset = (): void => {
    dict = new Map();
    next = end + 1;
    size = minCodeSize + 1;
  };
  emit(clear);
  let prefix = '';
  for (const index of indices) {
    const key = prefix === '' ? String(index) : `${prefix},${index}`;
    if (prefix === '' || dict.has(key)) {
      prefix = key;
      continue;
    }
    emit(prefix.includes(',') ? (dict.get(prefix) ?? 0) : Number(prefix));
    if (next < 4096) {
      dict.set(key, next);
      next += 1;
      if (next > 1 << size && size < 12) size += 1;
    } else {
      emit(clear);
      reset();
    }
    prefix = String(index);
  }
  if (prefix !== '') emit(prefix.includes(',') ? (dict.get(prefix) ?? 0) : Number(prefix));
  emit(end);
  if (bits > 0) out.push(acc & 0xff);
  const blocks: number[] = [minCodeSize];
  for (let i = 0; i < out.length; i += 255) {
    const part = out.slice(i, i + 255);
    blocks.push(part.length, ...part);
  }
  blocks.push(0);
  return Buffer.from(blocks);
}

/** An animated GIF (looping, NETSCAPE2.0) whose frames each fill their rectangle with one palette colour. */
export function encodeGif(spec: GifSpec['gif']): Buffer {
  const colorBits = Math.max(1, Math.ceil(Math.log2(Math.max(2, spec.palette.length))));
  const tableSize = 1 << colorBits;
  const parts: Buffer[] = [Buffer.from('GIF89a', 'ascii')];
  const screen = Buffer.alloc(7);
  screen.writeUInt16LE(spec.width, 0);
  screen.writeUInt16LE(spec.height, 2);
  screen[4] = 0x80 | ((colorBits - 1) << 4) | (colorBits - 1);
  screen[5] = spec.background;
  parts.push(screen);
  const table = Buffer.alloc(tableSize * 3);
  spec.palette.forEach(([r, g, b], i) => table.set([r, g, b], i * 3));
  parts.push(table);
  parts.push(Buffer.from([0x21, 0xff, 0x0b, ...Buffer.from('NETSCAPE2.0', 'ascii'), 0x03, 0x01, 0x00, 0x00, 0x00]));
  const minCodeSize = Math.max(2, colorBits);
  for (const frame of spec.frames) {
    const transparent = frame.transparent !== undefined;
    const control = Buffer.from([0x21, 0xf9, 0x04, (frame.disposal << 2) | (transparent ? 1 : 0), 0, 0, frame.transparent ?? 0, 0]);
    control.writeUInt16LE(frame.delayCs, 4);
    parts.push(control);
    const descriptor = Buffer.alloc(10);
    descriptor[0] = 0x2c;
    descriptor.writeUInt16LE(frame.x, 1);
    descriptor.writeUInt16LE(frame.y, 3);
    descriptor.writeUInt16LE(frame.width, 5);
    descriptor.writeUInt16LE(frame.height, 7);
    parts.push(descriptor);
    parts.push(lzw(new Uint8Array(frame.width * frame.height).fill(frame.fill), minCodeSize));
  }
  parts.push(Buffer.from([0x3b]));
  return Buffer.concat(parts);
}

/** The bytes and content type of a media fixture. */
export function encodeMedia(spec: MediaSpec): { body: Buffer; contentType: string } {
  if ('png' in spec) return { body: encodePng(spec.png.width, spec.png.height, spec.png.color, spec.png.rects), contentType: 'image/png' };
  return { body: encodeGif(spec.gif), contentType: 'image/gif' };
}
