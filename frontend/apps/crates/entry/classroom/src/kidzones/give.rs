//! JIGs for the class: the list on the class page, giving one, and its instructions.

use std::{cell::Cell, rc::Rc};

use components::{
    audio::input::{AudioInput, AudioInputCallbacks, AudioInputMode, AudioInputOptions},
    confirm::Confirm,
    hebrew_buttons::{HebrewButtons, Kind},
    module::_common::thumbnail::{ModuleThumbnail, ThumbnailFallback},
    player_popup::{PlayerPopup, PreviewPopupCallbacks},
};
use dominator::{clone, events, html, with_node, Dom};
use futures_signals::{
    map_ref,
    signal::{always, Mutable, SignalExt},
};
use shared::{
    domain::{
        asset::DraftOrLive,
        audio::AudioId,
        class::{ClassId, GivenJig, MAX_INSTRUCTIONS_CHARS},
        jig::{JigId, JigResponse},
        module::{body::Audio, LiteModule},
    },
    media::MediaLibrary,
};
use utils::paywall;
use wasm_bindgen_futures::spawn_local;
use web_sys::{HtmlElement, HtmlInputElement, HtmlTextAreaElement};

use super::{
    api,
    dialogs::render_error,
    dom::{icon, pressed},
    state::{Dialog, KidZones, Load},
};

/// Which JIGs the "Give a JIG" window looks through
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Source {
    Mine,
    Jigzi,
}

/// The "Give a JIG" window
pub struct Picker {
    class: ClassId,
    source: Mutable<Source>,
    query: Mutable<String>,
    found: Mutable<Load<Rc<Vec<JigResponse>>>>,
    next_page: Cell<u32>,
    more: Mutable<bool>,
    /// The latest search, so an earlier one that answers late is ignored
    latest: Cell<u32>,
}

impl KidZones {
    pub(super) async fn refresh_given(self: &Rc<Self>, class: ClassId) {
        let jigs = match api::given(class).await {
            Ok(jigs) => Load::Ready(Rc::new(jigs)),
            Err(refusal) => Load::Refused(refusal),
        };
        let first = matches!(self.given.replace(jigs), Load::Loading);
        if !first {
            self.refocus(&self.given_heading);
        }
    }

    fn start_giving(self: &Rc<Self>, class: ClassId) {
        if !paywall::can_create_classes() {
            return paywall::dialog_limit(
                "Giving JIGs to a class is part of our Pro and school plans.",
            );
        }
        let picker = Rc::new(Picker {
            class,
            source: Mutable::new(Source::Mine),
            query: Default::default(),
            found: Mutable::new(Load::Loading),
            next_page: Default::default(),
            more: Default::default(),
            latest: Default::default(),
        });
        self.search(&picker, false);
        self.open(Dialog::Give(picker));
    }

    /// Looks again from the start, or adds the next page to what was found.
    fn search(self: &Rc<Self>, picker: &Rc<Picker>, add: bool) {
        let latest = picker.latest.get() + 1;
        picker.latest.set(latest);
        if !add {
            picker.next_page.set(0);
            picker.more.set_neq(false);
            picker.found.set(Load::Loading);
        }
        let (state, picker) = (Rc::clone(self), Rc::clone(picker));
        spawn_local(async move {
            let (source, query) = (picker.source.get(), picker.query.get_cloned());
            let result = api::find_jigs(source, query, picker.next_page.get()).await;
            if picker.latest.get() != latest {
                return;
            }
            match result {
                Ok((jigs, pages)) => {
                    let mut all = match &*picker.found.lock_ref() {
                        Load::Ready(found) if add => found.to_vec(),
                        _ => vec![],
                    };
                    all.extend(jigs);
                    picker.next_page.set(picker.next_page.get() + 1);
                    picker.more.set_neq(picker.next_page.get() < pages);
                    picker.found.set(Load::Ready(Rc::new(all)));
                }
                // Keep what was already found
                Err(refusal) if add => state.say(refusal.message()),
                Err(refusal) => picker.found.set(Load::Refused(refusal)),
            }
        });
    }

