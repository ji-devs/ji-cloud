use std::rc::Rc;

use components::{
    kidzone::hebrew_keys,
    player_popup::{PlayerPopup, PreviewPopupCallbacks},
};
use dominator::{clone, events, html, with_node, Dom, EventOptions};
use futures_signals::{
    map_ref,
    signal::{Mutable, ReadOnlyMutable, Signal, SignalExt},
    signal_vec::SignalVecExt,
};
use gloo_timers::future::TimeoutFuture;
use shared::domain::{
    asset::DraftOrLive,
    jig::JigId,
    module::ModuleKind,
    student::{StudentJigPlay, StudentJigState, MAX_STUDENT_JIG_TITLE_CHARS},
};
use utils::{
    asset::JigPlayerOptions,
    events::{BeforeUnload, Cancel},
};
use wasm_bindgen::JsCast;
use web_sys::{HtmlDialogElement, HtmlElement, HtmlInputElement, HtmlTextAreaElement};

use super::{
    cards::{Row, Sides, MAX_ROWS, MIN_ROWS},
    pictures::{self, Picker},
    Step, Studio, Window, LONGEST,
};
use crate::kidzone::dom::{heading, icon};

/// What young students tap to fill a box
const PICTURES: &str = "🍎 🍯 🍞 🍇 🐟 🐶 🐱 🐑 🐦 🌳 🌸 ⭐ 🌙 ☀️ 🏠 📖 🕎 🕯️ 🎁 ⛵ 🥁 👑 ❤️ ✡️";
/// The longest word on a card
const WORD_CHARS: usize = 40;
const HEBREW: &str = "א ב ג ד ה ו ז ח ט י כ ל מ נ ס ע פ צ ק ר ש ת";
const ENGLISH: &str = "A B C D E F G H I J K L M N O P Q R S T U V W X Y Z";

/// The box that the Hebrew keyboard types into
const TYPING: &str = ".typing";

impl Studio {
    pub(in crate::kidzone) fn render(self: &Rc<Self>) -> Dom {
        let state = self;
        html!("main", {
            .class("zone")
            .class("studio")
            // The browser asks before a refresh or a closed tab loses anything
            .global_event_with_options(&EventOptions::preventable(), clone!(state => move |e: BeforeUnload| {
                if state.changed.get() {
                    e.prevent_default();
                }
            }))
            .child(html!("header", {
                .class("wide")
                .class("top")
                .child(html!("button", {
                    .class("pill")
                    .attr("type", "button")
                    .prop_signal("disabled", state.busy.signal())
                    .child(icon("fa-solid fa-angle-left"))
                    .text_signal(state.step.signal().map(|step| match step {
                        Step::Choose => "My JIGs",
                        _ => "Back",
                    }))
                    .event(clone!(state => move |_: events::Click| state.back()))
                }))
                .child(html!("ol", {
                    .class("steps")
                    .attr("aria-label", "Steps")
                    .child(state.render_step(Step::Choose, 1, "Choose"))
                    .child(state.render_step(Step::Make, 2, "Make"))
                    .child(state.render_step(Step::Say, 3, "Say it"))
                }))
            }))
            .child_signal(state.step.signal().map(clone!(state => move |step| {
                Some(match step {
                    Step::Choose => state.render_choose(),
                    Step::Make => state.render_make(),
                    Step::Say => state.render_say(),
                })
            })))
            .child_signal(state.window.signal_cloned().map(clone!(state => move |window| {
                window.map(|window| match window {
                    Window::Leave => state.render_leave(),
                    Window::Picture(picker) => picker.render(&state),
                    Window::Play(id, play) => {
                        render_player(id, play, clone!(state => move || state.window.set(None)))
                    }
                })
            })))
        })
    }

    fn render_step(self: &Rc<Self>, step: Step, number: usize, label: &str) -> Dom {
        html!("li", {
            .attr_signal("aria-current", self.step.signal().map(move |now| {
                (now == step).then_some("step")
            }))
            .child(html!("b", {
                .text(&number.to_string())
            }))
            .text(label)
        })
    }

