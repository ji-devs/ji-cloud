//! Word Puzzles: a list of words that becomes a word search or a crossword.

use std::rc::Rc;

use components::kidzone::hebrew_keys;
use dominator::{clone, events, html, with_node, Dom};
use futures_signals::{
    signal::{LocalBoxSignal, Mutable, SignalExt},
    signal_vec::{MutableVec, SignalVecExt},
};
use shared::domain::{
    class::ClassAgeRange,
    module::{
        body::{
            word_puzzles::{
                is_hebrew_letter, word_errors, AgeBand, Clue, Content, CrosswordLayout, GridSize,
                Mode, ModuleData, Origin, PlaySettings, WordError, WordItem, WordLanguage,
                WordSearchLayout, MAX_CLUE_CHARS, MIN_WORDS,
            },
            BodyExt, ThemeId,
        },
        ModuleBody, ModuleKind,
    },
};
use uuid::Uuid;
use web_sys::{HtmlElement, HtmlInputElement};
use word_puzzles_common::{
    crossword,
    word_search::{self, GridWord},
};

use super::{
    dom::{focus_new, pressed, remember_typing, TYPING},
    editor::Editor,
    Studio,
};
use crate::kidzone::dom::icon;

/// Fewer than teachers can have, so that everything fits on a tablet
const MOST_WORDS: usize = 10;
const WORD_CHARS: usize = 20;
/// The same words always make the same puzzle, so what a student sees is what's saved
const SEED: u32 = 7;

struct Word {
    id: Uuid,
    text: Mutable<String>,
    clue: Mutable<String>,
}

impl Word {
    fn new(id: Uuid, text: String, clue: String) -> Rc<Self> {
        Rc::new(Self {
            id,
            text: Mutable::new(text),
            clue: Mutable::new(clue),
        })
    }

    fn empty() -> Rc<Self> {
        Self::new(Uuid::new_v4(), String::new(), String::new())
    }
}

pub struct Puzzle {
    age: AgeBand,
    mode: Mutable<Mode>,
    words: MutableVec<Rc<Word>>,
    added: Mutable<usize>,
    /// What the words make now
    made: Mutable<Rc<Content>>,
}

/// What stops a word from being used. Nothing for one that's still empty.
fn error(content: &Content, id: Uuid) -> Option<String> {
    let index = content.words.iter().position(|word| word.id == id)?;
    let texts = content.words.iter().map(|word| word.text.as_str());
    let language = content.topic.language;
    match word_errors(texts, language, content.mode)
        .get(index)?
        .as_ref()?
    {
        WordError::Empty => None,
        error => Some(error.message(language)),
    }
}

impl Puzzle {
    fn with(age: AgeBand, mode: Mode, mut words: Vec<Rc<Word>>) -> Self {
        while words.len() < MIN_WORDS {
            words.push(Word::empty());
        }
        let puzzle = Self {
            age,
            mode: Mutable::new(mode),
            words: MutableVec::new_with_values(words),
            added: Default::default(),
            made: Default::default(),
        };
        puzzle.make();
        puzzle
    }

    pub fn new(age: ClassAgeRange) -> Self {
        let age = match age {
            ClassAgeRange::UpToSix => AgeBand::Ages4To6,
            ClassAgeRange::SevenToNine => AgeBand::Ages7To9,
            ClassAgeRange::TenAndOver => AgeBand::Ages10To13,
        };
        Self::with(age, Mode::WordSearch, Vec::new())
    }

    pub fn open(data: &ModuleData) -> Option<Self> {
        let content = data.content.as_ref()?;
        let words = content
            .words
            .iter()
            .map(|word| Word::new(word.id, word.text.clone(), word.clue.text.clone()));
        Some(Self::with(content.topic.age, content.mode, words.collect()))
    }

    fn change(&self, studio: &Studio) {
        self.make();
        studio.change();
    }