    fn give(self: &Rc<Self>, class: ClassId, jig: &JigResponse) {
        let (state, id) = (Rc::clone(self), jig.id);
        let title = jig.jig_data.display_name.clone();
        self.run(async move {
            api::give(class, id).await?;
            state.refresh_given(class).await;
            state.say(format!("“{title}” is on every student’s page."));
            Ok(())
        });
    }

    fn take_back(self: &Rc<Self>, class: ClassId, given: &GivenJig) {
        let confirm = Confirm {
            title: format!("Take back {}?", given.title),
            message: "It goes from every student’s page and its JIG code stops working. The \
                      record of who played it is deleted too."
                .into(),
            confirm_text: "Take back".into(),
            cancel_text: "Cancel".into(),
        };
        let (state, id) = (Rc::clone(self), given.id);
        spawn_local(async move {
            if confirm.confirm().await {
                state.run(clone!(state => async move {
                    api::take_back(class, id).await?;
                    state.refresh_given(class).await;
                    state.say("JIG taken back.");
                    Ok(())
                }));
            }
        });
    }

    fn new_given_code(self: &Rc<Self>, class: ClassId, given: &GivenJig) {
        let (state, id) = (Rc::clone(self), given.id);
        self.run(async move {
            let given = api::new_given_code(class, id).await?;
            state.refresh_given(class).await;
            if let Some(code) = given.code {
                state.say(format!("The new JIG code is {}.", code.to_string()));
            }
            Ok(())
        });
    }

    fn save_instructions(
        self: &Rc<Self>,
        class: ClassId,
        given: &GivenJig,
        text: String,
        audio: Option<AudioId>,
    ) {
        let (state, id) = (Rc::clone(self), given.id);
        self.run(async move {
            api::set_instructions(class, id, text, audio).await?;
            state.refresh_given(class).await;
            state.close();
            state.say("Instructions saved.");
            Ok(())
        });
    }

    // On the class page

    pub(super) fn render_given(self: &Rc<Self>, class: ClassId, archived: bool) -> Dom {
        let state = self;
        html!("section", {
            .class("wide")
            .attr("aria-labelledby", "given-title")
            .child(html!("div", {
                .class("heading")
                .child(html!("h2" => HtmlElement, {
                    .attr("id", "given-title")
                    .attr("tabindex", "-1")
                    .after_inserted(clone!(state => move |heading| {
                        *state.given_heading.borrow_mut() = Some(heading);
                    }))
                    .text("JIGs for the class ")
                    .child(html!("span", {
                        .text_signal(state.given.signal_ref(|given| match given {
                            Load::Ready(given) => format!("({})", given.len()),
                            _ => String::new(),
                        }))
                    }))
                }))
                .apply_if(!archived, clone!(state => move |dom| dom.child(html!("button", {
                    .class("text-button")
                    .attr("type", "button")
                    .text("Give a JIG")
                    .event(clone!(state => move |_: events::Click| {
                        state.start_giving(class);
                    }))
                }))))
            }))
            .child_signal(state.given.signal_cloned().map(clone!(state => move |given| {
                Some(match given {
                    Load::Loading => html!("progress", {
                        .attr("aria-label", "Loading")
                    }),
                    Load::Refused(refusal) => html!("p", {
                        .class("note")
                        .text(refusal.message())
                    }),
                    Load::Ready(given) if given.is_empty() => html!("p", {
                        .class("note")
                        .text(if archived {
                            "No JIGs were given to this class."
                        } else {
                            "Give a JIG and it appears on every student’s page."
                        })
                    }),
                    Load::Ready(given) => html!("ul", {
                        .class("given")
                        .children(given.iter().map(|given| {
                            state.render_given_jig(class, given, archived)
                        }))
                    }),
                })
            })))
        })
    }

