//! Listening instead of reading: buttons that read the screen aloud, and ones that play what
//! somebody recorded.
//!
//! The screens are read by a voice on the student's own device. Voices that send the words to
//! another company are never used, so the button isn't there on a device without its own.

use std::rc::Rc;

use dominator::{clone, events, html, Dom};
use futures_signals::signal::{Mutable, SignalExt};
use gloo_timers::future::TimeoutFuture;
use shared::domain::module::body::{word_puzzles::is_hebrew_letter, Audio};
use utils::{events::Ended, path::audio_lib_url};
use wasm_bindgen::JsCast;
use web_sys::{SpeechSynthesis, SpeechSynthesisUtterance, SpeechSynthesisVoice};

use super::dom::icon;

fn speech() -> Option<SpeechSynthesis> {
    // Fails in a browser that can't speak
    web_sys::window()?.speech_synthesis().ok()
}

/// A voice on this device for these words.
fn voice(words: &str) -> Option<SpeechSynthesisVoice> {
    let language = if words.chars().any(is_hebrew_letter) {
        // Older systems use the old code
        ["he", "iw"]
    } else {
        ["en", "en"]
    };
    speech()?
        .get_voices()
        .iter()
        .map(JsCast::unchecked_into::<SpeechSynthesisVoice>)
        .find(|voice| {
            voice.local_service() && language.contains(&voice.lang().get(..2).unwrap_or_default())
        })
}

pub(super) fn stop() {
    if let Some(speech) = speech() {
        speech.cancel();
    }
}

/// The parts that this device has a voice for. A sentence at a time, because some browsers stop in
/// the middle of a long text, and because a teacher may mix languages.
fn parts(words: &str) -> Vec<(&str, SpeechSynthesisVoice)> {
    words
        .split_inclusive(['.', '!', '?', '\n'])
        .map(str::trim)
        .filter(|part| !part.is_empty())
        .filter_map(|part| Some((part, voice(part)?)))
        .collect()
}

fn speak(words: &str) {
    let Some(speech) = speech() else {
        return;
    };
    speech.cancel();
    // Capitals would be spelled out
    for (part, voice) in parts(&words.replace("JIG", "jig")) {
        let Ok(utterance) = SpeechSynthesisUtterance::new_with_text(part) else {
            return;
        };
        utterance.set_lang(&voice.lang());
        utterance.set_voice(Some(&voice));
        speech.speak(&utterance);
    }
}

/// Reads `words` aloud. They're looked up when it's pressed, for what changes on the screen.
/// Leaving the screen stops it.
pub(super) fn speaker(words: impl Fn() -> String + 'static) -> Dom {
    let can_speak = Mutable::new(false);
    let words = Rc::new(words);
    html!("button", {
        .class("speaker")
        .attr("type", "button")
        .attr("aria-label", "Read this aloud")
        .style_signal("display", can_speak.signal().map(|can| (!can).then_some("none")))
        .future(clone!(words => async move {
            // Browsers take a moment to find their voices
            for wait in [0, 100, 400, 1500, 3000] {
                TimeoutFuture::new(wait).await;
                if !parts(&words()).is_empty() {
                    return can_speak.set(true);
                }
            }
        }))
        .child(icon("fa-solid fa-volume"))
        .event(move |_: events::Click| speak(&words()))
        .after_removed(|_| stop())
    })
}

/// Plays a recording, and stops it when pressed again.
pub(super) fn listen(audio: &Audio) -> Dom {
    let url = audio_lib_url(audio.lib, audio.id);
    let playing = Mutable::new(false);
    let failed = Mutable::new(false);
    html!("div", {
        .class("listen")
        .child(html!("button", {
            .class("button")
            .class("quiet")
            .attr("type", "button")
            .children_signal_vec(playing.signal().map(|playing| {
                let (name, label) = if playing {
                    ("fa-solid fa-stop", "Stop")
                } else {
                    ("fa-solid fa-volume", "Listen")
                };
                vec![icon(name), dominator::text(label)]
            }).to_signal_vec())
            .event(clone!(playing, failed => move |_: events::Click| {
                stop();
                failed.set_neq(false);
                playing.set(!playing.get());
            }))
        }))
        .child(html!("p", {
            .attr("role", "status")
            .text_signal(failed.signal().map(|failed| {
                if failed { "It can’t play right now. Try again soon." } else { "" }
            }))
        }))
        .child_signal(playing.signal().map(move |now| now.then(|| html!("audio", {
            .attr("autoplay", "")
            .attr("src", &url)
            .event(clone!(playing => move |_: Ended| playing.set(false)))
            .event(clone!(playing, failed => move |_: events::Error| {
                playing.set(false);
                failed.set(true);
            }))
        }))))
    })
}

/// A heading and the button that reads it aloud, next to each other.
pub(super) fn said(heading: Dom, words: impl Fn() -> String + 'static) -> Dom {
    html!("div", {
        .class("said")
        .child(heading)
        .child(speaker(words))
    })
}
