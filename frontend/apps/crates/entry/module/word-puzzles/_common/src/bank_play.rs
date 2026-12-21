//! Assess & Review JIGs: a Word Puzzles activity keeps the bank's answers that fit a word
//! puzzle, and each play builds its grid from the words dealt to it. The player, the editor's
//! sample and the tests share this.

use shared::domain::module::body::word_puzzles::{
    Content, CrosswordLayout, Directions, GridSize, Mode, WordItem, WordLanguage, WordSearchLayout,
    MAX_WORDS, MIN_CROSSWORD_ENTRIES, MIN_WORDS,
};
use uuid::Uuid;

use crate::{crossword, word_search, word_search::GridWord};

/// The grid of one play
#[derive(Clone, Debug, PartialEq)]
pub enum BankLayout {
    /// A word search
    WordSearch(WordSearchLayout),
    /// A crossword (words it couldn't place are in `unplaced`)
    Crossword(CrosswordLayout),
}

/// One play of a bank-driven activity
#[derive(Clone, Debug, PartialEq)]
pub struct BankPlay {
    /// The words played, in deal order (a word search may have dropped some to fit)
    pub words: Vec<WordItem>,
    /// The mode actually played (a crossword that places too few words becomes a word search)
    pub mode: Mode,
    /// The grid
    pub layout: BankLayout,
}

/// The words for a play: the dealt ones in deal order, or (no deal: a preview) the first
/// `questions_per_play`.
#[must_use]
pub fn words_for_play(content: &Content, deal: Option<&[Uuid]>) -> Vec<WordItem> {
    match deal {
        Some(ids) => ids
            .iter()
            .filter_map(|id| content.words.iter().find(|w| w.id == *id).cloned())
            .collect(),
        None => {
            let count = content
                .assess_review
                .as_ref()
                .map_or(MAX_WORDS, |s| s.questions_per_play as usize);
            content.words.iter().take(count).cloned().collect()
        }
    }
}

/// Build the grid for these words. A crossword that places fewer than
/// [`MIN_CROSSWORD_ENTRIES`] words is played as a word search; a word search that can't fit drops
/// its last word and tries again. `None` when nothing can be placed.
#[must_use]
pub fn build(
    words: Vec<WordItem>,
    mode: Mode,
    directions: &Directions,
    language: WordLanguage,
    seed: u32,
) -> Option<BankPlay> {
    if words.is_empty() {
        return None;
    }
    if mode == Mode::Crossword {
        let layout = crossword::generate(&GridWord::from_items(&words, language), seed);
        if layout.entries.len() >= MIN_CROSSWORD_ENTRIES {
            return Some(BankPlay {
                words,
                mode: Mode::Crossword,
                layout: BankLayout::Crossword(layout),
            });
        }
    }
    let mut words = words;
    while !words.is_empty() {
        let grid_words = GridWord::from_items(&words, language);
        if let Some(layout) =
            word_search::generate(&grid_words, GridSize::Auto, directions, language, seed)
        {
            return Some(BankPlay {
                words,
                mode: Mode::WordSearch,
                layout: BankLayout::WordSearch(layout),
            });
        }
        words.pop();
    }
    None
}

