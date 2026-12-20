use super::state::*;
use crate::strings::*;
use components::module::_common::edit::prelude::*;
use dominator::{clone, html, Dom};
use futures_signals::signal::SignalExt;
use std::rc::Rc;
use utils::events;

impl DomRenderable for Overlay {
    fn render(state: Rc<Overlay>) -> Dom {
        let base = state.base.clone();
        html!("empty-fragment", {
            .child_signal(base.pending.signal_ref(|p| p.is_some()).dedupe().map(clone!(base => move |pending| {
                pending.then(|| html!("modal-confirm", {
                    .prop("title", STR_REPLACE_TITLE)
                    .prop("content", STR_REPLACE_CONTENT)
                    .prop("cancel_text", STR_KEEP)
                    .prop("confirm_text", STR_REPLACE)
                    .event(clone!(base => move |_: events::CustomCancel| base.resolve_pending(false)))
                    .event(clone!(base => move |_: events::CustomConfirm| base.resolve_pending(true)))
                }))
            })))
        })
    }
}
