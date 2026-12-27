//! Types for the Word Puzzles suggestion endpoints: words and crossword clues suggested from a
//! topic.

use crate::domain::module::body::word_puzzles::{AgeBand, WordLanguage};
use macros::make_path_parts;
use serde::{Deserialize, Serialize};

/// Fewest words one suggest-words call asks for
pub const MIN_SUGGEST_COUNT: u8 = 1;
/// Most words one suggest-words call asks for
pub const MAX_SUGGEST_COUNT: u8 = 15;
/// Most words one suggest-clues call can send
pub const MAX_CLUE_WORDS: usize = 15;

make_path_parts!(SuggestWordsPath => "/v1/word-puzzles/suggest-words");

/// Request for suggested words.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct SuggestWordsRequest {
    /// The topic, at most 60 characters
    pub topic: String,
    /// The students' age band
    pub age: AgeBand,
    /// The language of the words
    pub language: WordLanguage,
    /// How many words to suggest
    pub count: u8,
    /// Words not to suggest (the words already in the list)
    #[serde(default)]
    pub exclude: Vec<String>,
}

/// Suggested words.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct SuggestWordsResponse {
    /// The words, valid and without duplicates; possibly fewer than asked for
    pub words: Vec<String>,
}

make_path_parts!(SuggestCluesPath => "/v1/word-puzzles/suggest-clues");

/// Request for suggested crossword clues.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct SuggestCluesRequest {
    /// The topic, at most 60 characters
    pub topic: String,
    /// The students' age band
    pub age: AgeBand,
    /// The language of the words
    pub language: WordLanguage,
    /// The language to write the clues in. None: that of the words
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub clue_language: Option<WordLanguage>,
    /// The words to write clues for
    pub words: Vec<String>,
}

/// A suggested clue.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct SuggestedClue {
    /// The word, as sent
    pub word: String,
    /// The clue
    pub clue: String,
}

/// Suggested crossword clues.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct SuggestCluesResponse {
    /// One clue per word that got one
    pub clues: Vec<SuggestedClue>,
}