    /// Makes the puzzle anew. All the words are in one language, the first one's.
    fn make(&self) {
        let words: Vec<WordItem> = self
            .words
            .lock_ref()
            .iter()
            .map(|word| WordItem {
                clue: Clue {
                    text: word.clue.lock_ref().trim().to_owned(),
                    ..Default::default()
                },
                ..WordItem::new(word.id, word.text.lock_ref().trim(), Origin::Teacher)
            })
            .collect();
        let mut content = Content {
            mode: self.mode.get(),
            ..Default::default()
        };
        content.topic.age = self.age;
        let first = words
            .iter()
            .flat_map(|word| word.text.chars())
            .find(|c| c.is_alphabetic());
        if first.is_some_and(is_hebrew_letter) {
            content.topic.language = WordLanguage::Hebrew;
        }
        content.words = words;
        if content.words_are_valid() {
            let language = content.topic.language;
            let grid_words = GridWord::from_items(&content.words, language);
            match content.mode {
                Mode::WordSearch => {
                    let directions = PlaySettings::default().directions;
                    content.word_search = word_search::generate(
                        &grid_words,
                        GridSize::Auto,
                        &directions,
                        language,
                        SEED,
                    );
                }
                Mode::Crossword => {
                    content.crossword = Some(crossword::generate(&grid_words, SEED));
                }
            }
        }
        self.made.set(Rc::new(content));
    }

    fn render_field(
        self: &Rc<Self>,
        studio: &Rc<Studio>,
        number: usize,
        text: &Mutable<String>,
        label: &str,
        most: usize,
    ) -> Dom {
        let state = self;
        html!("input" => HtmlInputElement, {
            .class("box")
            .attr("dir", "auto")
            .attr("maxlength", &most.to_string())
            .attr("autocomplete", "off")
            .attr("aria-label", &format!("{label} {number}"))
            .attr("placeholder", label)
            .prop("value", text.get_cloned())
            .with_node!(input => {
                .event(clone!(state, studio, text => move |_: events::Input| {
                    text.set(input.value());
                    state.change(&studio);
                }))
            })
            .apply(remember_typing)
        })
    }

    fn render_word(self: &Rc<Self>, studio: &Rc<Studio>, number: usize, word: &Rc<Word>) -> Dom {
        let state = self;
        let id = word.id;
        html!("li", {
                    .child(state.render_field(studio, number, &word.text, "Word", WORD_CHARS))
                    .child_signal(state.mode.signal().map(clone!(state, studio, word => move |mode| {
                        (mode == Mode::Crossword).then(|| {
         state.render_field(&studio, number, &word.clue, "Clue", MAX_CLUE_CHARS)
        })
                    })))
                    .child(html!("button", {
                        .class("remove")
                        .attr("type", "button")
                        .attr("aria-label", &format!("Remove word {number}"))
                        .prop_signal("disabled", state.words.signal_vec_cloned().len().map(|words| words <= MIN_WORDS))
                        .child(icon("fa-regular fa-trash-can"))
                        .event(clone!(state, studio, word => move |_: events::Click| {
                            state.words.lock_mut().retain(|other| !Rc::ptr_eq(other, &word));
                            state.change(&studio);
                        }))
                    }))
                    .child(html!("p", {
                        .class("tip")
                        .class("wrong")
                        .text_signal(state.made.signal_ref(move |made| error(made, id).unwrap_or_default()))
                    }))
                })
    }
}

fn is_ready(made: &Content) -> bool {
    made.is_complete()
        && (made.mode == Mode::WordSearch
            || made.words.iter().all(|word| !word.clue.text.is_empty()))
}

/// The squares, with the hidden words marked. `None` is a square that isn't used.
fn squares(columns: u8, language: WordLanguage, cells: Vec<Option<(String, bool)>>) -> Dom {
    html!("div", {
        .class("squares")
        .attr("dir", if language.is_rtl() { "rtl" } else { "ltr" })
        // Read out, it would only be letters
        .attr("aria-hidden", "true")
        .style("grid-template-columns", &format!("repeat({columns}, 1fr)"))
        .children(cells.into_iter().map(|cell| match cell {
            Some((letter, marked)) => html!("span", {
                .apply_if(marked, |dom| dom.class("marked"))
                .text(&letter)
            }),
            None => html!("i"),
        }))
    })
}

fn render_word_search(made: &Content, layout: &WordSearchLayout) -> Dom {
    let language = made.topic.language;
    let mut cells: Vec<_> = layout
        .cells
        .iter()
        .map(|cell| Some((cell.clone(), false)))
        .collect();
    for placement in &layout.placements {
        let letters = made.word(placement.word_id).map_or(0, |word| {
            shared::domain::module::body::word_puzzles::grid_letters(&word.text, language).len()
        });
        for (row, column) in WordSearchLayout::path(placement, letters) {
            let index = row * i32::from(layout.size) + column;
            if let Some(Some((_, marked))) = cells.get_mut(index as usize) {
                *marked = true;
            }
        }
    }
    squares(layout.size, language, cells)
}

