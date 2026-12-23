//! The four activities made of pairs of cards, as rows with two boxes.

use futures_signals::{
    map_ref,
    signal::{Mutable, Signal, SignalExt},
};
use shared::domain::module::{
    body::{
        _groups::cards::{Card, CardContent, CardPair, Mode},
        card_quiz, flashcards, matching, memory, BodyExt, Image, ModuleAssist, ThemeId,
    },
    ModuleBody, ModuleKind,
};
use std::rc::Rc;

/// The same number as the server needs before a JIG can be shown to a teacher
pub const MIN_ROWS: usize = 2;
pub const MAX_ROWS: usize = 8;

/// What the two boxes of every row hold. An activity can't mix them.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Sides {
    WordPicture,
    Words,
    Pictures,
}

impl Sides {
    pub const ALL: [Self; 3] = [Self::WordPicture, Self::Words, Self::Pictures];

    pub fn label(self) -> &'static str {
        match self {
            Self::WordPicture => "Word and picture",
            Self::Words => "Two words",
            Self::Pictures => "Two pictures",
        }
    }

    pub fn is_picture(self, side: usize) -> bool {
        match self {
            Self::WordPicture => side == 1,
            Self::Words => false,
            Self::Pictures => true,
        }
    }

    fn mode(self) -> Mode {
        match self {
            Self::WordPicture => Mode::WordsAndImages,
            // For any two texts. The other text modes only differ in what the full studio suggests.
            Self::Words => Mode::Riddles,
            Self::Pictures => Mode::Images,
        }
    }
}

/// Keeps both a word and a picture for each box, so that nothing is lost when a student tries
/// another kind of card.
#[derive(Default)]
pub struct Row {
    pub words: [Mutable<String>; 2],
    pub pictures: [Mutable<Option<Image>>; 2],
}

impl Row {
    fn is_box_full(&self, side: usize, sides: Sides) -> impl Signal<Item = bool> {
        let picture = sides.is_picture(side);
        map_ref! {
            let word = self.words[side].signal_ref(|word| !word.trim().is_empty()),
            let image = self.pictures[side].signal_ref(|image| image.is_some()) =>
            (*word, *image)
        }
        .map(move |(word, image)| if picture { image } else { word })
    }

    pub fn is_full(self: &Rc<Self>, sides: impl Signal<Item = Sides>) -> impl Signal<Item = bool> {
        let row = Rc::clone(self);
        sides.switch(move |sides| {
            map_ref! {
                let first = row.is_box_full(0, sides),
                let second = row.is_box_full(1, sides) =>
                *first && *second
            }
        })
    }

    fn card(&self, side: usize, sides: Sides) -> Card {
        Card {
            audio: None,
            card_content: if sides.is_picture(side) {
                CardContent::Image(self.pictures[side].get_cloned())
            } else {
                CardContent::Text(self.words[side].lock_ref().trim().to_owned())
            },
        }
    }

    fn read(pair: &CardPair) -> Self {
        let row = Self::default();
        for (side, card) in [&pair.0, &pair.1].into_iter().enumerate() {
            match &card.card_content {
                CardContent::Text(word) => row.words[side].set(word.clone()),
                CardContent::Image(image) => row.pictures[side].set(image.clone()),
            }
        }
        row
    }
}

/// Runs the same code for each of the four activities, whose types are alike but separate.
macro_rules! with_cards {
    ($body:expr, $data:ident => $run:expr, _ => $other:expr) => {
        match $body {
            ModuleBody::Flashcards($data) => $run,
            ModuleBody::Matching($data) => $run,
            ModuleBody::MemoryGame($data) => $run,
            ModuleBody::CardQuiz($data) => $run,
            _ => $other,
        }
    };
}

pub fn is_card_activity(kind: ModuleKind) -> bool {
    use ModuleKind::*;
    matches!(kind, Flashcards | Matching | Memory | CardQuiz)
}

/// The cards and typed instructions of a saved activity.
pub fn read(body: &ModuleBody) -> (Sides, Vec<Rc<Row>>, String) {
    let empty = (Sides::WordPicture, Vec::new(), String::new());
    with_cards!(body, data => {
        let Some(content) = &data.content else {
            return empty;
        };
        let sides = match content.base.mode {
            Mode::WordsAndImages => Sides::WordPicture,
            Mode::Images => Sides::Pictures,
            _ => Sides::Words,
        };
        let rows = content.base.pairs.iter().map(|pair| Rc::new(Row::read(pair))).collect();
        (sides, rows, content.base.instructions.text.clone().unwrap_or_default())
    }, _ => empty)
}

/// The activity to save. Whatever this studio doesn't show stays as it was in `saved`.
pub fn write(
    kind: ModuleKind,
    saved: Option<&ModuleBody>,
    sides: Sides,
    rows: &[Rc<Row>],
    instructions: &str,
) -> Option<ModuleBody> {
    let (mode, theme) = (sides.mode(), ThemeId::Jigzi);
    let mut body = match (saved, kind) {
        (Some(saved), _) => saved.clone(),
        (None, ModuleKind::Flashcards) => {
            ModuleBody::Flashcards(flashcards::ModuleData::new_with_mode_and_theme(mode, theme))
        }
        (None, ModuleKind::Matching) => {
            ModuleBody::Matching(matching::ModuleData::new_with_mode_and_theme(mode, theme))
        }
        (None, ModuleKind::Memory) => {
            ModuleBody::MemoryGame(memory::ModuleData::new_with_mode_and_theme(mode, theme))
        }
        (None, ModuleKind::CardQuiz) => {
            ModuleBody::CardQuiz(card_quiz::ModuleData::new_with_mode_and_theme(mode, theme))
        }
        _ => return None,
    };
    with_cards!(&mut body, data => {
        let base = &mut data.content.get_or_insert_with(Default::default).base;
        base.mode = mode;
        base.pairs = rows
            .iter()
            .map(|row| CardPair(row.card(0, sides), row.card(1, sides)))
            .collect();
        base.instructions = ModuleAssist {
            text: (!instructions.is_empty()).then(|| instructions.to_owned()),
            ..base.instructions.clone()
        };
    }, _ => return None);
    Some(body)
}
