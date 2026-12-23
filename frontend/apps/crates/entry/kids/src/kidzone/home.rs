//! The page of a signed-in student.

use std::rc::Rc;

use components::{
    kidzone::art,
    module::_common::thumbnail::{ModuleThumbnail, ThumbnailFallback},
};
use dominator::{clone, events, html, Dom};
use futures_signals::signal::{Mutable, SignalExt};
use shared::domain::{
    asset::DraftOrLive,
    class::GivenJigId,
    student::{StudentGivenJig, StudentMe},
};
use utils::events::Cancel;
use wasm_bindgen_futures::spawn_local;
use web_sys::HtmlDialogElement;

use super::{
    actions::CODE_DIGITS,
    api::{self, Refusal},
    dom::{icon, wordmark},
    state::{KidZone, Screen},
};
use crate::play_code::state::PlayCode;

const WRONG_JIG_CODE: &str = "That code didn’t work. Ask your teacher.";

pub struct Home {
    me: StudentMe,
    /// `None` while loading
    given: Mutable<Option<Result<Rc<Vec<StudentGivenJig>>, Refusal>>>,
    window: Mutable<Option<Window>>,
}

#[derive(Clone)]
enum Window {
    /// "I have a JIG code"
    Code,
    /// What the teacher wrote, before playing
    Instructions(Rc<StudentGivenJig>),
}

impl Home {
    pub(super) fn new(me: StudentMe) -> Self {
        Self {
            me,
            given: Default::default(),
            window: Default::default(),
        }
    }

    pub(super) fn is_typing_code(&self) -> bool {
        matches!(*self.window.lock_ref(), Some(Window::Code))
    }
}

impl KidZone {
    pub(super) fn load_given(self: &Rc<Self>, home: Rc<Home>) {
        let state = Rc::clone(self);
        home.given.set(None);
        spawn_local(async move {
            match api::given().await {
                Ok(jigs) => home.given.set(Some(Ok(Rc::new(jigs)))),
                Err(Refusal::Wrong) => state.signed_out(),
                Err(refusal) => home.given.set(Some(Err(refusal))),
            }
        });
    }

    /// The session ended: an hour without a tap, a new password, or an archived class.
    fn signed_out(self: &Rc<Self>) {
        self.show(Screen::Code);
        self.error
            .set(Some("Time to sign in again. Type your code.".to_owned()));
    }

    /// Shows the instructions first, if there are any.
    fn open_given(self: &Rc<Self>, home: &Rc<Home>, jig: &Rc<StudentGivenJig>) {
        if jig.instructions.is_empty() {
            self.play_given(home, jig.id);
        } else {
            home.window.set(Some(Window::Instructions(Rc::clone(jig))));
        }
    }

    fn play_given(self: &Rc<Self>, home: &Rc<Home>, id: GivenJigId) {
        if self.busy.replace(true) {
            return;
        }
        let (state, home) = (Rc::clone(self), Rc::clone(home));
        spawn_local(async move {
            match api::play_given(id).await {
                Ok(play) => state.show(Screen::Play(PlayCode::new(play, false))),
                // Signed out, or taken back a moment ago. Loading the page again finds out which.
                Err(Refusal::Wrong) => {
                    home.window.set(None);
                    state.load_given(home);
                }
                Err(refusal) => {
                    home.window.set(None);
                    home.given.set(Some(Err(refusal)));
                }
            }
            state.busy.set(false);
        });
    }

    pub(super) async fn enter_jig_code(self: &Rc<Self>, home: &Rc<Home>, code: i32) {
        // One from the teacher counts as played, so it opens as if it was tapped
        let given = match &*home.given.lock_ref() {
            Some(Ok(jigs)) => jigs
                .iter()
                .find(|jig| jig.code.is_some_and(|jig| jig.0 == code))
                .cloned(),
            _ => None,
        };
        if let Some(jig) = given {
            // Lets go of the pad, which is what was busy
            self.busy.set(false);
            return self.open_given(home, &Rc::new(jig));
        }
        match PlayCode::open(code).await {
            Some(play) => self.show(Screen::Play(play)),
            None => self.refuse(Refusal::Wrong, WRONG_JIG_CODE),
        }
    }