    fn render_given_jig(self: &Rc<Self>, class: ClassId, given: &GivenJig, archived: bool) -> Dom {
        let state = self;
        let given = Rc::new(given.clone());
        let students = match &*state.class.lock_ref() {
            Load::Ready(class) => class.students.len(),
            _ => 0,
        };
        let expired = given
            .code_expires_at
            .is_some_and(|at| (at.timestamp_millis() as f64) < js_sys::Date::now());
        html!("li", {
            .child(match &given.jig {
                Some(jig) => state.render_thumbnail(jig.id, jig.module.clone(), &given.title),
                None => html!("span", {
                    .class("thumbnail")
                    .child(icon("fa-light fa-ban"))
                }),
            })
            .child(html!("div", {
                .child(html!("h3", {
                    .attr("dir", "auto")
                    .text(&given.title)
                }))
                .child(html!("p", {
                    .text(&format!("{} of {students} played", given.played_count))
                }))
                .apply(|dom| match (&given.jig, given.code) {
                    (None, _) => dom.child(html!("p", {
                        .class("dim")
                        .text("No longer available. Students can’t see it.")
                    })),
                    (Some(_), Some(code)) => dom.child(html!("p", {
                        .class("dim")
                        .text(&if expired {
                            format!("JIG code {} has run out", code.to_string())
                        } else {
                            format!("JIG code {}", code.to_string())
                        })
                    })),
                    _ => dom,
                })
                .apply_if(!archived && given.jig.is_some(), clone!(state, given => move |dom| dom
                    .apply_if(expired, clone!(state, given => move |dom| dom.child(html!("button", {
                        .class("text-button")
                        .attr("type", "button")
                        .prop_signal("disabled", state.busy.signal())
                        .text("Get a new code")
                        .event(clone!(state, given => move |_: events::Click| {
                            state.new_given_code(class, &given);
                        }))
                    }))))
                    .child(html!("button", {
                        .class("text-button")
                        .attr("type", "button")
                        .attr("aria-label", &format!("Instructions for {}", given.title))
                        .text(if given.instructions.is_empty() && given.instructions_audio.is_none() {
                            "Add instructions"
                        } else {
                            "✓ Instructions"
                        })
                        .event(clone!(state => move |_: events::Click| {
                            state.open(Dialog::Instructions(class, Rc::clone(&given)));
                        }))
                    }))
                ))
            }))
            .apply_if(!archived, clone!(state => move |dom| dom.child(html!("button", {
                .class("remove")
                .class("danger")
                .attr("type", "button")
                .attr("aria-label", &format!("Take back {}", given.title))
                .prop_signal("disabled", state.busy.signal())
                .child(icon("fa-light fa-trash-can"))
                .event(clone!(state => move |_: events::Click| {
                    state.take_back(class, &given);
                }))
            }))))
        })
    }

    /// A JIG's picture, which plays it.
    fn render_thumbnail(
        self: &Rc<Self>,
        jig: JigId,
        module: Option<LiteModule>,
        title: &str,
    ) -> Dom {
        let state = self;
        html!("button", {
            .class("thumbnail")
            .attr("type", "button")
            .attr("aria-label", &format!("Play {title}"))
            .child(ModuleThumbnail::new(
                jig.into(),
                module,
                ThumbnailFallback::Asset,
                DraftOrLive::Live,
            ).render(None))
            .child(icon("fa-solid fa-play"))
            .event(clone!(state => move |_: events::Click| {
                state.playing.set(Some(jig));
            }))
        })
    }

    pub(super) fn render_player(self: &Rc<Self>, jig: JigId) -> Dom {
        let state = self;
        PlayerPopup::new_default_player_options(
            jig.into(),
            PreviewPopupCallbacks::new(clone!(state => move || state.playing.set(None))),
        )
        .render(None)
    }

    // Windows

