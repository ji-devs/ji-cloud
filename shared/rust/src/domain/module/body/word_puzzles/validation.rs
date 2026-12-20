//! Word normalisation and validation, shared by the editor, the player and the suggestions API.
//!
//! - The *grid form* of a word removes spaces, hyphens, apostrophes and Hebrew niqqud and
//!   cantillation (U+0591–U+05C7), and uppercases English.
//! - A valid word's grid form has 3–10 letters for a word search and 2–12 for a crossword:
//!   A–Z only in English, א–ת (U+05D0–U+05EA) only in Hebrew.
//! - Hebrew final forms stay as written; when checking typed letters, a final form and its
//!   regular form count as the same letter.

use super::{Mode, WordItem, WordLanguage, MAX_WORDS, MIN_WORDS};
use std::collections::HashSet;

/// The 22 base Hebrew letters (no final forms), used as word search filler.
pub const HEBREW_BASE_LETTERS: [char; 22] = [
    'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט', 'י', 'כ', 'ל', 'מ', 'נ', 'ס', 'ע', 'פ', 'צ', 'ק',
    'ר', 'ש', 'ת',
];

/// The 26 English letters, used as word search filler.
pub const ENGLISH_LETTERS: [char; 26] = [
    'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S',
    'T', 'U', 'V', 'W', 'X', 'Y', 'Z',
];

/// Whether `c` is a Hebrew niqqud or cantillation mark (U+0591–U+05C7)
pub fn is_hebrew_mark(c: char) -> bool {
    ('\u{0591}'..='\u{05C7}').contains(&c)
}

/// Whether `c` is a Hebrew letter, final forms included (U+05D0–U+05EA)
pub fn is_hebrew_letter(c: char) -> bool {
    ('\u{05D0}'..='\u{05EA}').contains(&c)
}

/// Whether `c` is an English letter, either case
pub const fn is_english_letter(c: char) -> bool {
    c.is_ascii_alphabetic()
}

/// The regular form of a Hebrew final letter (ך→כ, ם→מ, ן→נ, ף→פ, ץ→צ); other letters as
/// they are.
pub const fn fold_final(c: char) -> char {
    match c {
        'ך' => 'כ',
        'ם' => 'מ',
        'ן' => 'נ',
        'ף' => 'פ',
        'ץ' => 'צ',
        other => other,
    }
}

/// Whether two letters count as the same when a student types them: equal, ignoring case and
/// Hebrew final forms.
pub fn same_letter(a: &str, b: &str) -> bool {
    let fold = |s: &str| -> String {
        s.chars()
            .map(|c| fold_final(c.to_ascii_uppercase()))
            .collect()
    };
    fold(a) == fold(b)
}

/// Remove Hebrew niqqud and cantillation.
pub fn strip_hebrew_marks(text: &str) -> String {
    text.chars().filter(|c| !is_hebrew_mark(*c)).collect()
}

/// Characters removed from a word before it goes into a grid (besides Hebrew marks).
fn is_ignored(c: char) -> bool {
    c.is_whitespace()
        || matches!(
            c,
            '-' | '\u{2010}'
                | '\u{2011}'
                | '\u{2013}'
                | '\''
                | '\u{2018}'
                | '\u{2019}'
                | '\u{05F3}'
        )
}

/// The grid form of a word: spaces, hyphens, apostrophes and Hebrew marks removed; English
/// uppercased.
pub fn grid_form(text: &str, language: WordLanguage) -> String {
    let stripped = text
        .chars()
        .filter(|c| !is_ignored(*c) && !is_hebrew_mark(*c));
    match language {
        WordLanguage::English => stripped.map(|c| c.to_ascii_uppercase()).collect(),
        WordLanguage::Hebrew => stripped.collect(),
    }
}

/// The grid form, one letter per entry (how layouts store cells).
pub fn grid_letters(text: &str, language: WordLanguage) -> Vec<String> {
    grid_form(text, language)
        .chars()
        .map(|c| c.to_string())
        .collect()
}

/// The fewest and most letters a word may have in a mode.
pub const fn word_length_limits(mode: Mode) -> (usize, usize) {
    match mode {
        Mode::WordSearch => (3, 10),
        Mode::Crossword => (2, 12),
    }
}

/// Limits that suit both modes (3–10), used for suggested words since the list is shared.
pub const SUGGESTION_LENGTH_LIMITS: (usize, usize) = (3, 10);

