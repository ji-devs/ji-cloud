use super::{game::dom::render as render_game, state::*};
use components::{
    backgrounds::dom::render_backgrounds_raw, module::_common::play::prelude::*,
    stickers::dom::render_stickers_raw,
};
use dominator::{clone, html, Dom};
use futures_signals::signal::SignalExt;
use std::rc::Rc;

impl DomRenderable for Base {
    fn render(state: Rc<Base>) -> Dom {
        html!("empty-fragment", {
            .prop("slot", "main")
            .style("display", "contents")
            // A module whose items all failed validation has nothing to play: end it
            .future(state.module_phase.signal_cloned().for_each(clone!(state => move |phase| {
                if state.items.is_empty() && state.can_play(&phase) {
                    state.finish();
                }
                async {}
            })))
            .children(&mut [
                render_backgrounds_raw(&state.backgrounds, state.theme_id, None),
                render_stickers_raw(&state.stickers, state.theme_id),
            ])
            // re-rendered when the game changes (next item, try again)
            .child_signal(state.game.signal_cloned().map(|game| game.map(render_game)))
        })
    }
}
