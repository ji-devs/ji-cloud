//! What every kind of activity needs in the studio.

use std::rc::Rc;

use dominator::Dom;
use futures_signals::signal::LocalBoxSignal;
use shared::domain::{
    class::ClassAgeRange,
    module::{body::ModuleAssist, ModuleBody, ModuleKind},
};

use super::{
    cards::{self, Cards},
    drag::Drag,
    places::{Asks, Places},
    poster::Poster,
    puzzle::Puzzle,
    tracing::Tracing,
    Studio,
};

/// Makes one kind of activity.
pub trait Editor {
    /// Everything that's needed is there.
    fn ready(&self) -> LocalBoxSignal<'static, bool>;

    /// What to say when it isn't. Young students can't type.
    fn need(&self, young: bool) -> &'static str;

    fn render(self: Rc<Self>, studio: &Rc<Studio>) -> Dom;

    /// The activity to save. Whatever this studio doesn't show stays as it was in `saved`.
    fn write(&self, kind: ModuleKind, saved: Option<&ModuleBody>) -> Option<ModuleBody>;
}

/// To make a new activity.
pub fn new(kind: ModuleKind, age: ClassAgeRange) -> Option<Rc<dyn Editor>> {
    let young = age == ClassAgeRange::UpToSix;
    Some(match kind {
        kind if cards::is_card_activity(kind) => Rc::new(Cards::new(young)),
        ModuleKind::Poster => Rc::new(Poster::default()),
        ModuleKind::TappingBoard => Rc::new(Places::new(Asks::Nothing)),
        ModuleKind::FindAnswer => Rc::new(Places::new(Asks::Questions)),
        ModuleKind::DragDrop => Rc::new(Drag::default()),
        ModuleKind::WordPuzzles => Rc::new(Puzzle::new(age)),
        ModuleKind::Tracing => Rc::new(Tracing::default()),
        _ => return None,
    })
}

/// To go on with a saved one.
pub fn open(body: &ModuleBody, age: ClassAgeRange) -> Option<Rc<dyn Editor>> {
    let opened: Option<Rc<dyn Editor>> = match body {
        ModuleBody::Poster(data) => Poster::open(data).map(|editor| Rc::new(editor) as _),
        ModuleBody::TappingBoard(data) => {
            Places::open_board(data).map(|editor| Rc::new(editor) as _)
        }
        ModuleBody::FindAnswer(data) => {
            Places::open_questions(data).map(|editor| Rc::new(editor) as _)
        }
        ModuleBody::DragDrop(data) => Drag::open(data).map(|editor| Rc::new(editor) as _),
        ModuleBody::WordPuzzles(data) => Puzzle::open(data).map(|editor| Rc::new(editor) as _),
        ModuleBody::Tracing(data) => Tracing::open(data).map(|editor| Rc::new(editor) as _),
        _ => Cards::open(body).map(|editor| Rc::new(editor) as _),
    };
    opened.or_else(|| new(body.kind(), age))
}

/// Where an activity keeps what people are told to do.
pub fn assist(body: &mut ModuleBody) -> Option<&mut ModuleAssist> {
    macro_rules! base {
        ($data:ident) => {
            &mut $data.content.as_mut()?.base.instructions
        };
    }
    Some(match body {
        ModuleBody::Flashcards(data) => base!(data),
        ModuleBody::Matching(data) => base!(data),
        ModuleBody::MemoryGame(data) => base!(data),
        ModuleBody::CardQuiz(data) => base!(data),
        ModuleBody::Poster(data) => base!(data),
        ModuleBody::TappingBoard(data) => base!(data),
        ModuleBody::FindAnswer(data) => base!(data),
        ModuleBody::WordPuzzles(data) => base!(data),
        ModuleBody::Tracing(data) => base!(data),
        ModuleBody::DragDrop(data) => &mut data.content.as_mut()?.instructions,
        _ => return None,
    })
}

pub fn instructions(body: &ModuleBody) -> String {
    assist(&mut body.clone())
        .and_then(|assist| assist.text.clone())
        .unwrap_or_default()
}
