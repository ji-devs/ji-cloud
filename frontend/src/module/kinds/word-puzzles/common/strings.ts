// The player's labels, in the language of the puzzle. (The editor stays English.)
//
// Owns: entry/module/word-puzzles/_common/src/strings.rs. Consumers: play/. Cases: common.test.ts.
import type { WordLanguage } from "../../../../contract/index";

export interface PlayerStrings {
  /** Word list heading. */
  readonly wordsToFind: string;
  /** Hint button. */
  readonly hint: string;
  /** Finish button. */
  readonly finish: string;
  /** Check button (crossword). */
  readonly check: string;
  /** Score card button. */
  readonly playAgain: string;
  /** Score card button. */
  readonly done: string;
  /** Score card title (word search). */
  readonly greatJob: string;
  /** Score card title below 70. */
  readonly niceTry: string;
  /** Score card title (crossword). */
  readonly crosswordSolved: string;
  /** Shown instead of the score card when the score is hidden. */
  readonly wellDone: string;
  /** Score card row (word search). */
  readonly wordsFound: string;
  /** Score card row (crossword). */
  readonly wordsSolved: string;
  /** Score card row. */
  readonly hintsUsed: string;
  /** Score card row. */
  readonly time: string;
  /** First-play tip (word search). */
  readonly dragTip: string;
  /** Clue list heading. */
  readonly across: string;
  /** Clue list heading. */
  readonly down: string;
  /** Toast line when the word's sound plays. */
  readonly playingSound: string;
  /** Score card line. */
  readonly savedBest: string;
  /** Score card line, before the best score. */
  readonly yourBestIs: string;
  /** Hear the instructions (button label). */
  readonly hearInstructions: string;
  /** Hear a word (button label prefix). */
  readonly hear: string;
  /** Hear the clue (button label). */
  readonly hearClue: string;
  /** Letters (in "3 Across · 7 letters"). */
  readonly letters: string;
  /** Delete letter (keyboard label). */
  readonly deleteLetter: string;
  /** Grid label. */
  readonly wordSearchGrid: string;
  /** Grid label. */
  readonly crosswordGrid: string;
  /** A square of the crossword without a letter. */
  readonly emptySquare: string;
  /** Announced when a word is found. */
  readonly found: string;
  /** Stars label: "N of 3 stars". */
  readonly stars: string;
  /** Timer label. */
  readonly timer: string;
  /** Between N and M in "N of M". */
  readonly of: string;
}

const STR_PLAYER: Readonly<Record<WordLanguage, PlayerStrings>> = {
  English: {
    wordsToFind: "Words to find",
    hint: "Hint",
    finish: "Finish",
    check: "Check",
    playAgain: "Play again",
    done: "Done",
    greatJob: "Great job!",
    niceTry: "Nice try!",
    crosswordSolved: "Crossword solved!",
    wellDone: "Well done!",
    wordsFound: "Words found",
    wordsSolved: "Words solved",
    hintsUsed: "Hints used",
    time: "Time",
    dragTip: "Drag from the first letter to the last.",
    across: "Across",
    down: "Down",
    playingSound: "Playing the word's sound",
    savedBest: "Saved as your best score",
    yourBestIs: "Your best is",
    hearInstructions: "Hear the instructions",
    hear: "Hear",
    hearClue: "Hear the clue",
    letters: "letters",
    deleteLetter: "Delete letter",
    wordSearchGrid: "Word search grid",
    crosswordGrid: "Crossword grid",
    emptySquare: "empty",
    found: "Found",
    stars: "stars",
    timer: "Timer",
    of: " of ",
  },
  Hebrew: {
    wordsToFind: "מָה לְחַפֵּשׂ?",
    hint: "רֶמֶז",
    finish: "סִיּוּם",
    check: "בְּדִיקָה",
    playAgain: "לְשַׂחֵק שׁוּב",
    done: "סִיַּמְתִּי",
    greatJob: "כׇּל הַכָּבוֹד!",
    niceTry: "נִסָּיוֹן יָפֶה!",
    crosswordSolved: "פְּתַרְתֶּם אֶת הַתַּשְׁבֵּץ!",
    wellDone: "יָפֶה מְאוֹד!",
    wordsFound: "מִלִּים שֶׁנִּמְצְאוּ",
    wordsSolved: "מִלִּים שֶׁנִּפְתְּרוּ",
    hintsUsed: "רְמָזִים",
    time: "זְמַן",
    dragTip: "גִּרְרוּ מֵהָאוֹת הָרִאשׁוֹנָה עַד הָאַחֲרוֹנָה.",
    across: "מְאֻזָּן",
    down: "מְאֻנָּךְ",
    playingSound: "מַשְׁמִיעִים אֶת הַמִּלָּה",
    savedBest: "נִשְׁמַר כַּשִּׂיא שֶׁלָּכֶם",
    yourBestIs: "הַשִּׂיא שֶׁלָּכֶם:",
    hearInstructions: "הַשְׁמָעַת הַהוֹרָאוֹת",
    hear: "הַשְׁמָעָה:",
    hearClue: "הַשְׁמָעַת הָרֶמֶז",
    letters: "אוֹתִיּוֹת",
    deleteLetter: "מְחִיקַת אוֹת",
    wordSearchGrid: "תִּפְזֹרֶת",
    crosswordGrid: "תַּשְׁבֵּץ",
    emptySquare: "רֵיק",
    found: "נִמְצָא",
    stars: "כּוֹכָבִים",
    timer: "שָׁעוֹן",
    of: " / ",
  },
};

/** player_strings */
export const playerStrings = (language: WordLanguage): PlayerStrings => STR_PLAYER[language];

/** n_of_m: "4 of 8", "4 / 8" in Hebrew. */
export const nOfM = (strings: PlayerStrings, n: number, m: number): string => `${n}${strings.of}${m}`;

/** format_time: minutes and two digits of seconds. */
export const formatTime = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
