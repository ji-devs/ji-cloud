//! Sample content for the editor's and player's debug routes.

use crate::{crossword, word_search};
use shared::domain::module::body::word_puzzles::{
    default_instructions, AgeBand, Clue, Content, Directions, GridSize, Mode, Origin, Topic,
    WordItem, WordLanguage,
};
use uuid::Uuid;

const ENGLISH: [(&str, &str); 8] = [
    ("Maccabee", "Jewish heroes of the Hanukkah story"),
    ("Dreidel", "A spinning top with four letters"),
    ("Menorah", "It holds the Hanukkah candles"),
    ("Shamash", "The helper candle"),
    ("Latkes", "Fried potato pancakes"),
    ("Candle", "We light one more each night"),
    ("Gelt", "Chocolate coins"),
    ("Oil", "It burned for eight days"),
];

const HEBREW: [(&str, &str); 8] = [
    ("סביבון", "מסתובב ויש עליו ארבע אותיות"),
    ("חנוכייה", "מדליקים בה את הנרות"),
    ("לביבות", "מטגנים אותן בשמן"),
    ("סופגנייה", "עגולה ויש בה ריבה"),
    ("נרות", "מוסיפים אחד בכל ערב"),
    ("שמש", "הנר שמדליק את כולם"),
    ("מכבים", "גיבורי סיפור החנוכה"),
    ("שמן", "דלק שמונה ימים"),
];

/// The sample words for a language: suggested, with suggested clues
pub fn sample_words(language: WordLanguage) -> Vec<WordItem> {
    let list = match language {
        WordLanguage::English => &ENGLISH,
        WordLanguage::Hebrew => &HEBREW,
    };
    list.iter()
        .enumerate()
        .map(|(i, (word, clue))| WordItem {
            clue: Clue {
                text: (*clue).to_string(),
                origin: Origin::Suggested,
                image: None,
                audio: None,
            },
            ..WordItem::new(Uuid::from_u128(i as u128 + 1), *word, Origin::Suggested)
        })
        .collect()
}

/// Complete sample content: the Hanukkah words with both layouts generated.
pub fn sample_content(mode: Mode, language: WordLanguage) -> Content {
    let words = sample_words(language);
    let topic_text = match language {
        WordLanguage::English => "Hanukkah",
        WordLanguage::Hebrew => "חנוכה",
    };
    let grid_words = word_search::GridWord::from_items(&words, language);
    let mut content = Content {
        mode,
        topic: Topic {
            text: topic_text.to_string(),
            age: AgeBand::Ages7To9,
            language,
        },
        word_search: word_search::generate(
            &grid_words,
            GridSize::Auto,
            &Directions::default(),
            language,
            7,
        ),
        crossword: Some(crossword::generate(&grid_words, 7)),
        words,
        ..Content::default()
    };
    content.base.instructions.text = Some(default_instructions(mode, topic_text, language));
    content
}