    pub(super) fn render_give(self: &Rc<Self>, picker: Rc<Picker>) -> Dom {
        let state = self;
        html!("div", {
            .class("give")
            .child(html!("p", {
                .text("It appears on every student’s page straight away.")
            }))
            .child(html!("div", {
                .class("tools")
                .child(html!("div", {
                    .class("filter")
                    .attr("role", "group")
                    .attr("aria-label", "Where to look")
                    .children([(Source::Mine, "My JIGs"), (Source::Jigzi, "All of Jigzi")].map(|(source, label)| {
                        html!("button", {
                            .attr("type", "button")
                            .attr_signal("aria-pressed", pressed(picker.source.signal_ref(move |now| *now == source)))
                            .text(label)
                            .event(clone!(state, picker => move |_: events::Click| {
                                if picker.source.replace(source) != source {
                                    state.search(&picker, false);
                                }
                            }))
                        })
                    }))
                }))
                .child(html!("form", {
                    .class("search")
                    .attr("role", "search")
                    .event_with_options(&dominator::EventOptions::preventable(), clone!(state, picker => move |e: utils::events::Submit| {
                        e.prevent_default();
                        state.search(&picker, false);
                    }))
                    .child(html!("input" => HtmlInputElement, {
                        .with_node!(input => {
                            .attr("type", "search")
                            .attr("dir", "auto")
                            .attr("placeholder", "Search")
                            .attr("aria-label", "Search JIGs")
                            .event(clone!(state, picker => move |_: events::Input| {
                                let query = input.value().trim().to_owned();
                                let cleared = query.is_empty();
                                if picker.query.replace(query) != "" && cleared {
                                    state.search(&picker, false);
                                }
                            }))
                        })
                    }))
                    .child(html!("button", {
                        .attr("aria-label", "Search")
                        .child(icon("fa-regular fa-magnifying-glass"))
                    }))
                }))
            }))
            .child_signal(picker.found.signal_cloned().map(clone!(state, picker => move |found| {
                Some(match found {
                    Load::Loading => html!("progress", {
                        .attr("aria-label", "Loading")
                    }),
                    Load::Refused(refusal) => html!("p", {
                        .class("note")
                        .attr("role", "alert")
                        .text(refusal.message())
                    }),
                    Load::Ready(jigs) if jigs.is_empty() => html!("p", {
                        .class("note")
                        .attr("role", "status")
                        .text(if !picker.query.lock_ref().is_empty() {
                            "No JIG matches your search."
                        } else {
                            "You haven’t published any JIGs yet. Look through all of Jigzi instead."
                        })
                    }),
                    Load::Ready(jigs) => html!("ul", {
                        .children(jigs.iter().map(|jig| state.render_choice(&picker, jig)))
                    }),
                })
            })))
            .child(html!("div", {
                .class("actions")
                .child(html!("button", {
                    .class("text-button")
                    .attr("type", "button")
                    .style_signal("display", picker.more.signal().map(|more| (!more).then_some("none")))
                    .text("See more")
                    .event(clone!(state, picker => move |_: events::Click| {
                        state.search(&picker, true);
                    }))
                }))
                .child(html!("button", {
                    .class("button")
                    .attr("type", "button")
                    .text("Done")
                    .event(clone!(state => move |_: events::Click| {
                        state.close();
                    }))
                }))
            }))
        })
    }

