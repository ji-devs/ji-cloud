//! Recording a voice: record, stop, listen, record again, delete.

use std::{cell::Cell, rc::Rc};

use components::audio::input::recorder::AudioRecorder;
use dominator::{clone, events, html, Dom};
use futures_signals::{
    map_ref,
    signal::{Mutable, Signal, SignalExt},
};
use gloo_timers::future::TimeoutFuture;
use once_cell::unsync::OnceCell;
use shared::domain::module::body::Audio;
use utils::{events::Ended, path::audio_lib_url};
use wasm_bindgen_futures::spawn_local;

use super::Studio;
use crate::kidzone::{aloud, api, dom::icon};

/// Longest recording
const SECONDS: u32 = 60;

const NO_MICROPHONE: &str =
    "Jigzi can’t hear you. Let it use the microphone, or ask your teacher for help.";
const NOT_SAVED: &str = "Your recording wasn’t saved. Check the internet and record it again.";
const NOT_PLAYED: &str = "Your recording can’t play right now. Try again soon.";

/// The microphone, which lets go of it when the student leaves the studio. Made when it's first
/// used.
#[derive(Default)]
pub struct Recorder(OnceCell<Rc<AudioRecorder>>);

impl Recorder {
    fn get(&self) -> Rc<AudioRecorder> {
        Rc::clone(self.0.get_or_init(Default::default))
    }
}

