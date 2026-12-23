//! The two activities with places on a picture. In Listen & Learn, every place says something. In
//! Answer This, every question has one right place.

use std::rc::Rc;

use components::kidzone::hebrew_keys;
use dominator::{clone, events, html, with_node, Dom};
use futures_signals::{
    map_ref,
    signal::{LocalBoxSignal, Mutable, Signal, SignalExt},
    signal_vec::{MutableVec, SignalVecExt},
};
use shared::domain::module::{
    body::{
        _groups::design::TraceKind,
        find_answer::{self, Question, QuestionField},
        tapping_board::{self, Hint, Next},
        Audio, BodyExt, Image, ThemeId,
    },
    ModuleBody, ModuleKind,
};
use web_sys::{HtmlElement, HtmlInputElement};

use super::{
    dom::{focus_new, pressed, remember_typing, TYPING},
    editor::Editor,
    scene::{self, Point, AREA_LIMITS},
    voice::Voice,
    Studio,
};
use crate::kidzone::dom::icon;

const MIDDLE: Point = (0.5, 0.5);

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Asks {
    /// Listen & Learn
    Nothing,
    /// Answer This
    Questions,
}

impl Asks {
    fn most(self) -> usize {
        match self {
            Self::Nothing => 8,
            Self::Questions => 5,
        }
    }

    fn word_chars(self) -> usize {
        match self {
            Self::Nothing => 40,
            Self::Questions => 80,
        }
    }

    fn name(self) -> &'static str {
        match self {
            Self::Nothing => "Place",
            Self::Questions => "Question",
        }
    }
}

/// A place on the picture with what it says, or a question with its right place.
struct Place {
    at: Mutable<Point>,
    /// A question starts without one
    is_placed: Mutable<bool>,
    words: Mutable<String>,
    voice: Rc<Voice>,
}

impl Place {
    fn new(at: Option<Point>, words: String, audio: Option<Audio>) -> Rc<Self> {
        Rc::new(Self {
            at: Mutable::new(at.unwrap_or(MIDDLE)),
            is_placed: Mutable::new(at.is_some()),
            words: Mutable::new(words),
            voice: Rc::new(Voice::new(audio)),
        })
    }

    fn is_full(&self) -> impl Signal<Item = bool> {
        map_ref! {
            let placed = self.is_placed.signal(),
            let words = self.words.signal_ref(|words| !words.trim().is_empty()),
            let recorded = self.voice.is_recorded() =>
            *placed && (*words || *recorded)
        }
    }

    fn trimmed(&self) -> String {
        self.words.lock_ref().trim().to_owned()
    }
}

pub struct Places {
    asks: Asks,
    picture: Mutable<Option<Image>>,
    places: MutableVec<Rc<Place>>,
    /// The one that was used last. A tap on the picture places this question.
    chosen: Mutable<Option<Rc<Place>>>,
    added: Mutable<usize>,
}

impl Places {
    fn with(asks: Asks, picture: Option<Image>, mut places: Vec<Rc<Place>>) -> Self {
        if asks == Asks::Questions && places.is_empty() {
            places.push(Place::new(None, String::new(), None));
        }
        Self {
            asks,
            picture: Mutable::new(picture),
            chosen: Mutable::new(places.first().cloned()),
            places: MutableVec::new_with_values(places),
            added: Default::default(),
        }
    }

    pub fn new(asks: Asks) -> Self {
        Self::with(asks, None, Vec::new())
    }

    pub fn open_board(data: &tapping_board::ModuleData) -> Option<Self> {
        let content = data.content.as_ref()?;
        let places = content.traces.iter().map(|trace| {
            Place::new(
                Some(scene::middle(trace)),
                trace.text.clone().unwrap_or_default(),
                trace.audio.clone(),
            )
        });
        let picture = scene::read(&content.base.backgrounds);
        Some(Self::with(Asks::Nothing, picture, places.collect()))
    }

    pub fn open_questions(data: &find_answer::ModuleData) -> Option<Self> {
        let content = data.content.as_ref()?;
        let places = content.questions.iter().map(|question| {
            Place::new(
                question.traces.first().map(scene::middle),
                question.question_text.clone(),
                question.question_audio.clone(),
            )
        });
        let picture = scene::read(&content.base.backgrounds);
        Some(Self::with(Asks::Questions, picture, places.collect()))
    }

    fn add(&self, studio: &Studio, at: Option<Point>) {
        if self.places.lock_ref().len() >= self.asks.most() {
            return;
        }
        let place = Place::new(at, String::new(), None);
        self.chosen.set(Some(Rc::clone(&place)));
        self.places.lock_mut().push_cloned(place);
        self.added.replace_with(|added| *added + 1);
        studio.change();
    }

    fn tap(&self, studio: &Studio, at: Point) {
        match (self.asks, self.chosen.get_cloned()) {
            (Asks::Nothing, _) => self.add(studio, Some(at)),
            (Asks::Questions, Some(question)) => {
                question.at.set(at);
                question.is_placed.set(true);
                studio.change();
            }
            (Asks::Questions, None) => {}
        }
    }

