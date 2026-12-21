//! "Save copy as a new image": a new, unpublished image made from the current variation. The
//! original image and its jigs don't change.

use super::state::*;
use dominator::{clone, html, Dom};
use futures_signals::{map_ref, signal::Mutable};
use shared::domain::image::{ai_edit::ImageAiSaveRequest, ImageSize};
use std::rc::Rc;
use utils::events;

const STR_NAME: &str = "New image name";
const STR_DESCRIPTION: &str = "Description";
const STR_STYLES: &str = "Styles & age ranges";
const STR_CATEGORIES: &str = "Categories";
const STR_TAGS: &str = "Tags (internal)";
const STR_PREMIUM: &str = "Premium";
const STR_CANCEL: &str = "Cancel";
const STR_SAVE: &str = "Save as new image";
const STR_STICKER_WARNING: &str = "This is a sticker, but this variation has no transparent background, so it will show as a rectangle in jigs. To keep a transparent background, ask the assistant to remove the background first. You can still save it.";

pub fn render(state: &Rc<AiEdit>) -> Dom {
    let source_name = state.image.name.get_cloned();
    let name = Mutable::new(format!("{source_name} – AI copy"));
    let description = Mutable::new(true);
    let styles = Mutable::new(true);
    let categories = Mutable::new(true);
    let tags = Mutable::new(true);
    let premium = Mutable::new(true);
    let saving = Mutable::new(false);

    let current = state.current();
    let source = state.source();
    let is_sticker = state.image.orig.size == ImageSize::Sticker;
    let warning = match &current {
        Some(v) if is_sticker && !v.has_alpha => STR_STICKER_WARNING,
        _ => "",
    };

    let check = |label: &str, value: &Mutable<bool>| {
        html!("input-checkbox", {
            .prop("slot", "checks")
            .prop("label", label)
            .prop_signal("checked", value.signal())
            .event(clone!(value => move |evt: events::CustomToggle| value.set_neq(evt.value())))
        })
    };

    html!("image-ai-edit-save", {
        .prop("slot", "modal")
        .prop("note", format!(
            "'{source_name}' and any jig that uses it won't change. Jigs only use the new image when someone picks it."
        ))
        .prop("warning", warning)
        .apply_if(source.is_some(), |dom| {
            let source = source.clone().unwrap();
            dom.child(html!("img", {
                .prop("slot", "before")
                .attr("src", &state.url(&source))
                .attr("title", "Source")
            }))
        })
        .apply_if(current.is_some(), |dom| {
            let current = current.clone().unwrap();
            dom.child(html!("img", {
                .prop("slot", "after")
                .attr("src", &state.url(&current))
                .attr("title", &current.label)
            }))
        })
        .children(&mut [
            html!("input-text-underline", {
                .prop("slot", "name")
                .prop("label", STR_NAME)
                .prop_signal("value", name.signal_cloned())
                .event(clone!(name => move |evt: events::CustomInput| name.set_neq(evt.value())))
                .event(clone!(name => move |evt: events::CustomChange| name.set_neq(evt.value())))
            }),
            check(STR_DESCRIPTION, &description),
            check(STR_STYLES, &styles),
            check(STR_CATEGORIES, &categories),
            check(STR_TAGS, &tags),
            check(STR_PREMIUM, &premium),
            html!("button-rect", {
                .prop("slot", "cancel")
                .prop("kind", "text")
                .prop("color", "blue")
                .text(STR_CANCEL)
                .event(clone!(state => move |_: events::Click| state.save_open.set_neq(false)))
            }),
            html!("button-rect", {
                .prop("slot", "save")
                .prop("color", "red")
                .text(STR_SAVE)
                .prop_signal("disabled", map_ref! {
                    let name = name.signal_ref(|n| n.trim().is_empty()),
                    let saving = saving.signal() =>
                        *name || *saving
                })
                .event(clone!(state, name, description, styles, categories, tags, premium, saving => move |_: events::Click| {
                    let Some(current) = state.current() else { return };
                    let name = name.get_cloned().trim().to_owned();
                    if name.is_empty() || saving.get() || current.is_source {
                        return;
                    }
                    state.save(ImageAiSaveRequest {
                        variation_id: current.id,
                        name,
                        copy_description: description.get(),
                        copy_styles_age_ranges: styles.get(),
                        copy_categories: categories.get(),
                        copy_tags: tags.get(),
                        copy_premium: premium.get(),
                    }, saving.clone());
                }))
            }),
        ])
    })
}
