// The constants of the Word Puzzles module, under their Rust names.
//
// Owns: the timings and sizes of entry/module/word-puzzles/play/src/base/game/{state,dom}.rs and the suggestion limits of
// edit/src/base/suggest.rs. Consumers: module/kinds/word-puzzles.

/** Seconds before Finish appears (play/src/base/game/state.rs:13). */
export const FINISH_AFTER_SECONDS = 60;
/** How long a toast stays, in milliseconds (play/src/base/game/state.rs:15). */
export const TOAST_MS = 2_500;
/** How long a hint flashes, in milliseconds (play/src/base/game/state.rs:17). */
export const HINT_FLASH_MS = 1_500;
/** How long "Well done!" shows when the score is hidden, in milliseconds (play/src/base/game/state.rs:19). */
export const WELL_DONE_MS = 1_500;
/** One tick of the attempt's clock, in milliseconds (play/src/base/game/actions.rs:18). */
export const TICK_MS = 1_000;
/** When the crossword grid takes the focus after it appeared, in milliseconds (play/src/base/game/dom.rs:384). */
export const GRID_FOCUS_MS = 100;
/** When Play again takes the focus after the score card appeared, in milliseconds (play/src/base/game/dom.rs:606). */
export const PLAY_AGAIN_FOCUS_MS = 50;

/** The height for the grid and what is beside it, in rem: they end above the JIG player's bar. Also in game.module.css. */
export const STAGE_HEIGHT = 728;
/** How much wider than high a word search cell is on the stage, so that the grid fills the width. */
export const WS_CELL_RATIO = 1.5;
/** The widest a crossword gets on the stage, in rem: the clues have the rest. */
export const CW_WIDTH = 1099;
/** The white around the squares of a crossword, on both sides together, in rem (wp-crossword-grid.module.css). */
export const CW_PADDING = 40;
/** The largest crossword square on the stage, in rem. */
export const CW_MAX_CELL = 88;
/** Word search cell size on the score card, in rem (play/src/base/game/dom.rs:32). */
export const WS_MINI = 41;
/** Crossword square size on the score card, in rem (play/src/base/game/dom.rs:33). */
export const CW_MINI = 50;
/** The font of a Hebrew puzzle, handed down through --wp-font (play/src/base/game/dom.rs:35). */
export const HEBREW_FONT = "'Noto Sans Hebrew', 'Assistant-SemiBold', Poppins, sans-serif";
/** The stage's color on the Blank theme, without a background of the teacher's own (play/src/base/dom.rs:8). */
export const STAGE_BG = "#e7f0fe";

/** The shortest topic that gets suggestions (edit/src/base/suggest.rs:29). */
export const MIN_TOPIC_CHARS = 2;
/** The choices of "Number of words". */
export const WORD_COUNTS = [6, 8, 10, 12];
export const DEFAULT_WORD_COUNT = 8;
/** Words "Add 4 more" asks for (edit/src/base/suggest.rs:31). */
export const ADD_MORE = 4;
/** Most entries the API takes in `exclude` (edit/src/base/suggest.rs:33). */
export const MAX_EXCLUDE = 50;

/** Word search cell size on the editor's canvas for a grid of 10, in rem (edit/src/base/main/dom.rs:27). */
export const EDIT_WS_CELL = 61;
/** Crossword square size on the editor's canvas for 10 squares across, in rem (edit/src/base/main/dom.rs:29). */
export const EDIT_CW_CELL = 77;
