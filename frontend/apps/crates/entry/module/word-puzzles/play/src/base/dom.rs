use super::{game::dom::render as render_game, state::*};
use components::{backgrounds::dom::render_backgrounds_raw, module::_common::play::prelude::*};
use dominator::{clone, html, Dom};
use futures_signals::signal::SignalExt;
use std::rc::Rc;

/// The stage colour under a theme without a background picture
const STAGE_BG: &str = "#e7f0fe";

impl DomRenderable for Base {
    fn render(state: Rc<Base>) -> Dom {
        html!("empty-fragment", {
            .prop("slot", "main")
            .style("display", "contents")
            // An incomplete module has nothing to play: end it
            .future(state.module_phase.signal_cloned().for_each(clone!(state => move |phase| {
                if !state.is_playable() && state.can_play(&phase) {
                    state.finish();
                }
                async {}
            })))
            .child(html!("div", {
                .style("position", "absolute")
                .style("inset", "0")
                .style("background", STAGE_BG)
            }))
            .child(render_backgrounds_raw(&state.backgrounds, state.theme_id, None))
            // stickers stay empty in this module
            .child_signal(state.game.signal_cloned().map(|game| game.map(render_game)))
        })
    }
}
