// The shape of the built-in glyph data in glyphs/. Consumers: glyphs.ts and its data files. Cases: glyphs.test.ts.
/** One built-in glyph: "A", "א", "7", "Heart". */
export interface Glyph {
  readonly label: string;
  readonly lane_width: number;
  /** Stroke path data, in order */
  readonly strokes: readonly string[];
}

export interface GlyphSet {
  /** The set's name in its file, which is also its name in the gallery's URL. */
  readonly set: string;
  /** "ltr" or "rtl" */
  readonly direction: string;
  readonly glyphs: readonly Glyph[];
}
