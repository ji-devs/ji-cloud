// What the card editors and the card players share about one card: its side and the size of its text.
//
// Owns: components/src/module/_groups/cards/lookup.rs, and the Size enum it reads
// (components/src/module/_groups/cards/play/card/dom/common.rs:11), which lives here so that edit and play need not import
// each other.
// Consumers: groups/cards/edit, groups/cards/play and the four card kinds.
// Cases: lookup.test.ts.

export type Side = "left" | "right";

/** Side::negate (lookup.rs:20). */
export function negateSide(side: Side): Side {
  return side === "left" ? "right" : "left";
}

/** The card sizes of the players (Size). */
export type Size = "Flashcards" | "QuizTarget" | "QuizOption" | "Matching" | "Memory";

// rem, for the shortest and the longest text (lookup.rs:3-4).
const FONT_SIZE_RANGE = [200, 60] as const;
const TEXT_LENGTH_RANGE = [1, 10] as const;

/** The size of a card's text in the editor, in rem (lookup.rs:42). */
const EDITOR_FONT_SIZE = 40;

const SIZE_SCALE: Readonly<Record<Size, number>> = {
  Flashcards: 1,
  QuizTarget: 0.8,
  Matching: 0.45,
  QuizOption: 0.45,
  Memory: 0.3,
};

const f32 = Math.fround;

/**
 * long_text_scale (lookup.rs:31): how much long text shrinks so that it stays on the card. Measured on the real cards
 * with every theme's font, in English and Hebrew: text up to 80 characters fits. Memory's text never shrinks.
 */
function longTextScale(length: number, size: Size): number {
  switch (size) {
    case "Flashcards":
      return length >= 56 ? 0.7 : length >= 31 ? 0.85 : 1;
    case "QuizTarget":
    case "Matching":
    case "QuizOption":
      return length >= 46 ? 0.85 : 1;
    case "Memory":
      return 1;
  }
}

/**
 * The font size of card text, as a CSS length: shorter text is larger, and long text shrinks once more. `longest` is
 * the grapheme count of the longest text of the module; `size` null is the editor's fixed size. The arithmetic is
 * single precision, as in get_card_font_size (lookup.rs:40).
 */
export function getCardFontSize(longest: number, size: Size | null): string {
  if (size === null) return `${EDITOR_FONT_SIZE.toFixed(2)}rem`;
  const sizeScale = f32(SIZE_SCALE[size]);
  const from = f32(FONT_SIZE_RANGE[0] * sizeScale);
  const to = f32(FONT_SIZE_RANGE[1] * sizeScale);
  const scale = f32(f32(to - from) / (TEXT_LENGTH_RANGE[1] - TEXT_LENGTH_RANGE[0]));
  const capped = Math.min(TEXT_LENGTH_RANGE[1], Math.max(TEXT_LENGTH_RANGE[0], longest)) - TEXT_LENGTH_RANGE[0];
  const fontSize = f32(f32(capped * scale) + from);
  return `${f32(fontSize * f32(longTextScale(longest, size))).toFixed(2)}rem`;
}
