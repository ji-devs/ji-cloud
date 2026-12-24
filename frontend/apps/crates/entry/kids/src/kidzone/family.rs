//! What a family link opens, at `/kids/family#<token>`: one JIG and the first name of whoever made
//! it. For anyone who has the link, with nobody signed in.

use std::rc::Rc;

use components::kidzone::{art, student_jig::render_player};
use dominator::{clone, events, html, Dom, DomBuilder};
use futures_signals::signal::{Mutable, SignalExt};
use shared::domain::student::{FamilyJig, FamilyToken};
use utils::component::Component;
use wasm_bindgen_futures::spawn_local;
use web_sys::ShadowRoot;

use super::{
    aloud::listen,
    api::{self, Refusal},
    dom::{icon, logo},
};

#[derive(Clone)]
enum View {
    Loading,
    Ready(Rc<FamilyJig>),
    /// Never worked, ran out, or closed by the teacher or student
    Closed,
    Failed,
}

pub struct FamilyPage {
    token: Option<FamilyToken>,
    view: Mutable<View>,
    playing: Mutable<Option<Rc<FamilyJig>>>,
}

impl FamilyPage {
    /// The token stays in the address, so that refreshing the page and saving the link work. It
    /// comes after the `#`, which browsers don't send, and nothing on this page measures visits.
    pub fn new() -> Rc<Self> {
        let hash = web_sys::window().and_then(|window| window.location().hash().ok());
        let token = hash
            .and_then(|hash| hash.strip_prefix('#')?.parse().ok())
            .map(FamilyToken);
        let state = Rc::new(Self {
            token,
            view: Mutable::new(View::Loading),
            playing: Default::default(),
        });
        state.load(false);
        state
    }

    /// Asks again before every play: the link may have been closed, and its pass doesn't last.
    fn load(self: &Rc<Self>, play: bool) {
        let state = Rc::clone(self);
        spawn_local(async move {
            let result = match state.token {
                Some(token) => api::family(token).await,
                None => Err(Refusal::Wrong),
            };
            state.view.set(match result {
                Ok(jig) => {
                    let jig = Rc::new(jig);
                    if play {
                        state.playing.set(Some(Rc::clone(&jig)));
                    }
                    View::Ready(jig)
                }
                Err(Refusal::Wrong) => View::Closed,
                Err(_) => View::Failed,
            });
        });
    }

    fn render_view(self: &Rc<Self>, view: View) -> Dom {
        let state = self;
        let button = |name: &str, label: &str, play: bool| {
            html!("button", {
                .class("button")
                .attr("type", "button")
                .child(icon(name))
                .text(label)
                .event(clone!(state => move |_: events::Click| state.load(play)))
            })
        };
        html!("main", {
            .class("start")
            .class("family")
            .child(logo())
            .apply(|dom| match view {
                View::Loading => dom.child(html!("progress", {
                    .attr("aria-label", "Loading")
                })),
                View::Ready(jig) => dom
                    .child(mascot())
                    .child(html!("h1", {
                        .child(html!("bdi", {
                            .text(&jig.first_name)
                        }))
                        .text(" made a JIG for you")
                    }))
                    .child(html!("p", {
                        .class("name")
                        .attr("dir", "auto")
                        .text(&jig.title)
                    }))
                    .apply(|dom| {
                        let to_do = jig.instructions.clone().unwrap_or_default();
                        dom.children(to_do.text.map(|text| html!("p", {
                            .class("instructions")
                            .attr("dir", "auto")
                            .text(&text)
                        })))
                        .children(to_do.audio.as_ref().map(listen))
                    })
                    .child(button("fa-solid fa-play", "Play", true)),
                View::Closed => dom
                    .child(mascot())
                    .child(html!("h1", {
                        .text("This link isn’t open any more")
                    }))
                    .child(html!("p", {
                        .text("Ask for a new link from whoever sent it to you.")
                    })),
                View::Failed => dom
                    .child(html!("h1", {
                        .text("That didn’t work")
                    }))
                    .child(html!("p", {
                        .text("Check the internet and try again.")
                    }))
                    .child(button("fa-solid fa-arrow-rotate-right", "Try again", false)),
            })
        })
    }
}

fn mascot() -> Dom {
    html!("img", {
        .attr("alt", "")
        .attr("src", &art::mascot_url())
    })
}

impl Component<FamilyPage> for Rc<FamilyPage> {
    fn styles() -> &'static str {
        include_str!("./styles.css")
    }

    fn dom(&self, dom: DomBuilder<ShadowRoot>) -> DomBuilder<ShadowRoot> {
        let state = self;
        dom.child_signal(
            state
                .view
                .signal_cloned()
                .map(clone!(state => move |view| Some(state.render_view(view)))),
        )
        .child_signal(
            state
                .playing
                .signal_cloned()
                .map(clone!(state => move |playing| {
                    playing.map(|jig| {
                        let close = clone!(state => move || state.playing.set(None));
                        render_player(jig.id, jig.play_url.clone(), close)
                    })
                })),
        )
    }
}