    pub(super) fn render_home(self: &Rc<Self>, home: &Rc<Home>) -> Dom {
        let state = self;
        let me = &home.me;
        html!("main", {
            .class("zone")
            .global_event(clone!(state => move |_: events::PointerDown| {
                state.last_active.set(js_sys::Date::now());
            }))
            .global_event(clone!(state => move |_: events::KeyDown| {
                state.last_active.set(js_sys::Date::now());
            }))
            .child(html!("header", {
                .class("wide")
                .class("top")
                .child(wordmark())
                .child(html!("span", {
                    .class("class-name")
                    .attr("dir", "auto")
                    .text(&me.class_name)
                }))
                .child(html!("div", {
                    .class("hi")
                    .child(html!("img", {
                        .attr("alt", "")
                        .attr("src", &art::character_url(me.character))
                    }))
                    .child(html!("h1", {
                        .text("Hi ")
                        .child(html!("bdi", {
                            .text(&me.name)
                        }))
                    }))
                    .child(html!("button", {
                        .attr("type", "button")
                        .text("Sign out")
                        .event(clone!(state => move |_: events::Click| {
                            state.sign_out();
                        }))
                    }))
                }))
            }))
            .child(html!("section", {
                .class("wide")
                .attr("aria-labelledby", "from-teacher")
                .child(html!("div", {
                    .class("section")
                    .child(html!("h2", {
                        .attr("id", "from-teacher")
                        .text("Play: JIGs from my teacher")
                    }))
                    .child(html!("button", {
                        .class("pill")
                        .attr("type", "button")
                        .text("I have a JIG code")
                        .event(clone!(state, home => move |_: events::Click| {
                            state.clear();
                            home.window.set(Some(Window::Code));
                        }))
                    }))
                }))
                .child_signal(home.given.signal_cloned().map(clone!(state, home => move |given| {
                    Some(match given {
                        None => html!("progress", {
                            .attr("aria-label", "Loading")
                        }),
                        Some(Err(_)) => state.render_failed(&home),
                        Some(Ok(jigs)) if jigs.is_empty() => html!("p", {
                            .class("message")
                            .text("No JIGs yet. Your teacher will put some here.")
                        }),
                        Some(Ok(jigs)) => html!("ul", {
                            .class("jigs")
                            .children(jigs.iter().map(|jig| state.render_given(&home, jig)))
                        }),
                    })
                })))
            }))
            .child_signal(home.window.signal_cloned().map(clone!(state, home => move |window| {
                window.map(|window| state.render_window(&home, window))
            })))
        })
    }

    fn render_failed(self: &Rc<Self>, home: &Rc<Home>) -> Dom {
        let state = self;
        html!("div", {
            .class("message")
            .attr("role", "alert")
            .child(html!("p", {
                .text("That didn’t work. Check the internet and try again.")
            }))
            .child(html!("button", {
                .class("button")
                .attr("type", "button")
                .text("Try again")
                .event(clone!(state, home => move |_: events::Click| {
                    state.load_given(Rc::clone(&home));
                }))
            }))
        })
    }

    fn render_given(self: &Rc<Self>, home: &Rc<Home>, jig: &StudentGivenJig) -> Dom {
        let state = self;
        let jig = Rc::new(jig.clone());
        let play = clone!(state, home, jig => move |_: events::Click| {
            state.open_given(&home, &jig);
        });
        html!("li", {
            // The button under it does the same, so this one is only for pointers
            .child(html!("button", {
                .class("picture")
                .attr("type", "button")
                .attr("tabindex", "-1")
                .attr("aria-hidden", "true")
                .child(ModuleThumbnail::new(
                    jig.jig.id.into(),
                    jig.jig.module.clone(),
                    ThumbnailFallback::Asset,
                    DraftOrLive::Live,
                ).render(None))
                .event(play.clone())
            }))
            .child(html!("h3", {
                .attr("dir", "auto")
                .text(&jig.title)
            }))
            .child(html!("p", {
                .class("status")
                .apply_if(!jig.played, |dom| dom.class("new"))
                .text(if jig.played { "✓ Played" } else { "New" })
            }))
            .child(html!("button", {
                .class("button")
                .attr("type", "button")
                .attr("aria-label", &format!("Play {}", jig.title))
                .prop_signal("disabled", state.busy.signal())
                .text(if jig.played { "Play again" } else { "Play" })
                .event(play)
            }))
        })
    }

    fn render_window(self: &Rc<Self>, home: &Rc<Home>, window: Window) -> Dom {
        let state = self;
        let close = clone!(state, home => move || {
            state.clear();
            home.window.set(None);
        });
        html!("dialog" => HtmlDialogElement, {
            .class("window")
            .attr("aria-labelledby", "window-title")
            .after_inserted(|dialog| {
                let _ = dialog.show_modal();
            })
            .event(clone!(close => move |_: Cancel| close()))
            .apply(|dom| match window {
                Window::Code => dom
                    .child(html!("h2", {
                        .attr("id", "window-title")
                        .text("Type in the JIG code")
                    }))
                    .children(state.render_pad(CODE_DIGITS)),
                Window::Instructions(jig) => dom
                    .child(html!("h2", {
                        .attr("id", "window-title")
                        .attr("dir", "auto")
                        .text(&jig.title)
                    }))
                    .child(html!("p", {
                        .class("instructions")
                        .attr("dir", "auto")
                        .text(&jig.instructions)
                    }))
                    .child(html!("button", {
                        .class("button")
                        .attr("type", "button")
                        .prop_signal("disabled", state.busy.signal())
                        .child(icon("fa-solid fa-play"))
                        .text("Play")
                        .event(clone!(state, home => move |_: events::Click| {
                            state.play_given(&home, jig.id);
                        }))
                    })),
            })
            .child(html!("button", {
                .class("text-button")
                .attr("type", "button")
                .text("Close")
                .event(move |_: events::Click| close())
            }))
        })
    }
}