impl Drop for Recorder {
    fn drop(&mut self) {
        if let Some(recorder) = self.0.get() {
            recorder.close();
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Doing {
    Nothing,
    /// Waiting for the microphone
    Starting,
    Recording,
    Saving,
    Playing,
}

/// One thing that can have a recording.
pub struct Voice {
    pub audio: Mutable<Option<Audio>>,
    /// The JIG can do without it
    optional: bool,
    doing: Mutable<Doing>,
    seconds: Mutable<u32>,
    /// Counts the recordings that were stopped, by the button or by the clock
    stopped: Cell<u32>,
}

impl Default for Voice {
    fn default() -> Self {
        Self::new(None)
    }
}

impl Voice {
    pub fn new(audio: Option<Audio>) -> Self {
        Self {
            audio: Mutable::new(audio),
            optional: false,
            doing: Mutable::new(Doing::Nothing),
            seconds: Default::default(),
            stopped: Default::default(),
        }
    }

    pub fn optional(audio: Option<Audio>) -> Self {
        Self {
            optional: true,
            ..Self::new(audio)
        }
    }

    pub fn is_recorded(&self) -> impl Signal<Item = bool> {
        self.audio.signal_ref(Option::is_some)
    }

    fn start(self: &Rc<Self>, studio: &Rc<Studio>) {
        if studio.recording.replace(true) {
            return;
        }
        studio.error.set(None);
        // Or it would be in the recording
        aloud::stop();
        self.doing.set(Doing::Starting);
        let (state, studio) = (Rc::clone(self), Rc::clone(studio));
        spawn_local(async move {
            if studio.recorder.get().start().await.is_err() {
                state.doing.set(Doing::Nothing);
                studio.recording.set(false);
                studio.error.set(Some(NO_MICROPHONE));
                return;
            }
            let stopped = state.stopped.get();
            state.seconds.set(0);
            state.doing.set(Doing::Recording);
            while state.seconds.get() < SECONDS {
                TimeoutFuture::new(1000).await;
                if state.stopped.get() != stopped {
                    return;
                }
                state.seconds.replace_with(|seconds| *seconds + 1);
            }
            state.stop(&studio);
        });
    }

    fn stop(self: &Rc<Self>, studio: &Rc<Studio>) {
        if self.doing.replace(Doing::Saving) != Doing::Recording {
            return;
        }
        self.stopped.set(self.stopped.get() + 1);
        let (state, studio) = (Rc::clone(self), Rc::clone(studio));
        spawn_local(async move {
            let saved = match studio.recorder.get().stop().await {
                Ok(file) => api::upload_recording(&file).await.ok(),
                Err(_) => None,
            };
            match saved {
                Some(audio) => {
                    state.audio.set(Some(audio));
                    studio.change();
                }
                None => studio.error.set(Some(NOT_SAVED)),
            }
            state.doing.set(Doing::Nothing);
            studio.recording.set(false);
        });
    }

    /// `what` it belongs to, such as "place 2", for screen readers.
    pub fn render(self: &Rc<Self>, studio: &Rc<Studio>, what: String) -> Dom {
        let state = self;
        html!("div", {
            .class("voice")
            .attr("role", "group")
            .attr("aria-label", &format!("Recording for {what}"))
            .child_signal(map_ref! {
                let doing = state.doing.signal(),
                let recorded = state.is_recorded() =>
                (*doing, *recorded)
            }.map(clone!(state, studio => move |(doing, recorded)| {
                Some(html!("div", {
                    .class("choices")
                    .children(state.render_buttons(&studio, doing, recorded))
                }))
            })))
        })
    }

    fn render_buttons(
        self: &Rc<Self>,
        studio: &Rc<Studio>,
        doing: Doing,
        recorded: bool,
    ) -> Vec<Dom> {
        let state = self;
        let button = |class: &str, picture: &str, label: &str, click: Box<dyn Fn()>| {
            html!("button", {
                .class(["choice", class])
                .attr("type", "button")
                .child(icon(picture))
                .text(label)
                .event(move |_: events::Click| click())
            })
        };
        // Only one recording at a time
        let record = |label: &str| {
            html!("button", {
                .class("choice")
                .attr("type", "button")
                .prop_signal("disabled", studio.is_busy())
                .child(icon("fa-solid fa-microphone"))
                .text(label)
                .event(clone!(state, studio => move |_: events::Click| state.start(&studio)))
            })
        };
        match doing {
            Doing::Starting | Doing::Saving => vec![html!("p", {
                .class("tip")
                .attr("role", "status")
                .text(if doing == Doing::Saving { "Saving…" } else { "Getting the microphone…" })
            })],
            Doing::Recording => vec![
                button(
                    "stop",
                    "fa-solid fa-stop",
                    "Stop",
                    Box::new(clone!(state, studio => move || state.stop(&studio))),
                ),
                html!("p", {
                    .class("tip")
                    .text_signal(state.seconds.signal().map(|seconds| {
                        format!("Recording… {seconds} of {SECONDS} seconds")
                    }))
                }),
            ],
            Doing::Playing => vec![
                button(
                    "listen",
                    "fa-solid fa-stop",
                    "Stop",
                    Box::new(clone!(state => move || state.doing.set(Doing::Nothing))),
                ),
                html!("audio", {
                    .attr("autoplay", "")
                    .apply(|dom| match &*state.audio.lock_ref() {
                        Some(audio) => dom.attr("src", &audio_lib_url(audio.lib, audio.id)),
                        None => dom,
                    })
                    .event(clone!(state => move |_: Ended| state.doing.set(Doing::Nothing)))
                    .event(clone!(state, studio => move |_: events::Error| {
                        state.doing.set(Doing::Nothing);
                        studio.error.set(Some(NOT_PLAYED));
                    }))
                }),
            ],
            Doing::Nothing if recorded => {
                let mut buttons = vec![
                    button(
                        "listen",
                        "fa-solid fa-play",
                        "Listen",
                        Box::new(clone!(state => move || state.doing.set(Doing::Playing))),
                    ),
                    record("Record again"),
                ];
                // Young students can't write instead, so most of theirs are needed
                if !studio.young || state.optional {
                    buttons.push(html!("button", {
                        .class("text-button")
                        .attr("type", "button")
                        .text("Delete recording")
                        .event(clone!(state, studio => move |_: events::Click| {
                            state.audio.set(None);
                            studio.change();
                        }))
                    }));
                }
                buttons
            }
            Doing::Nothing => vec![record("Record")],
        }
    }
}
