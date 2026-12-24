//! The rows of cards.

use std::rc::Rc;

use dominator::{clone, events, html, with_node, Dom};
use futures_signals::{
    map_ref,
    signal::{ReadOnlyMutable, Signal, SignalExt},
    signal_vec::SignalVecExt,
};
use shared::domain::module::ModuleKind;
use web_sys::{HtmlElement, HtmlInputElement};

use super::{
    super::{
        dom::{focus_new, hebrew_button, pressed, remember_typing},
        pictures::{self, Picker},
        Studio, LONGEST,
    },
    Cards, Row, Sides, MAX_ROWS, MIN_ROWS,
};
use crate::kidzone::dom::icon;

/// The longest word on a card
const WORD_CHARS: usize = 40;

impl Cards {
    pub(super) fn render_rows(self: &Rc<Self>, studio: &Rc<Studio>) -> Dom {
        let state = self;
        let studio = Rc::clone(studio);
        let is_quiz = studio.kind.get() == Some(ModuleKind::CardQuiz);
        html!("div", {
            .class("editor")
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
            .child(hebrew_button())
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
                .children_signal_vec(state.rows.signal_vec_cloned().enumerate().map(clone!(state, studio => move |(index, row)| {
                    state.render_row(&studio, &index, &row)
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
        })
    }

    fn render_row(self: &Rc<Self>, studio: &Rc<Studio>, index: &RowIndex, row: &Rc<Row>) -> Dom {
        let state = self;
        let studio = Rc::clone(studio);
        html!("li", {
            .children([0, 1].map(|side| html!("div", {
                .class("side")
                .child_signal(state.sides.signal().map(clone!(state, studio, index, row => move |sides| {
                    Some(if sides.is_picture(side) {
                        state.render_picture_box(&studio, &index, &row, side)
                    } else {
                        state.render_word_box(&studio, &index, &row, side)
                    })
                })))
                .child(row.voices[side].render(
                    &studio,
                    format!("the {} card in this row", if side == 0 { "first" } else { "second" }),
                ))
            })))
            .child(html!("button", {
                .class("remove")
                .attr("type", "button")
                .attr_signal("aria-label", row_label(index, "remove"))
                .prop_signal("disabled", map_ref! {
                    let rows = state.rows.signal_vec_cloned().len(),
                    // It could be this row that's being recorded
                    let busy = studio.is_busy() =>
                    *rows <= MIN_ROWS || *busy
                })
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
}

type RowIndex = ReadOnlyMutable<Option<usize>>;

/// Says which row something is in, also after another row is removed.
fn row_label(index: &RowIndex, what: &'static str) -> impl Signal<Item = Option<String>> {
    index
        .signal()
        .map(move |index| Some(format!("Row {}, {what}", index? + 1)))
}