/// The play for a content and an optional deal (`(question ids, seed)`); with no deal, the
/// first words and seed 1. A stale deal (the bank changed since: fewer than [`MIN_WORDS`] of its
/// ids are still words here) plays the first words instead, so the board is never empty.
#[must_use]
pub fn for_content(content: &Content, deal: Option<(&[Uuid], u32)>) -> Option<BankPlay> {
    let mut words = words_for_play(content, deal.map(|(ids, _)| ids));
    if deal.is_some() && words.len() < MIN_WORDS {
        words = words_for_play(content, None);
    }
    build(
        words,
        content.mode,
        &content.play_settings.directions,
        content.topic.language,
        deal.map_or(1, |(_, seed)| seed),
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use shared::domain::module::body::word_puzzles::{Origin, Topic, WordPuzzlesBankSettings};

    fn word(n: u128, text: &str) -> WordItem {
        WordItem::new(Uuid::from_u128(n), text, Origin::Suggested)
    }

    fn content(words: Vec<WordItem>, mode: Mode, language: WordLanguage) -> Content {
        Content {
            mode,
            words,
            topic: Topic {
                language,
                ..Default::default()
            },
            assess_review: Some(WordPuzzlesBankSettings {
                questions_per_play: 6,
                ai_mode: Some(mode),
            }),
            ..Default::default()
        }
    }

    fn english() -> Vec<WordItem> {
        [
            "menorah", "dreidel", "latkes", "candles", "shamash", "miracle", "temple", "oil",
            "maccabee", "olive",
        ]
        .iter()
        .enumerate()
        .map(|(i, w)| word(i as u128 + 1, w))
        .collect()
    }

    #[test]
    fn deal_picks_words_in_deal_order() {
        let c = content(english(), Mode::WordSearch, WordLanguage::English);
        let ids = [Uuid::from_u128(5), Uuid::from_u128(2), Uuid::from_u128(99)];
        let words = words_for_play(&c, Some(&ids));
        assert_eq!(
            words.iter().map(|w| w.text.as_str()).collect::<Vec<_>>(),
            vec!["shamash", "dreidel"]
        );
        // no deal: the first questions_per_play words
        assert_eq!(words_for_play(&c, None).len(), 6);
    }

    #[test]
    fn word_search_and_crossword_from_a_deal() {
        let ids: Vec<Uuid> = (1..=6).map(Uuid::from_u128).collect();
        for mode in [Mode::WordSearch, Mode::Crossword] {
            let c = content(english(), mode, WordLanguage::English);
            let play = for_content(&c, Some((&ids, 42))).unwrap();
            assert_eq!(play.mode, mode);
            match &play.layout {
                BankLayout::WordSearch(layout) => {
                    assert!(layout.matches(&play.words, WordLanguage::English));
                }
                BankLayout::Crossword(layout) => {
                    assert!(layout.entries.len() >= MIN_CROSSWORD_ENTRIES);
                }
            }
            // the same seed gives the same grid
            assert_eq!(for_content(&c, Some((&ids, 42))), Some(play));
        }
    }

    #[test]
    fn crossword_falls_back_to_word_search() {
        // no two words share a letter: a crossword can place only one
        let words = vec![
            word(1, "abc"),
            word(2, "def"),
            word(3, "ghi"),
            word(4, "jkl"),
        ];
        let c = content(words, Mode::Crossword, WordLanguage::English);
        let play = for_content(&c, None).unwrap();
        assert_eq!(play.mode, Mode::WordSearch);
        assert_eq!(play.words.len(), 4);
    }

    #[test]
    fn hebrew_bank_play() {
        let words = vec![
            word(1, "חנוכה"),
            word(2, "סביבון"),
            word(3, "לביבה"),
            word(4, "שמן"),
            word(5, "נרות"),
        ];
        let ids: Vec<Uuid> = (1..=5).map(Uuid::from_u128).collect();
        for mode in [Mode::WordSearch, Mode::Crossword] {
            let c = content(words.clone(), mode, WordLanguage::Hebrew);
            let play = for_content(&c, Some((&ids, 7))).unwrap();
            assert!(!play.words.is_empty());
        }
    }

    #[test]
    fn stale_deal_plays_the_first_words() {
        let c = content(english(), Mode::WordSearch, WordLanguage::English);
        let stale = [Uuid::from_u128(999), Uuid::from_u128(2)];
        let play = for_content(&c, Some((&stale, 7))).expect("a play");
        let first: Vec<_> = c.words.iter().take(6).map(|w| w.id).collect();
        assert_eq!(play.words.iter().map(|w| w.id).collect::<Vec<_>>(), first);
    }

    #[test]
    fn word_search_drops_the_last_word_until_it_fits() {
        let mut words: Vec<_> = english().into_iter().take(5).collect();
        // longer than the largest grid: can never be placed
        words.push(word(50, "abcdefghijklmnopqrstuvwxyz"));
        let play = build(
            words.clone(),
            Mode::WordSearch,
            &Directions::default(),
            WordLanguage::English,
            3,
        )
        .expect("a play");
        assert_eq!(play.mode, Mode::WordSearch);
        assert_eq!(play.words, words[..5].to_vec());
    }
}
