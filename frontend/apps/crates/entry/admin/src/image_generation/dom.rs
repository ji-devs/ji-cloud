use std::rc::Rc;

use dominator::{clone, html, Dom, DomBuilder};
use futures_signals::signal::SignalExt;
use shared::domain::image::generate::{ImageGenerationModel, GENERATE_OPTION_COUNT};
use utils::{component::Component, events};
use web_sys::ShadowRoot;

use super::ImageGeneration;
use crate::search_settings::{format_count, format_usd};

const STR_TITLE: &str = "AI images";
const STR_INTRO: &str = "Creators can make their own images and backgrounds with \"Generate with AI\" in the image picker. Each time, they get 4 images to choose from.";
const STR_MODEL_HEADING: &str = "Recraft model";
const STR_USE_HEADING: &str = "Last 30 days";
const STR_USE_HINT: &str = "Recraft's charges for these images, not including the safety checks.";
const STR_SAVE: &str = "Save";
const STR_SAVING: &str = "Saving…";
const STR_LOADING: &str = "Loading…";

const MODELS: [ImageGenerationModel; 3] = [
    ImageGenerationModel::Fast,
    ImageGenerationModel::Standard,
    ImageGenerationModel::Pro,
];

const fn model_name(model: ImageGenerationModel) -> &'static str {
    match model {
        ImageGenerationModel::Fast => "Fast (V4.1 Flash)",
        ImageGenerationModel::Standard => "Standard (V4.1)",
        ImageGenerationModel::Pro => "Pro (V4.1 Pro)",
    }
}

const fn model_hint(model: ImageGenerationModel) -> &'static str {
    match model {
        ImageGenerationModel::Fast => "Quickest and cheapest, with less detail",
        ImageGenerationModel::Standard => "Good quality at the size Jigzi shows images",
        ImageGenerationModel::Pro => "The most detail, at twice the size Jigzi needs",
    }
}

fn dollars(micro_usd: i64) -> String {
    format_usd(micro_usd as f64 / 1_000_000.0)
}

impl Component<ImageGeneration> for Rc<ImageGeneration> {
    fn styles() -> &'static str {
        concat!(
            include_str!("../search_settings/styles.css"),
            include_str!("./styles.css")
        )
    }

    fn dom(&self, dom: DomBuilder<ShadowRoot>) -> DomBuilder<ShadowRoot> {
        let state = self;
        state.load();

        dom.child(html!("div", {
            .class("main")
            .child(html!("h1", {
                .text(STR_TITLE)
            }))
            .child(html!("p", {
                .text(STR_INTRO)
            }))
            .child_signal(state.loaded.signal_ref(|loaded| loaded.is_some()).dedupe().map(clone!(state => move |loaded| {
                Some(match loaded {
                    true => state.render_form(),
                    false => html!("p", {
                        .visible_signal(state.error.signal_ref(|error| error.is_none()))
                        .text(STR_LOADING)
                    }),
                })
            })))
            .child_signal(state.error.signal_cloned().map(|error| {
                error.map(|error| html!("p", {
                    .class("error")
                    .attr("role", "alert")
                    .text(&error)
                }))
            }))
        }))
    }
}

impl ImageGeneration {
    fn render_form(self: &Rc<Self>) -> Dom {
        let state = self;
        html!("div", {
            .style("display", "contents")
            .child(html!("section", {
                .child(html!("h2", {
                    .text(STR_MODEL_HEADING)
                }))
                .children(MODELS.into_iter().map(|model| state.render_model(model)))
                .child(html!("button-rect", {
                    .prop("kind", "filled")
                    .prop("color", "blue")
                    .prop_signal("disabled", state.saving.signal())
                    .text_signal(state.saving.signal().map(|saving| {
                        if saving { STR_SAVING } else { STR_SAVE }
                    }))
                    .event(clone!(state => move |_: events::Click| {
                        state.save();
                    }))
                }))
            }))
            .child(html!("section", {
                .child(html!("h2", {
                    .text(STR_USE_HEADING)
                }))
                .child(html!("dl", {
                    .class("stats")
                    .child(html!("dt", { .text("Times used") }))
                    .child(html!("dd", {
                        .text_signal(state.loaded.signal_ref(|loaded| {
                            loaded.as_ref().map(|loaded| format_count(loaded.recent_count)).unwrap_or_default()
                        }))
                    }))
                    .child(html!("dt", { .text("Cost") }))
                    .child(html!("dd", {
                        .text_signal(state.loaded.signal_ref(|loaded| {
                            loaded.as_ref().map(|loaded| dollars(loaded.recent_cost_micro_usd)).unwrap_or_default()
                        }))
                    }))
                }))
                .child(html!("p", {
                    .class("hint")
                    .text(STR_USE_HINT)
                }))
            }))
        })
    }

    fn render_model(self: &Rc<Self>, model: ImageGenerationModel) -> Dom {
        let state = self;
        let price = dollars(model.price_micro_usd() * i64::from(GENERATE_OPTION_COUNT));
        html!("label", {
            .class("model")
            .child(html!("input", {
                .prop("type", "radio")
                .prop("name", "model")
                .prop_signal("checked", state.model.signal().map(move |selected| selected == model))
                .event(clone!(state => move |_: events::Change| {
                    state.model.set_neq(model);
                }))
            }))
            .child(html!("span", {
                .class("model-name")
                .text(model_name(model))
            }))
            .child(html!("span", {
                .class("hint")
                .text(&format!("{}. About {price} each time.", model_hint(model)))
            }))
        })
    }
}
