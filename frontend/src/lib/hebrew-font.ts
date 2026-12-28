// The Hebrew font of Word Puzzles and the wheels, from the media CDN like the theme fonts. It is not in the fonts of the text editor.
//
// Owns: loadHebrewFont of elements/src/module/word-puzzles/shared.ts:34-55. Consumers: module/kinds/word-puzzles,
// module/kinds/alef-bet-wheel. Cases: word-puzzles/play/base/base.test.tsx.
import { rethrowIfCrash } from "./crash";
import { fontFileUrl } from "./themes";

let isQueued = false;

/** Once per page. Where the file is missing, the fallback fonts are used. */
export function loadHebrewFont(): void {
  if (isQueued || typeof FontFace === "undefined") return;
  isQueued = true;
  const face = new FontFace("Noto Sans Hebrew", `url(${fontFileUrl("Noto_Sans_Hebrew/NotoSansHebrew-Variable.ttf")}) format('truetype')`, {
    unicodeRange: "U+0590-05FF, U+FB1D-FB4F",
    weight: "100 900",
  });
  void loadFace(face);
}

async function loadFace(face: FontFace): Promise<void> {
  try {
    await face.load();
    document.fonts.add(face);
  } catch (error) {
    rethrowIfCrash(error);
  }
}