/// Why a word can't be used.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum WordError {
    /// Nothing but spaces and punctuation
    Empty,
    /// Fewer letters than the mode allows
    TooShort {
        /// fewest letters
        min: usize,
    },
    /// More letters than the mode allows
    TooLong {
        /// most letters
        max: usize,
    },
    /// Letters from the other language only
    WrongLanguage,
    /// English and Hebrew letters together
    MixedScripts,
    /// Digits, symbols or letters from other alphabets
    InvalidCharacters,
    /// Another word has the same grid form
    Duplicate,
}

impl WordError {
    /// A one-line reason for the editor.
    pub fn message(&self, language: WordLanguage) -> String {
        match self {
            Self::Empty => "Type a word".to_string(),
            Self::TooShort { min } => format!("Too short: use at least {min} letters"),
            Self::TooLong { max } => format!("Too long: use at most {max} letters"),
            Self::WrongLanguage => match language {
                WordLanguage::English => "Use English letters (A–Z)".to_string(),
                WordLanguage::Hebrew => "Use Hebrew letters (א–ת)".to_string(),
            },
            Self::MixedScripts => "Don't mix English and Hebrew letters".to_string(),
            Self::InvalidCharacters => "Use letters only".to_string(),
            Self::Duplicate => "This word is already in the list".to_string(),
        }
    }
}

/// Check one word's letters against `(min, max)` letter limits; on success, its grid form.
pub fn validate_word_with_limits(
    text: &str,
    language: WordLanguage,
    (min, max): (usize, usize),
) -> Result<String, WordError> {
    let form = grid_form(text, language);
    if form.is_empty() {
        return Err(WordError::Empty);
    }
    let has_english = form.chars().any(is_english_letter);
    let has_hebrew = form.chars().any(is_hebrew_letter);
    if has_english && has_hebrew {
        return Err(WordError::MixedScripts);
    }
    let own_letter = |c: char| match language {
        WordLanguage::English => c.is_ascii_uppercase(),
        WordLanguage::Hebrew => is_hebrew_letter(c),
    };
    if !form.chars().all(own_letter) {
        let other_only = match language {
            WordLanguage::English => form.chars().all(is_hebrew_letter),
            WordLanguage::Hebrew => form.chars().all(is_english_letter),
        };
        return Err(if other_only {
            WordError::WrongLanguage
        } else {
            WordError::InvalidCharacters
        });
    }
    let len = form.chars().count();
    if len < min {
        return Err(WordError::TooShort { min });
    }
    if len > max {
        return Err(WordError::TooLong { max });
    }
    Ok(form)
}

/// Check one word for a mode; on success, its grid form.
pub fn validate_word(text: &str, language: WordLanguage, mode: Mode) -> Result<String, WordError> {
    validate_word_with_limits(text, language, word_length_limits(mode))
}

/// The problem with each row of a list, in order: its own error, or [`WordError::Duplicate`]
/// for the second and later rows with the same grid form.
pub fn word_errors<'a>(
    texts: impl IntoIterator<Item = &'a str>,
    language: WordLanguage,
    mode: Mode,
) -> Vec<Option<WordError>> {
    let mut seen = HashSet::new();
    texts
        .into_iter()
        .map(|text| match validate_word(text, language, mode) {
            Ok(form) => {
                if seen.insert(form) {
                    None
                } else {
                    Some(WordError::Duplicate)
                }
            }
            Err(err) => Some(err),
        })
        .collect()
}

/// Why a word list can't be used.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ListError {
    /// Fewer than [`MIN_WORDS`]
    TooFew,
    /// More than [`MAX_WORDS`]
    TooMany,
    /// A row is invalid
    Word {
        /// the row
        index: usize,
        /// the problem
        error: WordError,
    },
}

