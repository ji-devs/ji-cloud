// The texts of the Word Puzzles editor, which stays English.
//
// Owns: entry/module/word-puzzles/edit/src/strings.rs. Consumers: ./base.

export const STR_WORD_SEARCH = "Word search";
export const STR_CROSSWORD = "Crossword";
export const STR_GAME = "Game";
export const STR_TAB_WORDS = "Words";
export const STR_TAB_CLUES = "Clues";
export const STR_ADD_WORD = "+ Add a word";
export const STR_FINDING_WORDS = "Finding words for";
export const STR_WORDS_SUGGESTED = "words suggested";
export const STR_EDIT_HINT = "Edit, remove or add your own.";
export const STR_AGES = "ages";
export const STR_FOR = "for";
export const STR_SUGGEST_FAILED = "Couldn't get suggestions — try again";
export const STR_RATE_LIMITED = "Too many suggestions for now — try again in a few minutes.";
export const STR_REPLACE_TITLE = "Replace your words?";
export const STR_REPLACE_CONTENT = "Replace your words with suggestions for the new topic?";
export const STR_REPLACE = "Replace";
export const STR_KEEP = "Keep my words";
export const STR_SOUND_SUFFIX = "sound (plays when found)";
export const STR_PICTURE_SUFFIX = "picture";
export const STR_CLUE_PICTURE = "Picture clue for";
export const STR_CLUE_SOUND = "Spoken clue for";
export const STR_CLUES_SUGGESTED = "Clues suggested for";
export const STR_CLUES_HINT = "Click any clue to change it, or ↻ for a different one.";
export const STR_FINDING_CLUES = "Finding clues…";
export const STR_SUGGEST_ALL_CLUES = "Suggest new clues for all";
export const STR_DONT_FIT = "don't fit yet";
export const STR_WORD_DOESNT_FIT = "word doesn't fit yet";
export const STR_TRY_REARRANGE = "Try Rearrange, or they stay in the word search only.";
export const STR_TOO_FEW_PLACED = "Add words or remove long ones so at least 4 fit";
export const STR_SHUFFLE = "Shuffle grid";
export const STR_REARRANGE = "Rearrange";
export const STR_ENLARGED = "Grid enlarged to fit your words";
export const STR_WS_CAPTION = "Preview: your words are highlighted here only. Students see a plain grid.";
export const STR_WS_CAPTION_FRESH = "The grid is built from the suggested words. It updates as you change the list.";
export const STR_CW_CAPTION = "Preview with answers. Students see empty squares and the numbered clues.";
export const STR_EMPTY_CANVAS = "Type a topic to get suggested words, or add your own.";
export const STR_EMPTY_CANVAS_NO_SUGGESTIONS = "Add your own words to build the puzzle.";
export const STR_FIX_WORDS = "Fix the words marked in red to see the puzzle.";
export const STR_FILL_WORDS = "Fill in or remove the empty word to see the puzzle.";
export const STR_NO_GRID = "These words don't fit into one grid. Remove some, or let words run in more directions.";
export const STR_NO_CROSSWORD = "These words don't make a crossword. Try other words.";
export const STR_EMPTY_WORD = "Fill in or remove the empty word to continue.";
export const STR_REPLACE_CLUE_TITLE = "Replace your clue?";
export const STR_REPLACE_CLUE = "You wrote this clue yourself. A suggested clue will take its place.";
export const STR_TOO_FEW_WORDS = "Add at least 4 words.";
export const STR_TRY_IT = "Try it yourself";
export const STR_EXAMPLE_PREFIX = "Example of each direction that's on:";
export const STR_PICTURES_HINT = "Pictures and sounds next";

// Assess & Review JIGs.
export const STR_AR_CAPTION = "Example. Each play gets a new puzzle from the bank.";
export const STR_AR_EMPTY = "Too few of the bank's answers fit a word puzzle. Add some in the question bank.";
export const STR_AR_AI_PICK = "AI PICK FOR AGES";
export const STR_AR_ANSWERS = "Answers from the bank";
export const STR_AR_PER_PLAY = "Questions per play";
export const STR_AR_PER_PLAY_HELP = "Picked at random from the bank's answers that fit a word puzzle";
/** What the question bank's panel says (elements/src/module/_common/edit/widgets/assess-review/bank-panel.ts:121-123). */
export const bankPanelText = (perPlay: number, count: number): string =>
  `This activity doesn't keep its own words. Each play, ${perPlay} of the ${count} answers that fit a word puzzle land here at random. To add, fix or remove a question, edit the bank — every activity updates.`;