    fn remove(&self, studio: &Studio, place: &Rc<Place>) {
        self.places
            .lock_mut()
            .retain(|other| !Rc::ptr_eq(other, place));
        self.chosen.set(self.places.lock_ref().first().cloned());
        studio.change();
    }

    fn is_chosen(&self, place: &Rc<Place>) -> impl Signal<Item = bool> {
        let place = Rc::clone(place);
        self.chosen
            .signal_ref(move |chosen| matches!(chosen, Some(chosen) if Rc::ptr_eq(chosen, &place)))
    }

    /// The numbered circle on the picture
    fn render_spot(self: &Rc<Self>, studio: &Rc<Studio>, number: usize, place: &Rc<Place>) -> Dom {
        let state = self;
        html!("button" => HtmlElement, {
            .class("spot")
            .attr("type", "button")
            .attr("aria-label", &format!("{} {number}. Move it with the arrow keys.", state.asks.name()))
            .attr_signal("aria-pressed", state.is_chosen(place).map(pressed))
            .style_signal("display", place.is_placed.signal().map(|placed| {
                (!placed).then_some("none")
            }))
            .text(&number.to_string())
            .apply(|dom| scene::movable(dom, studio, &place.at, AREA_LIMITS))
            .event(clone!(state, place => move |_: events::Focus| {
                state.chosen.set(Some(Rc::clone(&place)));
            }))
            .event(clone!(state, place => move |_: events::PointerDown| {
                state.chosen.set(Some(Rc::clone(&place)));
            }))
        })
    }

    fn render_row(self: &Rc<Self>, studio: &Rc<Studio>, number: usize, place: &Rc<Place>) -> Dom {
        let state = self;
        let name = format!("{} {number}", state.asks.name());
        let is_question = state.asks == Asks::Questions;
        // The last question stays
        let least = if is_question { 2 } else { 1 };
        html!("li", {
            .class_signal("chosen-row", state.is_chosen(place))
            .event(clone!(state, place => move |_: utils::events::FocusIn| {
                state.chosen.set(Some(Rc::clone(&place)));
            }))
            .child(html!("button", {
                .class("number")
                .attr("type", "button")
                .attr("aria-label", &format!("Choose {}", name.to_lowercase()))
                .attr_signal("aria-pressed", state.is_chosen(place).map(pressed))
                .text(&number.to_string())
                .event(clone!(state, place => move |_: events::Click| {
                    state.chosen.set(Some(Rc::clone(&place)));
                }))
            }))
            .child(html!("div", {
                .class("says")
                // Young students have the recording
                .apply_if(!studio.young, |dom| dom.child(html!("input" => HtmlInputElement, {
                    .class("box")
                    .attr("dir", "auto")
                    .attr("maxlength", &state.asks.word_chars().to_string())
                    .attr("autocomplete", "off")
                    .attr("aria-label", &format!("{name}, words"))
                    .attr("placeholder", if is_question { "Where is the…?" } else { "Word" })
                    .prop("value", place.words.get_cloned())
                    .with_node!(input => {
                        .event(clone!(place, studio => move |_: events::Input| {
                            place.words.set(input.value());
                            studio.change();
                        }))
                    })
                    .apply(remember_typing)
                })))
                .child(place.voice.render(studio, name.to_lowercase()))
                .apply_if(is_question, |dom| dom.child(html!("p", {
                    .class("tip")
                    .text_signal(place.is_placed.signal().map(|placed| {
                        if placed { "" } else { "Now tap the right place in the picture." }
                    }))
                })))
            }))
            .child(html!("button", {
                .class("remove")
                .attr("type", "button")
                .attr("aria-label", &format!("Remove {}", name.to_lowercase()))
                .prop_signal("disabled", map_ref! {
                    let count = state.places.signal_vec_cloned().len(),
                    let busy = studio.is_busy() =>
                    (*count, *busy)
                }.map(move |(count, busy)| busy || count < least))
                .child(icon("fa-regular fa-trash-can"))
                .event(clone!(state, studio, place => move |_: events::Click| {
                    state.remove(&studio, &place);
                }))
            }))
        })
    }
}

/// Everything with its number, from 1. Numbers change when one is removed, so this renders again.
fn numbered(places: &MutableVec<Rc<Place>>) -> impl Signal<Item = Vec<(usize, Rc<Place>)>> {
    places
        .signal_vec_cloned()
        .to_signal_map(|places| (1..).zip(places.iter().cloned()).collect())
}