fn render_crossword(made: &Content, layout: &CrosswordLayout) -> Dom {
    let language = made.topic.language;
    let left_out: Vec<&str> = layout
        .unplaced
        .iter()
        .filter_map(|id| made.word(*id))
        .map(|word| word.text.as_str())
        .collect();
    let cells = layout.solution(&made.words, language).unwrap_or_default();
    html!("div", {
        .class("editor")
        .child(squares(
            layout.cols,
            language,
            cells.into_iter().map(|cell| cell.map(|letter| (letter, true))).collect(),
        ))
        .apply_if(!left_out.is_empty(), |dom| dom.child(html!("p", {
            .class("tip")
            .text("These don’t fit, so they won’t be in it: ")
            .child(html!("bdi", { .text(&left_out.join(", ")) }))
            .text(". A word needs a letter that’s in another word.")
        })))
    })
}

impl Editor for Puzzle {
    fn ready(&self) -> LocalBoxSignal<'static, bool> {
        self.made.signal_ref(|made| is_ready(made)).boxed_local()
    }

    fn need(&self, _: bool) -> &'static str {
        "Fill every box. You need at least 4 words that work."
    }

    fn render(self: Rc<Self>, studio: &Rc<Studio>) -> Dom {
        let state = self;
        html!("div", {
            .class("editor")
            .child(html!("div", {
                .class("choices")
                .attr("role", "group")
                .attr("aria-label", "Kind of puzzle")
                .children([(Mode::WordSearch, "Word search"), (Mode::Crossword, "Crossword")].map(|(mode, label)| {
                    html!("button", {
                        .class("choice")
                        .attr("type", "button")
                        .attr_signal("aria-pressed", state.mode.signal().map(move |now| pressed(now == mode)))
                        .text(label)
                        .event(clone!(state, studio => move |_: events::Click| {
                            if state.mode.replace(mode) != mode {
                                state.change(&studio);
                            }
                        }))
                    })
                }))
            }))
            .child(html!("p", {
                .class("tip")
                .text_signal(state.mode.signal().map(|mode| match mode {
                    Mode::WordSearch => "Write 4 to 10 words to hide, all in one language.",
                    Mode::Crossword => "Write 4 to 10 words, all in one language, and a clue for each.",
                }))
            }))
            .child(html!("ol" => HtmlElement, {
                .class("rows")
                .class("words")
                .class_signal("with-clues", state.mode.signal().map(|mode| mode == Mode::Crossword))
                .apply(|dom| focus_new(dom, &state.added))
                .children_signal_vec(state.words.signal_vec_cloned().to_signal_map(clone!(state, studio => move |words| {
                    (1..)
                        .zip(words)
                        .map(|(number, word)| state.render_word(&studio, number, word))
                        .collect::<Vec<_>>()
                })).to_signal_vec())
            }))
            .child_signal(state.words.signal_vec_cloned().len().map(clone!(state, studio => move |words| {
                (words < MOST_WORDS).then(|| html!("button", {
                    .class("text-button")
                    .attr("type", "button")
                    .child(icon("fa-solid fa-plus"))
                    .text("Add a word")
                    .event(clone!(state, studio => move |_: events::Click| {
                        state.words.lock_mut().push_cloned(Word::empty());
                        state.added.replace_with(|added| *added + 1);
                        state.change(&studio);
                    }))
                }))
            })))
            .child(hebrew_keys::render(TYPING))
            .child_signal(state.made.signal_ref(|made| {
                match (&made.word_search, &made.crossword) {
                    (Some(layout), _) => Some(render_word_search(made, layout)),
                    (_, Some(layout)) => Some(render_crossword(made, layout)),
                    _ => None,
                }
            }))
        })
    }

    fn write(&self, _: ModuleKind, saved: Option<&ModuleBody>) -> Option<ModuleBody> {
        let mut data = match saved {
            Some(ModuleBody::WordPuzzles(data)) if data.content.is_some() => data.clone(),
            _ => ModuleData::new_with_mode_and_theme(self.mode.get(), ThemeId::Jigzi),
        };
        let made = self.made.get_cloned();
        let content = data.content.as_mut()?;
        content.base.stickers.clear();
        content.mode = made.mode;
        content.topic = made.topic.clone();
        content.words = made.words.clone();
        content.word_search = made.word_search.clone();
        content.crossword = made.crossword.clone();
        Some(ModuleBody::WordPuzzles(data))
    }
}
