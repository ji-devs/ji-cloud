//! The rows of cards, and the letters and pictures that young students tap.

use std::rc::Rc;

use components::kidzone::hebrew_keys;
use dominator::{clone, events, html, with_node, Dom};
use futures_signals::{
    map_ref,
    signal::{Mutable, ReadOnlyMutable, Signal, SignalExt},
    signal_vec::SignalVecExt,
};
use shared::domain::module::ModuleKind;
use web_sys::{HtmlElement, HtmlInputElement};

use super::{
    super::{
        dom::{focus_new, pressed, remember_typing, TYPING},
        pictures::{self, Picker},
        Studio, LONGEST,
    },
    Cards, Row, Sides, MAX_ROWS, MIN_ROWS,
};
use crate::kidzone::dom::icon;

/// What young students tap to fill a box
const PICTURES: &str = "🍎 🍯 🍞 🍇 🐟 🐶 🐱 🐑 🐦 🌳 🌸 ⭐ 🌙 ☀️ 🏠 📖 🕎 🕯️ 🎁 ⛵ 🥁 👑 ❤️ ✡️";
/// The longest word on a card
const WORD_CHARS: usize = 40;
const HEBREW: &str = "א ב ג ד ה ו ז ח ט י כ ל מ נ ס ע פ צ ק ר ש ת";
const ENGLISH: &str = "A B C D E F G H I J K L M N O P Q R S T U V W X Y Z";

/// The box that the letters and pictures go into
type Chosen = Mutable<Option<(Rc<Row>, usize)>>;

impl Cards {
    pub(super) fn render_rows(self: &Rc<Self>, studio: &Rc<Studio>) -> Dom {
        let state = self;
        let studio = Rc::clone(studio);
        let is_quiz = studio.kind.get() == Some(ModuleKind::CardQuiz);
        let chosen: Chosen = Mutable::new(None);
        html!("div", {
            .class("editor")
            .apply(|dom| if studio.young {
                dom.child(html!("p", {
                    .class("tip")
                    .text("Tap a box. Then tap a picture or a letter.")
                }))
            } else {
                dom
                    .child(html!("div", {
                        .class("choices")
                        .attr("role", "group")
                        .attr("aria-label", "What’s on each pair of cards")
                        .children(Sides::ALL.into_iter().map(|sides| html!("button", {
                            .class("choice")
                            .attr("type", "button")
                            .attr_signal("aria-pressed", state.sides.signal().map(move |now| pressed(now == sides)))
                            .text(sides.label())
                            .event(clone!(state, studio => move |_: events::Click| {
                                if state.sides.replace(sides) != sides {
                                    studio.change();
                                }
                            }))
                        })))
                    }))
                    .child(hebrew_keys::render(TYPING))
            })
            .apply_if(is_quiz, |dom| dom
                .child(html!("p", {
                    .class("tip")
                    .text("The wrong answers come from your other rows.")
                }))
                .child(html!("div", {
                    .class("heads")
                    .child(html!("strong", { .text("Question") }))
                    .child(html!("strong", { .text("Right answer") }))
                })))
            .child(html!("ol" => HtmlElement, {
                .class("rows")
                .class("cards")
                .apply(|dom| focus_new(dom, &state.added))
                .children_signal_vec(state.rows.signal_vec_cloned().enumerate().map(clone!(state, studio, chosen => move |(index, row)| {
                    state.render_row(&studio, &index, &row, &chosen)
                })))
            }))
            .child_signal(state.rows.signal_vec_cloned().len().map(clone!(state, studio => move |rows| {
                (rows < MAX_ROWS).then(|| html!("button", {
                    .class("text-button")
                    .attr("type", "button")
                    .child(icon("fa-solid fa-plus"))
                    .text("Add another")
                    .event(clone!(state, studio => move |_: events::Click| {
                        state.rows.lock_mut().push_cloned(Default::default());
                        state.added.replace_with(|added| *added + 1);
                        studio.change();
                    }))
                }))
            })))
            .apply_if(studio.young, |dom| dom.child(state.render_palette(&studio, &chosen)))
        })
    }

    fn render_row(
        self: &Rc<Self>,
        studio: &Rc<Studio>,
        index: &RowIndex,
        row: &Rc<Row>,
        chosen: &Chosen,
    ) -> Dom {
        let state = self;
        let studio = Rc::clone(studio);
        html!("li", {
            .children([0, 1].map(|side| html!("div", {
                .child_signal(state.sides.signal().map(clone!(state, studio, index, row, chosen => move |sides| {
                    Some(if sides.is_picture(side) {
                        state.render_picture_box(&studio, &index, &row, side)
                    } else if studio.young {
                        state.render_tap_box(&index, &row, side, &chosen)
                    } else {
                        state.render_word_box(&studio, &index, &row, side)
                    })
                })))
            })))
            .child(html!("button", {
                .class("remove")
                .attr("type", "button")
                .attr_signal("aria-label", row_label(index, "remove"))
                .prop_signal("disabled", state.rows.signal_vec_cloned().len().map(|rows| rows <= MIN_ROWS))
                .child(icon("fa-regular fa-trash-can"))
                .event(clone!(state, studio, row => move |_: events::Click| {
                    state.rows.lock_mut().retain(|other| !Rc::ptr_eq(other, &row));
                    studio.change();
                }))
            }))
        })
    }

