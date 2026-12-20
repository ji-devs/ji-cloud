use super::state::*;
use components::module::{
    _common::edit::prelude::*, _groups::design::edit::theme_background::ThemeBackground,
};
use dominator::{clone, html, Dom};
use futures_signals::signal::SignalExt;
use shared::domain::module::body::word_puzzles::Step;
use std::rc::Rc;

impl DomRenderable for Sidebar {
    fn render(state: Rc<Sidebar>) -> Dom {
        html!("empty-fragment", {
            .future(state.base.step.signal_cloned().dedupe().for_each(clone!(state => move |_step| {
                state.tab_kind.set(None);
                async move {}
            })))
            .style("display", "contents")
            .child_signal(state.base.step.signal_cloned().map(clone!(state => move |step| {
                match step {
                    Step::One => Some(super::content::render(state.base.clone())),
                    Step::Two => Some(
                        ThemeBackground::new(state.base.clone(), state.tab_kind.clone()).render()
                    ),
                    Step::Three => Some(super::settings::render(state.base.clone())),
                    Step::Four => None,
                }
            })))
        })
    }
}
