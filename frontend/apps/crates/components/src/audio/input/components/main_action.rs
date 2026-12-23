use super::super::actions::file_change;
use crate::audio::input::{
    actions,
    state::{AudioInput, AudioInputAddMethod, AudioInputMode},
};
use dominator::{clone, html, Dom};
use std::rc::Rc;
use utils::prelude::*;
use wasm_bindgen_futures::spawn_local;

const NO_MICROPHONE: &str =
    "Couldn't use the microphone. Check that your browser allows it for this site.";

pub fn render(state: Rc<AudioInput>, mode: AudioInputMode, add_method: AudioInputAddMethod) -> Dom {
    if let AudioInputMode::Uploading = mode {
        html!("button-rect", {
            .prop("slot", "main-action")
            .prop("kind", "text")
            .prop("color", "blue")
            .text("Cancel")
            .event(clone!(state => move |_: events::Click| {
                actions::cancel_upload(Rc::clone(&state));
            }))
        })
    } else {
        html!("audio-input-action", {
            .prop("slot", "main-action")
            .prop("kind", {

                match mode {
                    AudioInputMode::Empty => {
                        match add_method {
                            AudioInputAddMethod::Record => String::from("record"),
                            AudioInputAddMethod::Upload => String::from("add-sound"),
                        }
                    },
                    AudioInputMode::Recording => String::from("stop"),
                    AudioInputMode::Stopped(_) => String::from("play"),
                    AudioInputMode::Playing(_) => String::from("stop"),
                    AudioInputMode::Uploading => panic!("Imposible"),
                }
            })
            .event(clone!(state, mode => move |_: events::Click| {
                match mode.clone() {
                    AudioInputMode::Empty => {
                        match add_method {
                            AudioInputAddMethod::Record => {
                                spawn_local(clone!(state => async move {
                                    match state.recorder.start().await {
                                        Ok(()) => state.mode.set_neq(AudioInputMode::Recording),
                                        Err(_) => (state.callbacks.on_no_microphone)(NO_MICROPHONE),
                                    }
                                }));
                            }
                            AudioInputAddMethod::Upload => {
                                state.mode.set_neq(AudioInputMode::Empty);
                                state.add_method.set(AudioInputAddMethod::Record);
                            }
                        }
                    },
                    AudioInputMode::Recording => {
                        spawn_local(clone!(state => async move {
                            match state.recorder.stop().await {
                                Ok(file) => file_change(state.clone(), file).await,
                                Err(_) => state.mode.set_neq(AudioInputMode::Empty),
                            }
                        }));
                    },
                    AudioInputMode::Stopped(audio) => {
                        state.mode.set(AudioInputMode::Playing(audio));
                    },
                    AudioInputMode::Playing(audio) => {
                        state.mode.set_neq(AudioInputMode::Stopped(audio));
                    },
                    AudioInputMode::Uploading => panic!("Should not be posible"),
                };
            }))
        })
    }
}
