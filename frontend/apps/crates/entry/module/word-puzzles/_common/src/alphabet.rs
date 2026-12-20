//! Filler letters, on-screen keyboards and letter tiles.

use crate::rng::Rng;
use shared::domain::module::body::word_puzzles::{
    fold_final, WordLanguage, ENGLISH_LETTERS, HEBREW_BASE_LETTERS,
};

/// The letters used as word search filler: A–Z, or the 22 base Hebrew letters (never final
/// forms).
pub fn filler_letters(language: WordLanguage) -> &'static [char] {
    match language {
        WordLanguage::English => &ENGLISH_LETTERS,
        WordLanguage::Hebrew => &HEBREW_BASE_LETTERS,
    }
}

/// The on-screen keyboard rows, in reading order (the Hebrew rows are laid out right to left).
pub fn keyboard_rows(language: WordLanguage) -> Vec<Vec<&'static str>> {
    match language {
        WordLanguage::English => vec![
            vec!["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
            vec!["A", "S", "D", "F", "G", "H", "J", "K", "L"],
            vec!["Z", "X", "C", "V", "B", "N", "M"],
        ],
        WordLanguage::Hebrew => vec![
            vec!["ק", "ר", "א", "ט", "ו", "ן", "ם", "פ"],
            vec!["ש", "ד", "ג", "כ", "ע", "י", "ח", "ל", "ך", "ף"],
            vec!["ז", "ס", "ב", "ה", "נ", "מ", "צ", "ת", "ץ"],
        ],
    }
}

/// A typed key as a grid letter: uppercase in English; `None` for keys that aren't letters of
/// the language.
pub fn normalize_key(key: &str, language: WordLanguage) -> Option<String> {
    let mut chars = key.chars();
    let c = chars.next()?;
    if chars.next().is_some() {
        return None;
    }
    match language {
        WordLanguage::English if c.is_ascii_alphabetic() => {
            Some(c.to_ascii_uppercase().to_string())
        }
        WordLanguage::Hebrew if ('\u{05D0}'..='\u{05EA}').contains(&c) => Some(c.to_string()),
        _ => None,
    }
}

/// Letter tiles for a word: its letters shuffled, plus 2 random decoys that are not in the
/// word.
pub fn letter_tiles(letters: &[String], language: WordLanguage, seed: u32) -> Vec<String> {
    let mut rng = Rng::new(seed);
    let mut tiles: Vec<String> = letters.to_vec();
    let in_word = |c: char| {
        letters
            .iter()
            .any(|l| l.chars().next().map(fold_final) == Some(fold_final(c)))
    };
    let candidates: Vec<char> = filler_letters(language)
        .iter()
        .copied()
        .filter(|c| !in_word(*c))
        .collect();
    for _ in 0..2 {
        if let Some(c) = rng.pick(&candidates) {
            tiles.push(c.to_string());
        }
    }
    rng.shuffle(&mut tiles);
    tiles
}
