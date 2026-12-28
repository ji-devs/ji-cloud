// Text length limits (frontend/apps/crates/utils/src/text.rs).
//
// Owns: limitText and graphemeCount (the .graphemes(true).count() of the callers). Consumers: the word lists, instructions, find-answer questions. Cases: text.test.ts.

const graphemes = new Intl.Segmenter("en", { granularity: "grapheme" });

/** The number of extended grapheme clusters. */
export function graphemeCount(text: string): number {
  return [...graphemes.segment(text)].length;
}

/** limit_text: at most `maxLength` extended grapheme clusters. */
export function limitText(maxLength: number, text: string): string {
  let count = 0;
  for (const { index } of graphemes.segment(text)) {
    if (count === maxLength) return text.slice(0, index);
    count += 1;
  }
  return text;
}
