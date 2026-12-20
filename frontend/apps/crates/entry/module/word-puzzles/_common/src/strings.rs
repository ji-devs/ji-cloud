//! The player's labels, in the puzzle's language. (The editor stays English.)

use shared::domain::module::body::word_puzzles::WordLanguage;

/// The player's labels in one language
#[derive(Debug, Clone, Copy)]
pub struct PlayerStrings {
    /// Word list heading
    pub words_to_find: &'static str,
    /// Hint button
    pub hint: &'static str,
    /// Finish button
    pub finish: &'static str,
    /// Check button (crossword)
    pub check: &'static str,
    /// Score card button
    pub play_again: &'static str,
    /// Score card button
    pub done: &'static str,
    /// Score card title (word search)
    pub great_job: &'static str,
    /// Score card title below 70
    pub nice_try: &'static str,
    /// Score card title (crossword)
    pub crossword_solved: &'static str,
    /// Shown instead of the score card when the score is hidden
    pub well_done: &'static str,
    /// Score card row (word search)
    pub words_found: &'static str,
    /// Score card row (crossword)
    pub words_solved: &'static str,
    /// Score card row
    pub hints_used: &'static str,
    /// Score card row
    pub time: &'static str,
    /// First-play tip (word search)
    pub drag_tip: &'static str,
    /// Clue list heading
    pub across: &'static str,
    /// Clue list heading
    pub down: &'static str,
    /// Toast line when the word's sound plays
    pub playing_sound: &'static str,
    /// Score card line
    pub saved_best: &'static str,
    /// Score card line, before the best score
    pub your_best_is: &'static str,
    /// Hear the instructions (button label)
    pub hear_instructions: &'static str,
    /// Hear a word (button label prefix)
    pub hear: &'static str,
    /// Hear the clue (button label)
    pub hear_clue: &'static str,
    /// Letters (in "3 Across · 7 letters")
    pub letters: &'static str,
    /// Delete letter (keyboard label)
    pub delete_letter: &'static str,
    /// Grid label
    pub word_search_grid: &'static str,
    /// Grid label
    pub crossword_grid: &'static str,
    /// Announced when a word is found
    pub found: &'static str,
    /// Stars label: "N of 3 stars"
    pub stars: &'static str,
    /// Timer label
    pub timer: &'static str,
    /// Between N and M in "N of M"
    pub of: &'static str,
}

const ENGLISH: PlayerStrings = PlayerStrings {
    words_to_find: "Words to find",
    hint: "Hint",
    finish: "Finish",
    check: "Check",
    play_again: "Play again",
    done: "Done",
    great_job: "Great job!",
    nice_try: "Nice try!",
    crossword_solved: "Crossword solved!",
    well_done: "Well done!",
    words_found: "Words found",
    words_solved: "Words solved",
    hints_used: "Hints used",
    time: "Time",
    drag_tip: "Drag from the first letter to the last.",
    across: "Across",
    down: "Down",
    playing_sound: "Playing the word's sound",
    saved_best: "Saved as your best score",
    your_best_is: "Your best is",
    hear_instructions: "Hear the instructions",
    hear: "Hear",
    hear_clue: "Hear the clue",
    letters: "letters",
    delete_letter: "Delete letter",
    word_search_grid: "Word search grid",
    crossword_grid: "Crossword grid",
    found: "Found",
    stars: "stars",
    timer: "Timer",
    of: " of ",
};

const HEBREW: PlayerStrings = PlayerStrings {
    words_to_find: "מָה לְחַפֵּשׂ?",
    hint: "רֶמֶז",
    finish: "סִיּוּם",
    check: "בְּדִיקָה",
    play_again: "לְשַׂחֵק שׁוּב",
    done: "סִיַּמְתִּי",
    great_job: "כׇּל הַכָּבוֹד!",
    nice_try: "נִסָּיוֹן יָפֶה!",
    crossword_solved: "פְּתַרְתֶּם אֶת הַתַּשְׁבֵּץ!",
    well_done: "יָפֶה מְאוֹד!",
    words_found: "מִלִּים שֶׁנִּמְצְאוּ",
    words_solved: "מִלִּים שֶׁנִּפְתְּרוּ",
    hints_used: "רְמָזִים",
    time: "זְמַן",
    drag_tip: "גִּרְרוּ מֵהָאוֹת הָרִאשׁוֹנָה עַד הָאַחֲרוֹנָה.",
    across: "מְאֻזָּן",
    down: "מְאֻנָּךְ",
    playing_sound: "מַשְׁמִיעִים אֶת הַמִּלָּה",
    saved_best: "נִשְׁמַר כַּשִּׂיא שֶׁלָּכֶם",
    your_best_is: "הַשִּׂיא שֶׁלָּכֶם:",
    hear_instructions: "הַשְׁמָעַת הַהוֹרָאוֹת",
    hear: "הַשְׁמָעָה:",
    hear_clue: "הַשְׁמָעַת הָרֶמֶז",
    letters: "אוֹתִיּוֹת",
    delete_letter: "מְחִיקַת אוֹת",
    word_search_grid: "תִּפְזֹרֶת",
    crossword_grid: "תַּשְׁבֵּץ",
    found: "נִמְצָא",
    stars: "כּוֹכָבִים",
    timer: "שָׁעוֹן",
    of: " / ",
};

/// The labels for a language
pub fn player_strings(language: WordLanguage) -> &'static PlayerStrings {
    match language {
        WordLanguage::English => &ENGLISH,
        WordLanguage::Hebrew => &HEBREW,
    }
}

impl PlayerStrings {
    /// "N of M" ("N / M" in Hebrew)
    pub fn n_of_m(&self, n: usize, m: usize) -> String {
        format!("{n}{}{m}", self.of)
    }
}

/// `mm:ss`
pub fn format_time(seconds: u32) -> String {
    format!("{}:{:02}", seconds / 60, seconds % 60)
}
