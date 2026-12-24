//! The four activities made of pairs of cards, as rows with two boxes.

mod dom;

use dominator::Dom;
use futures_signals::{
    map_ref,
    signal::{LocalBoxSignal, Mutable, Signal, SignalExt},
    signal_vec::{MutableVec, SignalVecExt},
};
use shared::domain::module::{
    body::{
        _groups::cards::{Card, CardContent, CardPair, Mode},
        card_quiz, flashcards, matching, memory, BodyExt, Image, ThemeId,
    },
    ModuleBody, ModuleKind,
};
use std::rc::Rc;

use super::{editor::Editor, voice::Voice, Studio};

/// The same number as the server needs before a JIG can be shown to a teacher
const MIN_ROWS: usize = 2;
const MAX_ROWS: usize = 8;

/// What the two boxes of every row hold. An activity can't mix them.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Sides {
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
struct Row {
    pub words: [Mutable<String>; 2],
    pub pictures: [Mutable<Option<Image>>; 2],
    /// What's heard when the card is played. Every card can do without.
    pub voices: [Rc<Voice>; 2],
}

impl Default for Row {
    fn default() -> Self {
        Self {
            words: Default::default(),
            pictures: Default::default(),
            voices: [(); 2].map(|()| Rc::new(Voice::optional(None))),
        }
    }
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
            audio: self.voices[side].audio.get_cloned(),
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
            row.voices[side].audio.set(card.audio.clone());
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

pub struct Cards {
    sides: Mutable<Sides>,
    rows: MutableVec<Rc<Row>>,
    /// How many rows were added, to move to a new one
    added: Mutable<usize>,
}

impl Cards {
    fn with(sides: Sides, mut rows: Vec<Rc<Row>>) -> Self {
        while rows.len() < MIN_ROWS {
            rows.push(Default::default());
        }
        Self {
            sides: Mutable::new(sides),
            rows: MutableVec::new_with_values(rows),
            added: Default::default(),
        }
    }

    pub fn new() -> Self {
        Self::with(Sides::WordPicture, Vec::new())
    }

    pub fn open(body: &ModuleBody) -> Option<Self> {
        with_cards!(body, data => {
            let base = &data.content.as_ref()?.base;
            let sides = match base.mode {
                Mode::WordsAndImages => Sides::WordPicture,
                Mode::Images => Sides::Pictures,
                _ => Sides::Words,
            };
            let rows = base.pairs.iter().map(|pair| Rc::new(Row::read(pair))).collect();
            Some(Self::with(sides, rows))
        }, _ => None)
    }
}

impl Editor for Cards {
    /// Every box in at least two rows has something in it.
    fn ready(&self) -> LocalBoxSignal<'static, bool> {
        let sides = self.sides.clone();
        self.rows
            .signal_vec_cloned()
            .map_signal(move |row| row.is_full(sides.signal()))
            .to_signal_map(|full| full.len() >= MIN_ROWS && full.iter().all(|full| *full))
            .boxed_local()
    }

    fn need(&self, _: bool) -> &'static str {
        "Fill every box to go on. You need at least 2 rows."
    }

    fn render(self: Rc<Self>, studio: &Rc<Studio>) -> Dom {
        self.render_rows(studio)
    }

    fn write(&self, kind: ModuleKind, saved: Option<&ModuleBody>) -> Option<ModuleBody> {
        let sides = self.sides.get();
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
            base.pairs = self
                .rows
                .lock_ref()
                .iter()
                .map(|row| CardPair(row.card(0, sides), row.card(1, sides)))
                .collect();
        }, _ => return None);
        Some(body)
    }
}
