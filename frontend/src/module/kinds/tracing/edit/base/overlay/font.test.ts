import { expect, it } from "vitest";
import { Font, Glyph, Path } from "opentype.js";
import { parseFont, readFont, type ParsedFont } from "./font";

/** A font with these characters. An outline is "<x> <digits>" and, for a long one, that many bytes. */
function font(chars: string, { widths = {}, sizes = {} }: { widths?: Record<string, number>; sizes?: Record<string, readonly [number, number]> } = {}): ParsedFont {
  return {
    unitsPerEm: 1000,
    charToGlyph: (char) => ({
      index: chars.includes(char) ? 1 : 0,
      advanceWidth: widths[char] ?? 500,
      path: { commands: char === " " ? [] : [1] },
      getPath: (x, y, size) => ({
        toPathData: (digits) => {
          const length = sizes[char]?.[1 - digits];
          return length === undefined ? `${x} ${y} ${size} ${digits}` : "x".repeat(length);
        },
      }),
    }),
  };
}
const letters = (parsed: ParsedFont): string => readFont(parsed).glyphs.map(({ label }) => label).join("");

it("takes the script with the most letters, and Latin only when it is alone", () => {
  expect(readFont(font("abcdefABCDEFαβאבג"))).toMatchObject({ script: "Hebrew", hasBothCases: false });
  expect(readFont(font("abcXY"))).toMatchObject({ script: "Latin", hasBothCases: true });
  expect(readFont(font("123"))).toEqual({ script: "", glyphs: [], hasBothCases: false });
});

it("puts Ё after Е, capitals before small letters, and leaves the tatweel out", () => {
  expect(letters(font("ежёЕЖЁ"))).toBe("ЕЁЖеёж");
  expect(readFont(font("Жж")).glyphs.map((glyph) => glyph.case)).toEqual(["upper", "lower"]);
  expect(readFont(font("жз")).glyphs.map((glyph) => glyph.case)).toEqual([null, null]);
  expect(letters(font("فـق"))).toBe("فق");
});

it("centers a letter by its width, with the baseline at 780", () => {
  expect(readFont(font("אב", { widths: { "ב": 0 } })).glyphs.map(({ outline }) => outline)).toEqual(["325 780 700 1", "150 780 700 1"]);
});

it("drops the decimals of a large outline, and the letter when it is still too large", () => {
  const [limit, over] = [20 * 1024, 20 * 1024 + 1];
  const parsed = font("אבג", { sizes: { "א": [limit, 1], "ב": [over, limit - 1], "ג": [over, over] } });
  expect(readFont(parsed).glyphs.map(({ outline }) => outline.length)).toEqual([limit, limit - 1]);
});

/** The bytes of a font whose letters are squares of 500 units, 600 wide. */
function fontBytes(chars: string): ArrayBuffer {
  const square = new Path();
  square.moveTo(50, 0);
  square.lineTo(550, 0);
  square.lineTo(550, 500);
  square.lineTo(50, 500);
  square.close();
  const letter = (char: string): Glyph => new Glyph({ name: `u${char.codePointAt(0)}`, unicode: char.codePointAt(0) ?? 0, advanceWidth: 600, path: square });
  const glyphs = [new Glyph({ name: ".notdef", advanceWidth: 600, path: new Path() }), ...Array.from(chars, letter)];
  return new Font({ familyName: "Test", styleName: "Regular", unitsPerEm: 1000, ascender: 800, descender: -200, glyphs }).toArrayBuffer();
}

it("reads the letters and outlines of real font bytes", () => {
  const { script, glyphs, hasBothCases } = readFont(parseFont(fontBytes("abБЁбё")));
  expect([script, hasBothCases, glyphs.map(({ label }) => label).join("")]).toEqual(["Cyrillic", true, "БЁбё"]);
  // 0.7 of the font units, centered by the width of 420, standing on 780; 430.0 is how the library writes it.
  expect(new Set(glyphs.map(({ outline }) => outline))).toEqual(new Set(["M325 780L675 780L675 430.0L325 430.0Z"]));
});

it("throws for bytes that are no font, and finds no letters where no character has a glyph", () => {
  expect(() => parseFont(new TextEncoder().encode("this is no font").buffer)).toThrow();
  expect(readFont({ unitsPerEm: 1000, charToGlyph: () => undefined })).toEqual({ script: "", glyphs: [], hasBothCases: false });
});
