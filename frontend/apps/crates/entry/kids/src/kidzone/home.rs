//! The page of a signed-in student.

use std::{cell::RefCell, rc::Rc};

use components::{
    kidzone::{
        art, cards,
        student_jig::{
            activity_picture, feedback_contents, feedback_words, first_screen, render_player,
        },
    },
    module::_common::thumbnail::{ModuleThumbnail, ThumbnailFallback},
};
use dominator::{clone, events, html, Dom};
use futures_signals::signal::{Mutable, SignalExt};
use shared::{
    domain::{
        asset::DraftOrLive,
        class::GivenJigId,
        jig::JigId,
        module::body::Audio,
        student::{
            FamilyToken, StudentGivenJig, StudentJigListResponse, StudentJigPlay, StudentJigState,
            StudentJigSummary, StudentMe,
        },
    },
    media::MediaLibrary,
};
use utils::{clipboard, events::Cancel};
use wasm_bindgen_futures::spawn_local;
use web_sys::HtmlDialogElement;

use super::{
    actions::CODE_DIGITS,
    aloud::{listen, said, speaker},
    api::{self, Refusal},
    dom::{icon, top_bar},
    state::{KidZone, Screen},
    studio::Studio,
};
use crate::play_code::state::PlayCode;

const WRONG_JIG_CODE: &str = "That code didn’t work. Ask your teacher.";

pub struct Home {
    me: StudentMe,
    /// `None` while loading
    given: Mutable<Option<Result<Rc<Vec<StudentGivenJig>>, Refusal>>>,
    /// The JIGs this student made. `None` while loading.
    made: Mutable<Option<Result<Rc<StudentJigListResponse>, Refusal>>>,
    window: Mutable<Option<Window>>,
    /// The link was just copied
    copied: Mutable<bool>,
}

#[derive(Clone)]
enum Window {
    /// "I have a JIG code"
    Code,
    /// What the teacher wrote, before playing
    Instructions(Rc<StudentGivenJig>),
    /// The teacher can see a JIG now
    Shown,
    /// There's no room for more JIGs in the teacher's plan
    AskTeacher,
    Delete(Rc<StudentJigSummary>),
    /// The link for the family
    Link(FamilyToken),
    /// Playing a JIG of their own
    Play(JigId, StudentJigPlay),
    Failed,
}

