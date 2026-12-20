use super::state::*;
use crate::{base::state::*, strings::*};
use components::module::_common::edit::prelude::*;
use dominator::{clone, html, Dom};
use futures_signals::signal::SignalExt;
use serde::Serialize;
use std::rc::Rc;
use tracing_common::events::{TracingAction, TracingAddLanguage, TracingPictures};
use utils::{events, unwrap::UnwrapJiExt};
use wasm_bindgen::JsValue;

fn js<T: Serialize>(value: &T) -> JsValue {
    serde_wasm_bindgen::to_value(value).unwrap_ji()
}

#[derive(Serialize)]
struct Picture {
    url: String,
}

#[derive(Serialize)]
struct Managed {
    id: String,
    name: String,
    hidden: bool,
}

impl DomRenderable for Overlay {
    fn render(state: Rc<Overlay>) -> Dom {
        let base = state.base.clone();
        html!("empty-fragment", {
            .child_signal(base.pending.signal_cloned().map(clone!(base => move |pending| {
                pending.map(|pending| html!("modal-confirm", {
                    .prop("title", STR_REPLACE_TITLE)
                    .prop("content", format!("{STR_REPLACE_PREFIX} {} {STR_REPLACE_SUFFIX}", pending.item_count))
                    .prop("cancel_text", STR_CANCEL)
                    .prop("confirm_text", STR_REPLACE)
                    .event(clone!(base => move |_: events::CustomCancel| base.pending.set(None)))
                    .event(clone!(base, pending => move |_: events::CustomConfirm| {
                        base.apply_source(pending.source.clone());
                    }))
                }))
            })))
            .child_signal(base.dialog.signal_cloned().map(clone!(base => move |dialog| {
                dialog.map(|dialog| match dialog {
                    Dialog::AddLanguage(dialog) => render_add_language(base.clone(), dialog),
                    Dialog::ManageLanguages(manage) => render_manage(base.clone(), manage),
                })
            })))
        })
    }
}

fn render_add_language(base: Rc<Base>, dialog: Rc<AddLanguageState>) -> Dom {
    html!("tracing-add-language", {
        .prop_signal("pictures", dialog.pictures.signal_ref(|pictures| {
            let list: Vec<Picture> = pictures.iter().map(|(_, url)| Picture { url: url.clone() }).collect();
            js(&list)
        }))
        .prop_signal("uploading", dialog.uploading.signal())
        .prop_signal("saving", dialog.saving.signal())
        .prop_signal("error", dialog.error.signal_cloned().map(|e| e.unwrap_or_default()))
        .event(clone!(base, dialog => move |evt: TracingPictures| {
            base.upload_pictures(dialog.clone(), evt.files());
        }))
        .event(clone!(base, dialog => move |evt: TracingAddLanguage| {
            base.add_language(dialog.clone(), evt.data());
        }))
        .event(clone!(base => move |evt: TracingAction| {
            if evt.data().kind == "close" {
                base.dialog.set(None);
            }
        }))
    })
}

fn render_manage(base: Rc<Base>, manage: Rc<ManageLanguagesState>) -> Dom {
    html!("tracing-manage-languages", {
        .prop_signal("error", manage.error.signal_cloned().map(|e| e.unwrap_or_default()))
        .prop_signal("alphabets", manage.list.signal_ref(|list| {
            let managed: Vec<Managed> = list.iter().map(|a| Managed {
                id: a.id.to_string(),
                name: a.name.clone(),
                hidden: a.hidden,
            }).collect();
            js(&managed)
        }))
        .event(clone!(base, manage => move |evt: TracingAction| {
            let action = evt.data();
            match action.kind.as_str() {
                "close" => base.dialog.set(None),
                "hide" | "unhide" => {
                    if let Some(id) = action.value.and_then(|v| v.parse().ok()) {
                        base.set_alphabet_hidden(manage.clone(), id, action.kind == "hide");
                    }
                }
                _ => {}
            }
        }))
    })
}
