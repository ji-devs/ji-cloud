use std::rc::Rc;

use crate::audio::input::state::{AudioInput, AudioInputMode};
use dominator::{clone, html, Dom};
use futures_signals::signal::SignalExt;
use utils::events;

pub fn render(state: Rc<AudioInput>) -> Dom {
    html!("audio-input-delete", {
        .prop("slot", "delete")
        // `visible_signal` does nothing in the shadow DOM, which some pages use
        .style_signal("display", state.mode.signal_cloned().map(|mode| {
            match mode {
                AudioInputMode::Empty | AudioInputMode::Recording | AudioInputMode::Uploading => Some("none"),
                AudioInputMode::Stopped(_) | AudioInputMode::Playing(_) => None,
            }
        }))
        .event(clone!(state => move |_: events::Click| {
            state.set_audio(None);
        }))
    })
}