/// Check a whole list for a mode: [`MIN_WORDS`]–[`MAX_WORDS`] words, each valid, no duplicates.
pub fn validate_word_list(
    words: &[WordItem],
    language: WordLanguage,
    mode: Mode,
) -> Result<(), ListError> {
    if let Some((index, error)) = word_errors(words.iter().map(|w| w.text.as_str()), language, mode)
        .into_iter()
        .enumerate()
        .find_map(|(i, e)| e.map(|e| (i, e)))
    {
        return Err(ListError::Word { index, error });
    }
    if words.len() < MIN_WORDS {
        return Err(ListError::TooFew);
    }
    if words.len() > MAX_WORDS {
        return Err(ListError::TooMany);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::module::body::word_puzzles::Origin;
    use uuid::Uuid;

    fn words(texts: &[&str]) -> Vec<WordItem> {
        texts
            .iter()
            .enumerate()
            .map(|(i, t)| WordItem::new(Uuid::from_u128(i as u128), *t, Origin::Teacher))
            .collect()
    }

    #[test]
    fn grid_form_strips_and_uppercases() {
        assert_eq!(grid_form("ice cream", WordLanguage::English), "ICECREAM");
        assert_eq!(
            grid_form("Rosh-Hashana", WordLanguage::English),
            "ROSHHASHANA"
        );
        assert_eq!(grid_form("o'clock", WordLanguage::English), "OCLOCK");
        assert_eq!(grid_form("סְבִיבוֹן", WordLanguage::Hebrew), "סביבון");
        assert_eq!(grid_form("שָׁלוֹם", WordLanguage::Hebrew), "שלום");
        assert_eq!(
            grid_letters("לְבִיבָה", WordLanguage::Hebrew),
            vec!["ל", "ב", "י", "ב", "ה"]
        );
    }

    #[test]
    fn length_depends_on_mode() {
        let en = WordLanguage::English;
        assert_eq!(
            validate_word("ox", en, Mode::WordSearch),
            Err(WordError::TooShort { min: 3 })
        );
        assert_eq!(validate_word("ox", en, Mode::Crossword), Ok("OX".into()));
        assert_eq!(
            validate_word("Maccabees!", en, Mode::WordSearch),
            Err(WordError::InvalidCharacters)
        );
        assert_eq!(
            validate_word("celebrations", en, Mode::WordSearch),
            Err(WordError::TooLong { max: 10 })
        );
        assert_eq!(
            validate_word("celebrations", en, Mode::Crossword),
            Ok("CELEBRATIONS".into())
        );
        assert_eq!(
            validate_word("celebrationss", en, Mode::Crossword),
            Err(WordError::TooLong { max: 12 })
        );
        assert_eq!(
            validate_word(" - ", en, Mode::Crossword),
            Err(WordError::Empty)
        );
    }

    #[test]
    fn scripts() {
        assert_eq!(
            validate_word("catס", WordLanguage::English, Mode::WordSearch),
            Err(WordError::MixedScripts)
        );
        assert_eq!(
            validate_word("שלום", WordLanguage::English, Mode::WordSearch),
            Err(WordError::WrongLanguage)
        );
        assert_eq!(
            validate_word("cat", WordLanguage::Hebrew, Mode::WordSearch),
            Err(WordError::WrongLanguage)
        );
        assert_eq!(
            validate_word("Ελλάδα", WordLanguage::English, Mode::WordSearch),
            Err(WordError::InvalidCharacters)
        );
        assert_eq!(
            validate_word("גֶּלְט", WordLanguage::Hebrew, Mode::WordSearch),
            Ok("גלט".into())
        );
    }

    #[test]
    fn duplicates_by_grid_form() {
        let errors = word_errors(
            ["Candle", "candle", "ice cream", "Ice-cream", "Gelt"],
            WordLanguage::English,
            Mode::WordSearch,
        );
        assert_eq!(
            errors,
            vec![
                None,
                Some(WordError::Duplicate),
                None,
                Some(WordError::Duplicate),
                None
            ]
        );
    }

    #[test]
    fn list_limits() {
        let en = WordLanguage::English;
        assert_eq!(
            validate_word_list(&words(&["cat", "dog", "owl"]), en, Mode::WordSearch),
            Err(ListError::TooFew)
        );
        assert_eq!(
            validate_word_list(&words(&["cat", "dog", "owl", "bee"]), en, Mode::WordSearch),
            Ok(())
        );
        let many: Vec<String> = ENGLISH_LETTERS[..16]
            .iter()
            .map(|c| format!("b{c}x"))
            .collect();
        let many: Vec<&str> = many.iter().map(String::as_str).collect();
        assert_eq!(
            validate_word_list(&words(&many), en, Mode::Crossword),
            Err(ListError::TooMany)
        );
        assert_eq!(
            validate_word_list(&words(&["cat", "dog", "Cat", "bee"]), en, Mode::WordSearch),
            Err(ListError::Word {
                index: 2,
                error: WordError::Duplicate
            })
        );
    }

    #[test]
    fn final_forms_match_regular_forms() {
        assert!(same_letter("ך", "כ"));
        assert!(same_letter("ם", "מ"));
        assert!(same_letter("נ", "ן"));
        assert!(same_letter("ף", "פ"));
        assert!(same_letter("צ", "ץ"));
        assert!(!same_letter("כ", "ב"));
        assert!(same_letter("a", "A"));
        assert!(!HEBREW_BASE_LETTERS.iter().any(|c| fold_final(*c) != *c));
    }
}