    fn render_choice(self: &Rc<Self>, picker: &Rc<Picker>, jig: &JigResponse) -> Dom {
        let state = self;
        let class = picker.class;
        let id = jig.id;
        let title = &jig.jig_data.display_name;
        let given = move |given: &Load<Rc<Vec<GivenJig>>>| match given {
            Load::Ready(given) => given
                .iter()
                .any(|given| given.jig.as_ref().is_some_and(|jig| jig.id == id)),
            _ => false,
        };
        html!("li", {
            .child(state.render_thumbnail(id, jig.jig_data.modules.first().cloned(), title))
            .child(html!("div", {
                .child(html!("h3", {
                    .attr("dir", "auto")
                    .text(title)
                }))
                .apply_if(jig.author_name.is_some(), |dom| dom.child(html!("p", {
                    .class("dim")
                    .text("by ")
                    .child(html!("bdi", {
                        .text(jig.author_name.as_deref().unwrap_or_default())
                    }))
                })))
            }))
            .child(html!("button", {
                .class("button")
                .attr("type", "button")
                .attr_signal("aria-label", state.given.signal_ref(clone!(title => move |all| {
                    Some(if given(all) { format!("{title} is given") } else { format!("Give {title}") })
                })))
                .prop_signal("disabled", map_ref! {
                    let busy = state.busy.signal(),
                    let given = state.given.signal_ref(given) => *busy || *given
                })
                .text_signal(state.given.signal_ref(move |all| if given(all) { "✓ Given" } else { "Give" }))
                .event(clone!(state, jig => move |_: events::Click| {
                    state.give(class, &jig);
                }))
            }))
        })
    }

    pub(super) fn render_instructions(self: &Rc<Self>, class: ClassId, given: Rc<GivenJig>) -> Dom {
        let state = self;
        let text = Mutable::new(given.instructions.clone());
        let audio = Rc::new(Cell::new(given.instructions_audio));
        let problem = Mutable::new(None);
        let recorder = AudioInput::new(
            AudioInputOptions::new(Some(always(audio.get().map(|id| Audio {
                id,
                lib: MediaLibrary::User,
            })))),
            AudioInputCallbacks::new(
                Some(clone!(audio => move |new: Audio| audio.set(Some(new.id)))),
                Some(clone!(audio => move || audio.set(None))),
            )
            // A toast would be behind the window
            .on_no_microphone(clone!(problem => move |text| problem.set(Some(text.to_owned())))),
        );
        let is_recording = clone!(recorder => move || recorder.mode.signal_ref(|mode| {
            matches!(mode, AudioInputMode::Recording | AudioInputMode::Uploading)
        }));
        html!("div", {
            .child(html!("p", {
                .text("Students see these before they play ")
                .child(html!("bdi", {
                    .text(&given.title)
                }))
                .text(".")
            }))
            .child(HebrewButtons::for_field(Kind::Reveal, "textarea").render(None))
            .child(html!("label", {
                .class("field")
                .text("Instructions")
                .child(html!("textarea" => HtmlTextAreaElement, {
                    .with_node!(area => {
                        .attr("dir", "auto")
                        .attr("rows", "4")
                        .attr("maxlength", &MAX_INSTRUCTIONS_CHARS.to_string())
                        .attr("placeholder", "Match each Hebrew word to its picture.")
                        .prop("value", &given.instructions)
                        .event(clone!(text => move |_: events::Input| {
                            text.set(area.value());
                        }))
                    })
                }))
            }))
            .child(html!("div", {
                .class("say")
                .attr("role", "group")
                .attr("aria-label", "Say the instructions")
                .child(html!("p", {
                    .text("Say them too, for students who can’t read yet")
                }))
                .child(AudioInput::render(Rc::clone(&recorder), None))
                .child(render_error(&problem))
            }))
            .future(is_recording().for_each(clone!(problem => move |recording| {
                if recording {
                    problem.set(None);
                }
                async {}
            })))
            // Lets go of the microphone
            .after_removed(clone!(recorder => move |_| recorder.recorder.close()))
            .child(html!("div", {
                .class("actions")
                .child(state.cancel_button("Cancel"))
                .child(html!("button", {
                    .class("button")
                    .attr("type", "button")
                    .prop_signal("disabled", map_ref! {
                        let busy = state.busy.signal(),
                        let recording = is_recording() => *busy || *recording
                    })
                    .text("Save")
                    .event(clone!(state => move |_: events::Click| {
                        state.save_instructions(class, &given, text.get_cloned(), audio.get());
                    }))
                }))
            }))
        })
    }
}

impl Source {
    pub fn is_mine(self) -> bool {
        self == Self::Mine
    }
}