    fn render_choose(self: &Rc<Self>) -> Dom {
        let state = self;
        html!("section", {
            .class("wide")
            .child(heading(|dom| dom.text("What do you want to make?")))
            .child(html!("ul", {
                .class("activities")
                .children(state.modules.iter().map(|kind| {
                    let kind = *kind;
                    html!("li", {
                        .child(html!("button", {
                            .attr("type", "button")
                            .child(activity_picture(kind))
                            .child(html!("strong", {
                                .text(kind.display_name())
                            }))
                            .child(html!("span", {
                                .text(what_it_is(kind))
                            }))
                            .event(clone!(state => move |_: events::Click| state.choose(kind)))
                        }))
                    })
                }))
            }))
        })
    }

    fn render_make(self: &Rc<Self>) -> Dom {
        let state = self;
        let kind = state.kind.get().map_or("", |kind| kind.display_name());
        let usual_title = state
            .kind
            .get()
            .map_or_else(String::new, |kind| state.usual_title(kind));
        let is_quiz = state.kind.get() == Some(ModuleKind::CardQuiz);
        // The box that the letters and pictures below go into
        let chosen: Mutable<Option<(Rc<Row>, usize)>> = Mutable::new(None);
        html!("section", {
            .class("sheet")
            .child(heading(|dom| dom.text(&format!("Make your {kind} JIG"))))
            .apply_if(state.opened_as != StudentJigState::Draft, |dom| dom.child(html!("p", {
                .class("note")
                .text(match state.opened_as {
                    StudentJigState::Approved => "Your teacher approved this JIG. If you change it, they need to look at it again.",
                    _ => "Your teacher can see this JIG. If you change it, show it to them again.",
                })
            })))
            .child(html!("label", {
                .class("field")
                .text("Name of my JIG")
                .child(html!("input" => HtmlInputElement, {
                    .attr("dir", "auto")
                    .attr("maxlength", &MAX_STUDENT_JIG_TITLE_CHARS.to_string())
                    .attr("placeholder", &usual_title)
                    .attr("autocomplete", "off")
                    .prop("value", state.title.get_cloned())
                    .with_node!(input => {
                        .event(clone!(state => move |_: events::Input| {
                            state.title.set(input.value());
                            state.change();
                        }))
                    })
                    .apply(remember_typing)
                }))
            }))
            .apply(|dom| if state.young {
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
                            .attr_signal("aria-pressed", state.sides.signal().map(move |now| {
                                Some(if now == sides { "true" } else { "false" })
                            }))
                            .text(sides.label())
                            .event(clone!(state => move |_: events::Click| {
                                if state.sides.replace(sides) != sides {
                                    state.change();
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
                .with_node!(list => {
                    .future(state.added.signal().for_each(move |added| clone!(list => async move {
                        if added == 0 {
                            return;
                        }
                        // Once the row is on the page
                        TimeoutFuture::new(50).await;
                        if let Ok(Some(first)) = list.query_selector("li:last-child .box") {
                            let _ = first.unchecked_into::<HtmlElement>().focus();
                        }
                    })))
                })
                .children_signal_vec(state.rows.signal_vec_cloned().enumerate().map(clone!(state, chosen => move |(index, row)| {
                    state.render_row(&index, &row, &chosen)
                })))
            }))
            .child_signal(state.rows.signal_vec_cloned().len().map(clone!(state => move |rows| {
                (rows < MAX_ROWS).then(|| html!("button", {
                    .class("text-button")
                    .attr("type", "button")
                    .child(icon("fa-solid fa-plus"))
                    .text("Add another")
                    .event(clone!(state => move |_: events::Click| {
                        state.rows.lock_mut().push_cloned(Default::default());
                        state.added.replace_with(|added| *added + 1);
                        state.change();
                    }))
                }))
            })))
            .apply_if(state.young, |dom| dom.child(state.render_palette(&chosen)))
            .child(state.render_error())
            .child(html!("div", {
                .class("actions")
                .child(html!("button", {
                    .class("button")
                    .attr("type", "button")
                    .prop_signal("disabled", state.is_ready().map(|ready| !ready))
                    .text("Next")
                    .event(clone!(state => move |_: events::Click| state.step.set(Step::Say)))
                }))
                .child(html!("p", {
                    .class("tip")
                    .text_signal(state.is_ready().map(|ready| {
                        if ready { "" } else { "Fill every box to go on. You need at least 2 rows." }
                    }))
                }))
            }))
        })
    }

    fn render_row(
        self: &Rc<Self>,
        index: &RowIndex,
        row: &Rc<Row>,
        chosen: &Mutable<Option<(Rc<Row>, usize)>>,
    ) -> Dom {
        let state = self;
        html!("li", {
            .children([0, 1].map(|side| html!("div", {
                .child_signal(state.sides.signal().map(clone!(state, index, row, chosen => move |sides| {
                    Some(if sides.is_picture(side) {
                        state.render_picture_box(&index, &row, side)
                    } else if state.young {
                        state.render_tap_box(&index, &row, side, &chosen)
                    } else {
                        state.render_word_box(&index, &row, side)
                    })
                })))
            })))
            .child(html!("button", {
                .class("remove")
                .attr("type", "button")
                .attr_signal("aria-label", row_label(index, "remove"))
                .prop_signal("disabled", state.rows.signal_vec_cloned().len().map(|rows| rows <= MIN_ROWS))
                .child(icon("fa-regular fa-trash-can"))
                .event(clone!(state, row => move |_: events::Click| {
                    state.rows.lock_mut().retain(|other| !Rc::ptr_eq(other, &row));
                    state.change();
                }))
            }))
        })
    }

    fn render_word_box(self: &Rc<Self>, index: &RowIndex, row: &Rc<Row>, side: usize) -> Dom {
        let state = self;
        let is_quiz = state.kind.get() == Some(ModuleKind::CardQuiz);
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
                .event(clone!(state, row => move |_: events::Input| {
                    let word = input.value();
                    let full = word.encode_utf16().count() >= WORD_CHARS;
                    row.words[side].set(word);
                    state.change();
                    if full {
                        state.error.set(Some(LONGEST));
                    }
                }))
            })
            .apply(remember_typing)
        })
    }

    fn render_picture_box(self: &Rc<Self>, index: &RowIndex, row: &Rc<Row>, side: usize) -> Dom {
        let state = self;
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
            .event(clone!(state, row => move |_: events::Click| {
                state.window.set(Some(Window::Picture(Picker::new(&row, side))));
            }))
        })
    }

    fn render_tap_box(
        self: &Rc<Self>,
        index: &RowIndex,
        row: &Rc<Row>,
        side: usize,
        chosen: &Mutable<Option<(Rc<Row>, usize)>>,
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
            .attr_signal("aria-pressed", chosen.signal_ref(move |now| {
                Some(if is_chosen(now) { "true" } else { "false" })
            }))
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

    fn render_palette(self: &Rc<Self>, chosen: &Mutable<Option<(Rc<Row>, usize)>>) -> Dom {
        let state = self;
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
                    .map(clone!(state, chosen => move |sign| html!("button", {
                        .attr("type", "button")
                        .text(sign)
                        .event(clone!(state, chosen => move |_: events::Click| state.tap(&chosen, sign)))
                    })))
                )
            }))
        })
    }

    /// Fills the chosen box and goes to the next empty one.
    fn tap(&self, chosen: &Mutable<Option<(Rc<Row>, usize)>>, sign: &str) {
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
        self.change();
    }

    fn render_say(self: &Rc<Self>) -> Dom {
        let state = self;
        html!("section", {
            .class("sheet")
            .child(heading(|dom| dom.text("Tell people what to do")))
            .child(html!("label", {
                .class("field")
                .text("What to do")
                .child(html!("textarea" => HtmlTextAreaElement, {
                    .attr("dir", "auto")
                    .attr("rows", "3")
                    .attr("maxlength", "400")
                    .attr("placeholder", "Find the two cards that go together.")
                    .prop("value", state.instructions.get_cloned())
                    .with_node!(area => {
                        .event(clone!(state => move |_: events::Input| {
                            state.instructions.set(area.value());
                            state.change();
                        }))
                    })
                    .apply(remember_typing)
                }))
            }))
            .child(hebrew_keys::render(TYPING))
            .child(state.render_error())
            .child(html!("div", {
                .class("actions")
                .child(state.render_action("Show my teacher", true, Studio::show_teacher))
                .child(state.render_action("Try it", false, Studio::try_it))
                .child(state.render_action("Save for later", false, Studio::save_and_leave))
            }))
        })
    }

    fn render_action(self: &Rc<Self>, label: &str, main: bool, run: fn(&Rc<Self>)) -> Dom {
        let state = self;
        html!("button", {
            .class("button")
            .apply_if(!main, |dom| dom.class("quiet"))
            .attr("type", "button")
            .prop_signal("disabled", state.busy.signal())
            .text(label)
            .event(clone!(state => move |_: events::Click| run(&state)))
        })
    }

    fn render_error(&self) -> Dom {
        html!("p", {
            .class("error")
            .attr("role", "alert")
            .text_signal(self.error.signal().map(|error| error.unwrap_or_default()))
        })
    }

    fn render_leave(self: &Rc<Self>) -> Dom {
        let state = self;
        html!("dialog" => HtmlDialogElement, {
            .class("window")
            .attr("aria-labelledby", "window-title")
            .after_inserted(|dialog| {
                let _ = dialog.show_modal();
            })
            .event(clone!(state => move |_: Cancel| state.window.set(None)))
            .child(html!("h2", {
                .attr("id", "window-title")
                .text("Save your JIG?")
            }))
            .child(html!("div", {
                .class("actions")
                .child(state.render_action("Save", true, Studio::save_and_leave))
                .child(state.render_action("Don’t save", false, |state| state.zone.resume()))
            }))
            .child(html!("button", {
                .class("text-button")
                .attr("type", "button")
                .text("Keep working on it")
                .event(clone!(state => move |_: events::Click| state.window.set(None)))
            }))
        })
    }
}