    fn render_word_box(
        self: &Rc<Self>,
        studio: &Rc<Studio>,
        index: &RowIndex,
        row: &Rc<Row>,
        side: usize,
    ) -> Dom {
        let state = self;
        let studio = Rc::clone(studio);
        let is_quiz = studio.kind.get() == Some(ModuleKind::CardQuiz);
        html!("input" => HtmlInputElement, {
            .class("box")
            .attr("dir", "auto")
            .attr("maxlength", &WORD_CHARS.to_string())
            .attr("autocomplete", "off")
            .attr_signal("aria-label", row_label(index, if side == 0 { "first word" } else { "second word" }))
            .attr_signal("placeholder", state.sides.signal().map(move |sides| Some(match (sides, side) {
                // Has headings instead
                _ if is_quiz => "",
                (Sides::Words, 0) => "First word",
                (Sides::Words, _) => "Goes with it",
                _ => "Word",
            })))
            .prop("value", row.words[side].get_cloned())
            .with_node!(input => {
                .event(clone!(state, studio, row => move |_: events::Input| {
                    let word = input.value();
                    let full = word.encode_utf16().count() >= WORD_CHARS;
                    row.words[side].set(word);
                    studio.change();
                    if full {
                        studio.error.set(Some(LONGEST));
                    }
                }))
            })
            .apply(remember_typing)
        })
    }

    fn render_picture_box(
        self: &Rc<Self>,
        studio: &Rc<Studio>,
        index: &RowIndex,
        row: &Rc<Row>,
        side: usize,
    ) -> Dom {
        let state = self;
        let studio = Rc::clone(studio);
        html!("button", {
            .class("box")
            .attr("type", "button")
            .attr_signal("aria-label", row_label(index, if side == 0 { "first picture" } else { "second picture" }))
            .child_signal(row.pictures[side].signal_ref(|image| Some(match image {
                Some(image) => html!("span" => HtmlElement, {
                    .class("chosen")
                    .apply(|dom| pictures::show(dom, image))
                }),
                None => html!("span", {
                    .child(icon("fa-regular fa-image"))
                    .text("Picture")
                }),
            })))
            .event(clone!(state, studio, row => move |_: events::Click| {
                let picture = row.pictures[side].clone();
                Picker::open(&studio, &row.words[1 - side].lock_ref(), move |image| picture.set(Some(image)));
            }))
        })
    }

    fn render_tap_box(
        self: &Rc<Self>,
        index: &RowIndex,
        row: &Rc<Row>,
        side: usize,
        chosen: &Chosen,
    ) -> Dom {
        let is_chosen = clone!(row => move |now: &Option<(Rc<Row>, usize)>| {
            matches!(now, Some((other, other_side)) if Rc::ptr_eq(other, &row) && *other_side == side)
        });
        if chosen.lock_ref().is_none() && row.words[side].lock_ref().is_empty() {
            chosen.set(Some((Rc::clone(row), side)));
        }
        html!("button", {
            .class("box")
            .class("tap")
            .attr("type", "button")
            .attr_signal("aria-pressed", chosen.signal_ref(move |now| pressed(is_chosen(now))))
            .attr_signal("aria-label", map_ref! {
                let row = row_label(index, if side == 0 { "first box" } else { "second box" }),
                let word = row.words[side].signal_cloned() =>
                row.as_ref().map(|row| format!("{row}: {}", if word.is_empty() { "empty" } else { word }))
            })
            .text_signal(row.words[side].signal_cloned())
            .event(clone!(row, chosen => move |_: events::Click| {
                chosen.set(Some((Rc::clone(&row), side)));
            }))
        })
    }

    fn render_palette(self: &Rc<Self>, studio: &Rc<Studio>, chosen: &Chosen) -> Dom {
        let state = self;
        let studio = Rc::clone(studio);
        let shown = Mutable::new(PICTURES);
        html!("div", {
            .class("palette")
            .child(html!("div", {
                .class("choices")
                .children([("Pictures", PICTURES), ("אבג", HEBREW), ("ABC", ENGLISH)].map(|(label, signs)| {
                    html!("button", {
                        .class("choice")
                        .attr("type", "button")
                        .attr_signal("aria-pressed", shown.signal().map(move |now| {
                            Some(if now == signs { "true" } else { "false" })
                        }))
                        .text(label)
                        .event(clone!(shown => move |_: events::Click| shown.set(signs)))
                    })
                }))
            }))
            .child(html!("div", {
                .class("signs")
                .attr_signal("dir", shown.signal().map(|signs| Some(if signs == HEBREW { "rtl" } else { "ltr" })))
                .children_signal_vec(shown.signal().map(|signs| signs.split(' ').collect::<Vec<_>>()).to_signal_vec()
                    .map(clone!(state, studio, chosen => move |sign| html!("button", {
                        .attr("type", "button")
                        .text(sign)
                        .event(clone!(state, studio, chosen => move |_: events::Click| state.tap(&studio, &chosen, sign)))
                    })))
                )
            }))
        })
    }

    /// Fills the chosen box and goes to the next empty one.
    fn tap(&self, studio: &Studio, chosen: &Chosen, sign: &str) {
        let Some((row, side)) = chosen.get_cloned() else {
            return;
        };
        row.words[side].set(sign.to_owned());
        let next = self
            .rows
            .lock_ref()
            .iter()
            .flat_map(|row| [(Rc::clone(row), 0), (Rc::clone(row), 1)])
            .find(|(row, side)| row.words[*side].lock_ref().is_empty());
        if next.is_some() {
            chosen.set(next);
        }
        studio.change();
    }
}

type RowIndex = ReadOnlyMutable<Option<usize>>;

/// Says which row something is in, also after another row is removed.
fn row_label(index: &RowIndex, what: &'static str) -> impl Signal<Item = Option<String>> {
    index
        .signal()
        .map(move |index| Some(format!("Row {}, {what}", index? + 1)))
}
