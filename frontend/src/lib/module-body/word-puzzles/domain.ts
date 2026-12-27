// Letters, directions, age bands, instructions and the messages of a Word Puzzles body, and a few limits.
//
// Owns: the parts of shared/rust/src/domain/module/body/word_puzzles.rs and word_puzzles/validation.rs that
// index.ts and validation.ts do not have. Consumers: module/systems/word-puzzles, module/kinds/word-puzzles, pages/kids/studio.
// Cases: domain.test.ts.
import type { AgeBand, Clue, Direction, Directions, ModuleAssist, Origin, Timer, Topic, WordItem, WordLanguage, WordPuzzlesMode } from "../../../contract/index";
import type { WordError } from "./validation";

/** Longest topic (word_puzzles.rs:27). */
export const MAX_TOPIC_CHARS = 60;
/** Longest clue (word_puzzles.rs:29). */
export const MAX_CLUE_CHARS = 80;
export const MIN_COUNTDOWN_SECONDS = 60;
export const MAX_COUNTDOWN_SECONDS = 600;
export const DEFAULT_COUNTDOWN_SECONDS = 180;

/** The 22 letters without the final forms. */
export const HEBREW_BASE_LETTERS: readonly string[] = [..."אבגדהוזחטיכלמנסעפצקרשת"];
export const ENGLISH_LETTERS: readonly string[] = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];

const FINAL_FORMS: Readonly<Record<string, string>> = { ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" };

/** fold_final: a final form as its regular letter. */
export const foldFinal = (letter: string): string => FINAL_FORMS[letter] ?? letter;

/** same_letter: ASCII case and Hebrew final forms make no difference. */
export function sameLetter(a: string, b: string): boolean {
  const fold = (text: string): string => [...text].map((letter) => foldFinal(/^[a-z]$/.test(letter) ? letter.toUpperCase() : letter)).join("");
  return fold(a) === fold(b);
}

export const isRtlLanguage = (language: WordLanguage): boolean => language === "Hebrew";
/** The language of the clues: a choice for Hebrew words only. */
export const clueLanguage = ({ language, clue_language: chosen }: Pick<Topic, "language" | "clue_language">): WordLanguage =>
  language === "Hebrew" ? (chosen ?? language) : language;
/** WordLanguage::code */
export const wordLanguageCode = (language: WordLanguage): "en" | "he" => (language === "Hebrew" ? "he" : "en");

export const AGE_BANDS: readonly AgeBand[] = ["Ages4To6", "Ages7To9", "Ages10To13"];
/** AgeBand::range_label */
export const AGE_BAND_LABEL: Readonly<Record<AgeBand, string>> = { Ages4To6: "4–6", Ages7To9: "7–9", Ages10To13: "10–13" };
/** AgeBand::as_str_id */
export const AGE_BAND_ID: Readonly<Record<AgeBand, string>> = { Ages4To6: "4-6", Ages7To9: "7-9", Ages10To13: "10-13" };
/** AgeBand::from_str_id */
export const ageBandFromId = (id: string): AgeBand | undefined => AGE_BANDS.find((band) => AGE_BAND_ID[band] === id);

export const defaultClue = (): Clue => ({ text: "", origin: "Teacher", image: null, audio: null });

/** WordItem::new */
export function newWordItem(id: string, text: string, origin: Origin): WordItem {
  return { id, text, origin, image: null, audio: null, clue: defaultClue() };
}

/** Timer::is_on */
export const isTimerOn = (timer: Timer): boolean => timer !== "Off";

const REVERSED: Readonly<Record<Direction, Direction>> = {
  Across: "AcrossBack",
  Down: "DownBack",
  DiagonalDown: "DiagonalDownBack",
  DiagonalUp: "DiagonalUpBack",
  AcrossBack: "Across",
  DownBack: "Down",
  DiagonalDownBack: "DiagonalDown",
  DiagonalUpBack: "DiagonalUp",
};
/** Direction::reversed */
export const reversedDirection = (direction: Direction): Direction => REVERSED[direction];

/** Directions::allowed: across when none of across, down and diagonal is on, so a grid can always be built. */
export function allowedDirections({ across, down, diagonal, backwards }: Directions): Direction[] {
  const forward: Direction[] = [];
  if (across || (!down && !diagonal)) forward.push("Across");
  if (down) forward.push("Down");
  if (diagonal) forward.push("DiagonalDown", "DiagonalUp");
  return backwards ? [...forward, ...forward.map(reversedDirection)] : forward;
}

const EDGE_SPACE = /^\p{White_Space}+|\p{White_Space}+$/gu;
/** str::trim, which knows other white space than String.trim. */
export const trimText = (text: string): string => text.replace(EDGE_SPACE, "");

/** The heading of the puzzle for the students: one space where an empty topic would leave two. */
export function puzzleHeading(mode: WordPuzzlesMode, topic: string, language: WordLanguage): string {
  const name = trimText(topic);
  const text = {
    English: { WordSearch: `Find the ${name} words`, Crossword: `Solve the ${name} crossword` },
    Hebrew: { WordSearch: `מִצְאוּ אֶת מִלּוֹת ${name}`, Crossword: `פִּתְרוּ אֶת תַּשְׁבֵּץ ${name}` },
  }[language][mode];
  return text.split(/\p{White_Space}+/u).filter((word) => word !== "").join(" ");
}

/**
 * The instructions without a text that only repeats the heading, as older puzzles have it. A recording stays, and
 * so does a text of the teacher's own.
 */
export function ownInstructions(instructions: ModuleAssist, mode: WordPuzzlesMode, { text: topic, language }: Topic): ModuleAssist {
  const { text } = instructions;
  return text === "" || text === puzzleHeading(mode, topic, language) ? { ...instructions, text: null } : instructions;
}

/** WordError::message */
export function wordErrorMessage(error: WordError, language: WordLanguage): string {
  switch (error.kind) {
    case "Empty":
      return "Type a word";
    case "TooShort":
      return `Too short: use at least ${error.min} letters`;
    case "TooLong":
      return `Too long: use at most ${error.max} letters`;
    case "WrongLanguage":
      return language === "English" ? "Use English letters (A–Z)" : "Use Hebrew letters (א–ת)";
    case "MixedScripts":
      return "Don't mix English and Hebrew letters";
    case "InvalidCharacters":
      return "Use letters only";
    case "Duplicate":
      return "This word is already in the list";
  }
}
