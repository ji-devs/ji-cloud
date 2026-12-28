//! Types for the endpoints of Say It: what a student's recording says, and suggestions of what to
//! say.

use crate::domain::module::body::{
    say_it::{SayItPronunciation, SayItUnit},
    word_puzzles::WordLanguage,
};
use macros::make_path_parts;
use serde::{Deserialize, Serialize};

/// Largest recording of a student, in bytes. The longest one that the player makes is far smaller.
pub const MAX_RECORDING_BYTES: usize = 1024 * 1024;
/// Longest description of what to suggest, in characters
pub const MAX_DESCRIPTION_CHARS: usize = 200;
/// Most suggestions in one answer
pub const MAX_SUGGESTIONS: u8 = 10;

make_path_parts!(ListenPath => "/v1/say-it/listen");

/// The query of a student's recording.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct ListenQuery {
    /// The language that the student was asked to speak
    pub language: WordLanguage,
}

/// What a student's recording says.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct ListenResponse {
    /// The words that were heard. Empty if there were none.
    pub heard: String,
}

make_path_parts!(SuggestSayingsPath => "/v1/say-it/suggest");

/// Request for suggestions of what students could say.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct SuggestSayingsRequest {
    /// What the teacher wants, in their own words, at most 200 characters
    pub description: String,
    /// The language of the suggestions
    pub language: WordLanguage,
    /// Whether to suggest words or sentences
    pub unit: SayItUnit,
    /// The pronunciation that the transliteration follows
    pub pronunciation: SayItPronunciation,
    /// How many to suggest, 1–10
    pub count: u8,
    /// What not to suggest: what the activity has already
    #[serde(default)]
    pub exclude: Vec<String>,
}

/// Something that students could say.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct SuggestedSaying {
    /// The word or sentence. Hebrew has vowel marks.
    pub text: String,
    /// How it is said, in English letters. Empty for English.
    pub transliteration: String,
}

/// Suggestions of what students could say.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct SuggestSayingsResponse {
    /// Without duplicates; possibly fewer than asked for
    pub sayings: Vec<SuggestedSaying>,
}