impl Editor for Places {
    fn ready(&self) -> LocalBoxSignal<'static, bool> {
        map_ref! {
            let picture = self.picture.signal_ref(Option::is_some),
            let full = self
                .places
                .signal_vec_cloned()
                .map_signal(|place| place.is_full())
                .to_signal_map(|full| !full.is_empty() && full.iter().all(|full| *full)) =>
            *picture && *full
        }
        .boxed_local()
    }

    fn need(&self, young: bool) -> &'static str {
        match self.asks {
            Asks::Nothing if young => {
                "Choose a picture and add places. Every place needs a recording."
            }
            Asks::Questions if young => {
                "Choose a picture. Every question needs a recording, and a place in the picture."
            }
            Asks::Nothing => {
                "Choose a picture and add places. Every place needs a word or a recording."
            }
            Asks::Questions => {
                "Choose a picture. Every question needs words or a recording, and a place in the picture."
            }
        }
    }

    fn render(self: Rc<Self>, studio: &Rc<Studio>) -> Dom {
        let state = self;
        let tap: Rc<dyn Fn(Point)> =
            Rc::new(clone!(state, studio => move |at| state.tap(&studio, at)));
        html!("div", {
            .class("editor")
            .child(html!("p", {
                .class("tip")
                .text(match state.asks {
                    Asks::Nothing => "Tap the picture to add a place. Drag a circle to move it.",
                    Asks::Questions if studio.young => {
                        "Record a question. Then tap the right answer in the picture."
                    }
                    Asks::Questions => "Write a question. Then tap the right answer in the picture.",
                })
            }))
            .child(scene::render(studio, &state.picture, AREA_LIMITS, Some(tap), clone!(state, studio => move || {
                vec![html!("div", {
                    .class("editor")
                    .children_signal_vec(numbered(&state.places).map(clone!(state, studio => move |places| {
                        places
                            .iter()
                            .map(|(number, place)| state.render_spot(&studio, *number, place))
                            .collect::<Vec<_>>()
                    })).to_signal_vec())
                })]
            })))
            .child(html!("ol" => HtmlElement, {
                .class("rows")
                .class("places")
                .apply(|dom| focus_new(dom, &state.added))
                .children_signal_vec(numbered(&state.places).map(clone!(state, studio => move |places| {
                    places
                        .iter()
                        .map(|(number, place)| state.render_row(&studio, *number, place))
                        .collect::<Vec<_>>()
                })).to_signal_vec())
            }))
            .child_signal(state.places.signal_vec_cloned().len().map(clone!(state, studio => move |count| {
                (count < state.asks.most()).then(|| html!("button", {
                    .class("text-button")
                    .attr("type", "button")
                    .prop_signal("disabled", studio.is_busy())
                    .child(icon("fa-solid fa-plus"))
                    .text(match state.asks {
                        Asks::Nothing => "Add a place",
                        Asks::Questions => "Add a question",
                    })
                    .event(clone!(state, studio => move |_: events::Click| {
                        // Next to each other
                        let across = 0.14 + count as f64 * 0.1;
                        let at = (state.asks == Asks::Nothing).then_some((across, 0.25));
                        state.add(&studio, at);
                    }))
                }))
            })))
            .apply_if(!studio.young, |dom| dom.child(hebrew_keys::render(TYPING)))
        })
    }

    fn write(&self, _: ModuleKind, saved: Option<&ModuleBody>) -> Option<ModuleBody> {
        let places = self.places.lock_ref();
        if self.asks == Asks::Nothing {
            let mut data = match saved {
                Some(ModuleBody::TappingBoard(data)) if data.content.is_some() => data.clone(),
                _ => {
                    let mut data = tapping_board::ModuleData::new_with_mode_and_theme(
                        tapping_board::Mode::Scene,
                        ThemeId::Jigzi,
                    );
                    let settings = &mut data.content.as_mut()?.play_settings;
                    // Shows where the places are, and goes on when all were tapped
                    (settings.hint, settings.next) = (Hint::Highlight, Next::SelectAll);
                    data
                }
            };
            let content = data.content.as_mut()?;
            scene::write(&mut content.base.backgrounds, &self.picture);
            content.base.stickers.clear();
            content.traces = places
                .iter()
                .map(|place| {
                    let words = place.trimmed();
                    let mut trace = scene::area(place.at.get(), TraceKind::Regular);
                    trace.text = (!words.is_empty()).then_some(words);
                    trace.audio = place.voice.audio.get_cloned();
                    trace
                })
                .collect();
            return Some(ModuleBody::TappingBoard(data));
        }

        let mut data = match saved {
            Some(ModuleBody::FindAnswer(data)) if data.content.is_some() => data.clone(),
            _ => find_answer::ModuleData::new_with_mode_and_theme(
                find_answer::Mode::Scene,
                ThemeId::Jigzi,
            ),
        };
        let content = data.content.as_mut()?;
        scene::write(&mut content.base.backgrounds, &self.picture);
        // The player shows each question above the picture
        content.base.stickers.clear();
        content.question_field = QuestionField::Dynamic(None);
        content.questions = (1..)
            .zip(places.iter())
            .map(|(number, place)| {
                let words = place.trimmed();
                Question {
                    title: format!("Question {number}"),
                    question_text: words,
                    question_audio: place.voice.audio.get_cloned(),
                    traces: place
                        .is_placed
                        .get()
                        .then(|| scene::area(place.at.get(), TraceKind::Correct))
                        .into_iter()
                        .collect(),
                    ..Default::default()
                }
            })
            .collect();
        Some(ModuleBody::FindAnswer(data))
    }
}