/// Jigzi's own picture of an activity.
pub(in crate::kidzone) fn activity_picture(kind: ModuleKind) -> Dom {
    html!("img-ui", {
        .prop("path", format!("entry/jig/modules/large/{}.svg", kind.as_str()))
        .attr("aria-hidden", "true")
    })
}

type RowIndex = ReadOnlyMutable<Option<usize>>;

/// Says which row something is in, also after another row is removed.
fn row_label(index: &RowIndex, what: &'static str) -> impl Signal<Item = Option<String>> {
    index
        .signal()
        .map(move |index| Some(format!("Row {}, {what}", index? + 1)))
}

/// Plays a JIG that a student made.
pub(in crate::kidzone) fn render_player(
    id: JigId,
    play: StudentJigPlay,
    on_close: impl Fn() + 'static,
) -> Dom {
    let options = JigPlayerOptions {
        draft_or_live: DraftOrLive::Draft,
        is_student: true,
        quota: false,
        ..Default::default()
    };
    PlayerPopup::new_signed_url(
        id.into(),
        play.url,
        options.into(),
        PreviewPopupCallbacks::new(on_close),
    )
    .render(None)
}

/// Marks the field that the Hebrew keyboard types into: the last one that was used.
fn remember_typing<A>(dom: dominator::DomBuilder<A>) -> dominator::DomBuilder<A>
where
    A: Clone + JsCast + Into<HtmlElement> + AsRef<web_sys::EventTarget> + 'static,
{
    dom.event(|e: events::Focus| {
        let Some(field) = e.dyn_target::<HtmlElement>() else {
            return;
        };
        let root = field.get_root_node();
        if let Some(root) = root.dyn_ref::<web_sys::DocumentFragment>() {
            if let Ok(Some(last)) = root.query_selector(TYPING) {
                let _ = last.class_list().remove_1("typing");
            }
        }
        let _ = field.class_list().add_1("typing");
    })
}

fn what_it_is(kind: ModuleKind) -> &'static str {
    match kind {
        ModuleKind::Flashcards => "Turn a card to see the other side",
        ModuleKind::Matching => "Put pairs together",
        ModuleKind::Memory => "Find two cards that go together",
        ModuleKind::CardQuiz => "Pick the right answer",
        _ => "",
    }
}