impl Home {
    pub(super) fn new(me: StudentMe, just_shown: bool) -> Self {
        Self {
            me,
            given: Default::default(),
            made: Default::default(),
            window: Mutable::new(just_shown.then_some(Window::Shown)),
            copied: Default::default(),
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

    pub(super) fn load_made(self: &Rc<Self>, home: Rc<Home>) {
        let state = Rc::clone(self);
        spawn_local(async move {
            match api::my_jigs().await {
                Ok(made) => home.made.set(Some(Ok(Rc::new(made)))),
                Err(Refusal::Wrong) => state.signed_out(),
                Err(refusal) => home.made.set(Some(Err(refusal))),
            }
        });
    }

    /// Does something with one of the student's JIGs, with the buttons off meanwhile.
    fn with_jig<T: 'static>(
        self: &Rc<Self>,
        home: &Rc<Home>,
        job: impl std::future::Future<Output = Result<T, Refusal>> + 'static,
        then: impl FnOnce(&Rc<Self>, &Rc<Home>, T) + 'static,
    ) {
        if self.busy.replace(true) {
            return;
        }
        let (state, home) = (Rc::clone(self), Rc::clone(home));
        spawn_local(async move {
            let result = job.await;
            state.busy.set(false);
            match result {
                Ok(done) => then(&state, &home, done),
                // Signed out, or deleted a moment ago. Loading the list again finds out which.
                Err(Refusal::Wrong) => {
                    home.window.set(None);
                    state.load_made(home);
                }
                Err(_) => home.window.set(Some(Window::Failed)),
            }
        });
    }

    fn make_new(self: &Rc<Self>, home: &Rc<Home>, made: &StudentJigListResponse) {
        if made.can_create {
            let studio = Studio::new(self, home.me.age_range, made);
            self.show(Screen::Studio(studio));
        } else {
            home.window.set(Some(Window::AskTeacher));
        }
    }

    /// The session ended: an hour without a tap, a new password, or an archived class.
    fn signed_out(self: &Rc<Self>) {
        self.show(Screen::Code);
        self.error
            .set(Some("Time to sign in again. Type your code.".to_owned()));
    }

    /// Shows the instructions first, if there are any.
    fn open_given(self: &Rc<Self>, home: &Rc<Home>, jig: &Rc<StudentGivenJig>) {
        if jig.instructions.is_empty() && jig.instructions_audio.is_none() {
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
            .child(top_bar(Some(&me.class_name), vec![html!("div", {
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
                })]))
            .child(html!("section", {
                .class("wide")
                .attr("aria-labelledby", "from-teacher")
                .child(html!("div", {
                    .class("section")
                    .child(said(html!("h2", {
                        .attr("id", "from-teacher")
                        .text("Play: JIGs from my teacher")
                    }), || "Here are JIGs from your teacher. Tap Play to start one.".to_owned()))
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
                        Some(Err(_)) => render_failed(clone!(state, home => move || {
                            state.load_given(Rc::clone(&home));
                        })),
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
            .child(state.render_made(home))
            .child_signal(home.window.signal_cloned().map(clone!(state, home => move |window| {
                window.map(|window| match window {
                    Window::Play(id, play) => {
                        render_player(id, play.url, clone!(home => move || home.window.set(None)))
                    }
                    window => state.render_window(&home, window),
                })
            })))
        })
    }

    fn render_made(self: &Rc<Self>, home: &Rc<Home>) -> Dom {
        let state = self;
        html!("section", {
            .class("wide")
            .attr("aria-labelledby", "my-jigs")
            .child(html!("div", {
                .class("section")
                .child(said(html!("h2", {
                    .attr("id", "my-jigs")
                    .text("My JIGs")
                }), clone!(home => move || {
                    let none = match &*home.made.lock_ref() {
                        Some(Ok(made)) => made.jigs.is_empty(),
                        _ => false,
                    };
                    if none {
                        "You haven’t made a JIG yet. Tap Make a JIG to start."
                    } else {
                        "Here are the JIGs you made. Tap Make a JIG to make a new one."
                    }.to_owned()
                })))
                .child_signal(home.made.signal_cloned().map(clone!(state, home => move |made| {
                    let made = made?.ok()?;
                    Some(html!("button", {
                        .class("button")
                        .attr("type", "button")
                        .child(icon("fa-solid fa-plus"))
                        .text("Make a JIG")
                        .event(clone!(state, home => move |_: events::Click| {
                            state.make_new(&home, &made);
                        }))
                    }))
                })))
            }))
            .child_signal(home.made.signal_cloned().map(clone!(state, home => move |made| {
                Some(match made {
                    None => html!("progress", {
                        .attr("aria-label", "Loading")
                    }),
                    Some(Err(_)) => render_failed(clone!(state, home => move || {
                        home.made.set(None);
                        state.load_made(Rc::clone(&home));
                    })),
                    Some(Ok(made)) if made.jigs.is_empty() => html!("p", {
                        .class("message")
                        .text("You haven’t made a JIG yet.")
                    }),
                    Some(Ok(made)) => html!("ul", {
                        .class("jigs")
                        .children(made.jigs.iter().map(|jig| state.render_mine(&home, Rc::new(jig.clone()))))
                    }),
                })
            })))
        })
    }

    fn render_mine(self: &Rc<Self>, home: &Rc<Home>, jig: Rc<StudentJigSummary>) -> Dom {
        let state = self;
        let id = jig.id;
        let play = clone!(state, home => move |_: events::Click| {
            state.with_jig(&home, api::play_jig(id), move |_, home, play| {
                home.window.set(Some(Window::Play(id, play)));
            });
        });
        let change = clone!(state, home => move |_: events::Click| {
            state.with_jig(&home, api::get_jig(id), |state, home, jig| {
                state.show(Screen::Studio(Studio::open(state, home.me.age_range, jig)));
            });
        });
        let status = match jig.state {
            StudentJigState::Draft if !jig.complete => "Not finished yet",
            StudentJigState::Draft => "Working on it",
            StudentJigState::Submitted => "Waiting for my teacher to approve",
            StudentJigState::Approved => "✓ Approved",
        };
        html!("li", {
            .child(html!("div", {
                .class("picture")
                .class("activity")
                // One that isn't finished has nothing to show, or not enough to open
                .apply(|dom| if jig.complete {
                    first_screen(dom, id, jig.kind, async move {
                        api::play_jig(id).await.ok().map(|play| play.url)
                    })
                } else {
                    dom.child(activity_picture(jig.kind))
                })
            }))
            .child(html!("h3", {
                .attr("dir", "auto")
                .text(&jig.title)
            }))
            .child(said(html!("p", {
                .class("status")
                .apply_if(jig.state != StudentJigState::Approved, |dom| dom.class("new"))
                .text(status)
            }), clone!(jig => move || {
                let status = status.trim_start_matches("✓ ");
                let mut words = format!("{}. {status}.", jig.title);
                if !jig.feedback.is_empty() {
                    let said: Vec<_> = jig.feedback.iter().map(feedback_words).collect();
                    words += &format!(" Your teacher said: {}.", said.join(". "));
                }
                if jig.family_token.is_some() {
                    words += " Tap Get my link to show it to your family.";
                }
                words
            })))
            .apply_if(!jig.feedback.is_empty(), |dom| dom.child(html!("ul", {
                .class("feedback")
                .attr("aria-label", "What my teacher said")
                .children(jig.feedback.iter().map(|feedback| html!("li", {
                    .children(feedback_contents(feedback))
                })))
            })))
            .apply_if(jig.family_token.is_some(), |dom| {
                dom.child(state.jig_button(&jig, "Get my link", false, clone!(home, jig => move |_: events::Click| {
                    home.copied.set_neq(false);
                    home.window.set(jig.family_token.map(Window::Link));
                })))
            })
            .apply(|dom| if jig.complete {
                dom
                    .child(state.jig_button(&jig, "Play", true, play))
                    .child(state.jig_button(&jig, "Change it", false, change))
            } else {
                dom.child(state.jig_button(&jig, "Finish it", true, change))
            })
            .apply_if(jig.complete && jig.state == StudentJigState::Draft, |dom| {
                dom.child(state.jig_button(&jig, "Show my teacher", false, clone!(state, home => move |_: events::Click| {
                    state.with_jig(&home, api::submit_jig(id), |state, home, ()| {
                        home.window.set(Some(Window::Shown));
                        state.load_made(Rc::clone(home));
                    });
                })))
            })
            .child(html!("button", {
                .class("remove")
                .attr("type", "button")
                .attr("aria-label", &format!("Delete {}", jig.title))
                .child(icon("fa-regular fa-trash-can"))
                .event(clone!(home, jig => move |_: events::Click| {
                    home.window.set(Some(Window::Delete(Rc::clone(&jig))));
                }))
            }))
        })
    }

    fn jig_button(
        self: &Rc<Self>,
        jig: &StudentJigSummary,
        label: &str,
        main: bool,
        run: impl FnMut(events::Click) + 'static,
    ) -> Dom {
        html!("button", {
            .class(if main { "button" } else { "text-button" })
            .attr("type", "button")
            .attr("aria-label", &format!("{label}: {}", jig.title))
            .prop_signal("disabled", self.busy.signal())
            .text(label)
            .event(run)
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
        let dialog = Rc::new(RefCell::new(None::<HtmlDialogElement>));
        let close = clone!(state, home, dialog => move || {
            // Closing it, not only removing it, puts the focus back where it was
            if let Some(dialog) = dialog.take() {
                dialog.close();
            }
            state.clear();
            home.window.set(None);
        });
        let is_delete = matches!(window, Window::Delete(_));
        html!("dialog" => HtmlDialogElement, {
            .class("window")
            .attr("aria-labelledby", "window-title")
            .after_inserted(move |element| {
                let _ = element.show_modal();
                *dialog.borrow_mut() = Some(element);
            })
            .event(clone!(close => move |_: Cancel| close()))
            .apply(|dom| match window {
                Window::Code => dom
                    .child(said(title("Type in the JIG code"), clone!(state => move || {
                        state.with_error("Type in the JIG code.")
                    })))
                    .children(state.render_pad(CODE_DIGITS)),
                Window::Instructions(jig) => dom
                    .child(html!("h2", {
                        .attr("id", "window-title")
                        .attr("dir", "auto")
                        .text(&jig.title)
                    }))
                    .apply_if(!jig.instructions.is_empty(), |dom| dom.child(html!("p", {
                        .class("instructions")
                        .attr("dir", "auto")
                        .text(&jig.instructions)
                    })))
                    // The teacher's own voice, which may not say the same as the words
                    .children(jig.instructions_audio.map(|id| {
                        listen(&Audio { id, lib: MediaLibrary::User })
                    }))
                    .apply_if(!jig.instructions.is_empty(), |dom| {
                        dom.child(speaker(clone!(jig => move || jig.instructions.clone())))
                    })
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
                Window::Shown => dom
                    .children(message(
                        "Your teacher can see it now!",
                        "They’ll play your JIG and tell you what they think.",
                    )),
                Window::AskTeacher => dom
                    .children(message(
                        "Ask your teacher",
                        "You can’t make a new JIG right now. You can still play and change the ones you have.",
                    )),
                Window::Failed => dom
                    .children(message("That didn’t work", "Check the internet and try again.")),
                Window::Delete(jig) => dom
                    .child(said(title("Delete this JIG?"), || {
                        "Delete this JIG? You can’t get it back.".to_owned()
                    }))
                    .child(html!("p", {
                        .attr("dir", "auto")
                        .text(&jig.title)
                    }))
                    .child(html!("p", {
                        .text("You can’t get it back.")
                    }))
                    .child(html!("button", {
                        .class("button")
                        .class("danger")
                        .attr("type", "button")
                        .prop_signal("disabled", state.busy.signal())
                        .text("Delete")
                        .event(clone!(state, home => move |_: events::Click| {
                            state.with_jig(&home, api::delete_jig(jig.id), |state, home, ()| {
                                home.window.set(None);
                                state.load_made(Rc::clone(home));
                            });
                        }))
                    })),
                Window::Link(token) => {
                    let url = cards::family_url(token);
                    dom
                        .children(message(
                            "Show your family",
                            "Scan this with a phone, or copy the link.",
                        ))
                        .child(html!("div", {
                            .class("qr")
                            .attr("role", "img")
                            .attr("aria-label", "QR code with your link")
                            .prop("innerHTML", cards::qr_svg(&url))
                        }))
                        .child(html!("button", {
                            .class("button")
                            .attr("type", "button")
                            .child(icon("fa-regular fa-copy"))
                            .text("Copy my link")
                            .event(clone!(home => move |_: events::Click| {
                                clipboard::write_text(&url);
                                home.copied.set_neq(true);
                            }))
                        }))
                        .child(html!("p", {
                            .attr("role", "status")
                            .text_signal(home.copied.signal_ref(|copied| if *copied { "Copied!" } else { "" }))
                        }))
                }
                // Shown by itself
                Window::Play(..) => dom,
            })
            .child(html!("button", {
                .class("text-button")
                .attr("type", "button")
                // So that pressing Enter twice doesn't delete a JIG
                .apply_if(is_delete, |dom| dom.attr("autofocus", ""))
                .text("Close")
                .event(move |_: events::Click| close())
            }))
        })
    }
}

fn title(text: &str) -> Dom {
    html!("h2", {
        .attr("id", "window-title")
        .text(text)
    })
}

/// A window's title and what it says, with a button that reads both aloud.
fn message(heading: &'static str, text: &'static str) -> [Dom; 2] {
    // The title may end with its own ! or ?
    let stop = if heading.ends_with(['!', '?']) {
        ""
    } else {
        "."
    };
    [
        said(title(heading), move || format!("{heading}{stop} {text}")),
        html!("p", {
            .text(text)
        }),
    ]
}

fn render_failed(retry: impl Fn() + 'static) -> Dom {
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
            .event(move |_: events::Click| retry())
        }))
    })
}
