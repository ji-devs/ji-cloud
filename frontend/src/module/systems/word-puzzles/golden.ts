// The grids the Rust generators give for fixed seeds, for the tests.
//
// Owns: test data only, recorded from entry/module/word-puzzles/_common. Consumers: ./word-puzzles.test.ts. Cases: none of its own.
import type { Direction, WordItem, WordLanguage } from "../../../contract/index";
import { newWordItem } from "../../../lib/module-body/word-puzzles/domain";

export const GOLDEN: {
  readonly wordSearches: { language: WordLanguage; seed: number; size: number; rows: string; placements: [number, number, Direction][] }[];
  readonly firstFourWords: { seed: number; size: number; rows: string };
  readonly crosswords: { language: WordLanguage; seed: number; rows: number; cols: number; entries: [number, string, boolean, number, number][] }[];
} = {
  wordSearches: [
    { language: "English", seed: 7, size: 11, rows: "FZEOILATKES NBBYBYYDWVM TUJXPSHREYE WQKJCWIDMCN VYVWCXWRSAO MACCABEEHNR QFUDZTYGADA XMRHLMNGMLH VUREDDFZAEV KIGIRICKSPO DREIDELMHZB", placements: [[5, 0, "Across"], [10, 0, "Across"], [1, 10, "Down"], [4, 8, "Down"], [0, 5, "Across"], [3, 9, "Down"], [9, 2, "DiagonalUp"], [0, 3, "Across"]] },
    { language: "English", seed: 1, size: 11, rows: "MMDWMIVJOFJ ISMRDWHESHL OKHMERBIEYA BKXABITTHLT ZRMCMGDGOCK TECCUAMEZEE EEAAVXSTLDS GJNBIMZHMPP EODEDPPYYTP LDLEEZJSUVC TMENORAHOIL", placements: [[2, 3, "Down"], [0, 2, "DiagonalDown"], [10, 1, "Across"], [1, 1, "DiagonalDown"], [1, 10, "Down"], [5, 2, "Down"], [7, 0, "Down"], [10, 8, "Across"]] },
    { language: "Hebrew", seed: 7, size: 10, rows: "דטסחלביבות זקחוצשכזצק תסענפמרגשז צבעגוגכלמצ איארתכנבןע סבאבטביייצ נוששמצעיים רןעממרחלהה וישהמששקגת תגבנלנכצשש", placements: [[2, 1, "Down"], [1, 2, "DiagonalDown"], [0, 4, "Across"], [0, 2, "DiagonalDown"], [6, 0, "Down"], [6, 3, "DiagonalDown"], [2, 5, "DiagonalDown"], [2, 8, "Down"]] },
  ],
  firstFourWords: { seed: 1, size: 10, rows: "WTMRBTMNJV ZJARFUEUQA CSCGMNNDBF YHCVHVONXD XAAHPBRMGQ MMBTOMAGLB SAEDISHGIT QSEQEBATBK EHJXENWITO HDREIDELMR" },
  crosswords: [
    { language: "English", seed: 7, rows: 7, cols: 12, entries: [[1, "Menorah", false, 0, 1], [2, "Dreidel", false, 0, 10], [3, "Gelt", true, 1, 0], [4, "Latkes", false, 1, 5], [5, "Candle", false, 1, 8], [6, "Maccabee", true, 2, 4], [7, "Oil", true, 3, 1], [8, "Shamash", true, 6, 0]] },
    { language: "Hebrew", seed: 7, rows: 8, cols: 11, entries: [[1, "שמש", true, 0, 0], [2, "מכבים", false, 0, 1], [3, "שמן", false, 0, 5], [4, "לביבות", false, 1, 3], [5, "חנוכייה", false, 1, 7], [6, "סביבון", true, 2, 0], [7, "נרות", true, 2, 7], [8, "סופגנייה", true, 5, 2]] },
  ],
};

const WORDS: Readonly<Record<WordLanguage, readonly string[]>> = {
  English: ["Maccabee", "Dreidel", "Menorah", "Shamash", "Latkes", "Candle", "Gelt", "Oil"],
  Hebrew: ["סביבון", "חנוכייה", "לביבות", "סופגנייה", "נרות", "שמש", "מכבים", "שמן"],
};

/** The words of the grids, in the order of their placements. */
export const goldenWords = (language: WordLanguage): WordItem[] => WORDS[language].map((text, i) => newWordItem(`00000000-0000-0000-0000-00000000000${i + 1}`, text, "Suggested"));
