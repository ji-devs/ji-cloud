use std::rc::Rc;

use components::{
    hebrew_buttons::{HebrewButtons, Kind},
    kidzone::student_jig::{activity_picture, render_player},
};
use dominator::{clone, events, html, with_node, Dom, DomBuilder, EventOptions};
use futures_signals::{
    map_ref,
    signal::{Mutable, SignalExt},
};
use gloo_timers::future::TimeoutFuture;
use shared::domain::{
    module::ModuleKind,
    student::{StudentJigState, MAX_STUDENT_JIG_TITLE_CHARS},
};
use utils::events::{BeforeUnload, Cancel};
use wasm_bindgen::JsCast;
use web_sys::{HtmlDialogElement, HtmlElement, HtmlInputElement, HtmlTextAreaElement};

use super::{Step, Studio, Window};
use crate::kidzone::{
    aloud::said,
    dom::{heading, icon, top_bar},
};

/// The box that the Hebrew keyboard types into
const TYPING: &str = ".typing";

/// Opens the Hebrew keyboard. Without Sefaria and Dicta, which are other sites.
pub(super) fn hebrew_button() -> Dom {
    HebrewButtons::for_field(Kind::KeyboardOnly, TYPING).render(None)
}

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
            .child(top_bar(None, vec![
                html!("button", {
                    .class("pill")
                    .attr("type", "button")
                    .prop_signal("disabled", state.is_busy())
                    .child(icon("fa-solid fa-angle-left"))
                    .text_signal(state.step.signal().map(|step| match step {
                        Step::Choose => "My JIGs",
                        _ => "Back",
                    }))
                    .event(clone!(state => move |_: events::Click| state.back()))
                }),
                html!("ol", {
                    .class("steps")
                    .attr("aria-label", "Steps")
                    .child(state.render_step(Step::Choose, 1, "Choose"))
                    .child(state.render_step(Step::Make, 2, "Make"))
                    .child(state.render_step(Step::Say, 3, "Say it"))
                }),
            ]))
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
                        render_player(id, play.url, clone!(state => move || state.window.set(None)))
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
            .child(said(heading(|dom| dom.text("What do you want to make?")), clone!(state => move || {
                let kinds: Vec<_> = state
                    .modules
                    .iter()
                    .map(|kind| format!("{}: {}.", kind.display_name(), what_it_is(*kind)))
                    .collect();
                format!("What do you want to make? {}", kinds.join(" "))
            })))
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
        let editor = state.editor.get_cloned();
        let need = editor
            .as_ref()
            .map_or("", |editor| editor.need(state.young));
        let warning = match state.opened_as {
            StudentJigState::Draft => "",
            StudentJigState::Submitted => "Your teacher can see this JIG. If you change it, show it to them again.",
            StudentJigState::Approved => "Your teacher approved this JIG. If you change it, your family’s link stops working until your teacher approves it again. Then you get a new link.",
        };
        html!("section", {
            .class("sheet")
            .child(said(heading(|dom| dom.text(&format!("Make your {kind} JIG"))), move || {
                format!("{warning} Make your {kind} JIG. {need} Then tap Next.")
            }))
            .apply_if(state.opened_as != StudentJigState::Draft, |dom| dom.child(html!("p", {
                .class("note")
                .text(warning)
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
            .apply(|dom| match editor {
                Some(editor) => dom.child(editor.render(state)),
                None => dom,
            })
            .child(state.render_error())
            .child(html!("div", {
                .class("actions")
                .child(html!("button", {
                    .class("button")
                    .attr("type", "button")
                    // Leaving the step would leave a recording going
                    .prop_signal("disabled", map_ref! {
                        let ready = state.is_ready(),
                        let recording = state.recording.signal() =>
                        !ready || *recording
                    })
                    .text("Next")
                    .event(clone!(state => move |_: events::Click| state.step.set(Step::Say)))
                }))
                .child(html!("p", {
                    .class("tip")
                    .text_signal(state.is_ready().map(move |ready| {
                        if ready { "" } else { need }
                    }))
                }))
            }))
        })
    }

    fn render_say(self: &Rc<Self>) -> Dom {
        let state = self;
        html!("section", {
            .class("sheet")
            .child(said(heading(|dom| dom.text("Tell people what to do")), || {
                "Tap Record, and tell people what to do. Then tap Show my teacher.".to_owned()
            }))
            .child(state.said.render(state, "what to do".to_owned()))
            // Young students can't type
            .apply_if(!state.young || !state.instructions.lock_ref().is_empty(), |dom| dom
                .child(html!("label", {
                    .class("field")
                    .text("What to do")
                    .child(html!("textarea" => HtmlTextAreaElement, {
                        .attr("dir", "auto")
                        .attr("rows", "3")
                        .attr("maxlength", "400")
                        .attr("placeholder", state.kind.get().map_or("", what_to_do))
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
                .child(hebrew_button())
            )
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
            .prop_signal("disabled", state.is_busy())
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
            .child(said(html!("h2", {
                .attr("id", "window-title")
                .text("Save your JIG?")
            }), || "Save your JIG? Tap Save, or Don’t save, or Keep working on it.".to_owned()))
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

/// Marks the field that the Hebrew keyboard types into: the last one that was used.
pub(super) fn remember_typing<A>(dom: dominator::DomBuilder<A>) -> dominator::DomBuilder<A>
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

/// Moves to the first box of a row that was just added. `added` counts them.
pub(super) fn focus_new(
    dom: DomBuilder<HtmlElement>,
    added: &Mutable<usize>,
) -> DomBuilder<HtmlElement> {
    let added = added.signal();
    with_node!(dom, list => {
        .future(added.for_each(move |added| clone!(list => async move {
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
}

/// For `aria-pressed`
pub(super) fn pressed(is_pressed: bool) -> Option<&'static str> {
    Some(if is_pressed { "true" } else { "false" })
}

fn what_it_is(kind: ModuleKind) -> &'static str {
    match kind {
        ModuleKind::Flashcards => "Turn a card to see the other side",
        ModuleKind::Matching => "Put pairs together",
        ModuleKind::Memory => "Find two cards that go together",
        ModuleKind::CardQuiz => "Pick the right answer",
        ModuleKind::Poster => "A picture that talks",
        ModuleKind::TappingBoard => "Tap the picture and listen",
        ModuleKind::FindAnswer => "Ask a question about a picture",
        ModuleKind::DragDrop => "Move things to the right place",
        ModuleKind::WordPuzzles => "Word search and crossword",
        ModuleKind::Tracing => "Trace letters and shapes",
        _ => "",
    }
}

/// An example of what to tell people
fn what_to_do(kind: ModuleKind) -> &'static str {
    match kind {
        ModuleKind::Flashcards => "Read the card. Then turn it.",
        ModuleKind::CardQuiz => "Pick the right answer.",
        ModuleKind::Poster => "Look at my poster and listen.",
        ModuleKind::TappingBoard => "Tap the picture and listen.",
        ModuleKind::FindAnswer => "Tap the right place in the picture.",
        ModuleKind::DragDrop => "Put everything in the right place.",
        ModuleKind::WordPuzzles => "Find all the words.",
        ModuleKind::Tracing => "Trace the letters.",
        _ => "Find the two cards that go together.",
    }
}
