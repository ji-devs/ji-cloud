use std::rc::Rc;

use dominator::{clone, html, with_node, Dom};
use futures_signals::{
    map_ref,
    signal::{Signal, SignalExt},
};
use shared::domain::image::generate::{
    ImageGenerationShape, ImageGenerationStyle, GENERATE_OPTION_COUNT, MAX_GENERATE_PROMPT_CHARS,
};
use utils::prelude::*;
use web_sys::HtmlTextAreaElement;

use super::state::{GenerateStep, ImageGenerate};
use crate::image::search::ImageSearch;

const STR_BACK: &str = "Back";
const STR_GENERATE_IMAGES: &str = "Generate 4 images";
const STR_GENERATE_BACKGROUNDS: &str = "Generate 4 backgrounds";
const STR_USE_IMAGE: &str = "Use this image";
const STR_USE_BACKGROUND: &str = "Use as background";
const STR_SAVING: &str = "Saving…";
const STR_CANCEL: &str = "Cancel";
const STR_TRY_AGAIN: &str = "Try again";
const STR_EDIT: &str = "Edit";

impl ImageGenerate {
    pub fn is_closed(&self) -> impl Signal<Item = bool> {
        self.step
            .signal_ref(|step| *step == GenerateStep::Closed)
            .dedupe()
    }

    /// The card in the picker that opens this.
    pub fn render_card(self: &Rc<Self>, search: &Rc<ImageSearch>) -> Dom {
        let state = self;
        html!("image-generate-card", {
            .prop("slot", "generate")
            .prop("mode", state.mode())
            .prop_signal("query", search.query.signal_ref(|query| query.trim().to_string()))
            .event(clone!(state, search => move |_: events::Click| {
                state.open(&search.query.lock_ref());
            }))
        })
    }

    /// Everything after the card. Takes the picker's place while it's open.
    pub fn render(self: &Rc<Self>, search: &Rc<ImageSearch>) -> Dom {
        let state = self;
        html!("image-generate", {
            .prop("mode", state.mode())
            .prop_signal("step", state.step.signal().map(GenerateStep::to_str))
            .child(html!("fa-button", {
                .prop("slot", "back")
                .prop("icon", "fa-regular fa-chevron-left")
                .prop("title", STR_BACK)
                .style("padding", "12px")
                .event(clone!(state => move |_: events::Click| {
                    state.show(GenerateStep::Closed);
                }))
            }))
            .child(state.render_prompt())
            .children(state.render_styles())
            .children(state.render_shapes())
            .child(html!("input-switch", {
                .prop("slot", "transparent")
                .prop("enabled", state.transparent.get())
                .event(clone!(state => move |evt: events::CustomToggle| {
                    state.transparent.set_neq(evt.value());
                }))
            }))
            .child(html!("bdi", {
                .prop("slot", "summary")
                .text_signal(state.summary_signal())
            }))
            .children_signal_vec(state.made.signal_cloned().map(clone!(state => move |made| {
                match made {
                    None => (0..GENERATE_OPTION_COUNT)
                        .map(|_| html!("image-generate-option", {
                            .prop("slot", "options")
                            .prop("mode", state.mode())
                        }))
                        .collect(),
                    Some(made) => made
                        .options
                        .iter()
                        .enumerate()
                        .map(|(index, url)| state.render_option(index, url))
                        .collect::<Vec<_>>(),
                }
            })).to_signal_vec())
            .child_signal(state.error.signal().map(|error| {
                error.map(|error| html!("p", {
                    .prop("slot", "error")
                    .attr("role", "alert")
                    .text(error)
                }))
            }))
            .children_signal_vec(state.step.signal().map(clone!(state, search => move |step| {
                state.render_actions(step, &search)
            })).to_signal_vec())
        })
    }

    fn render_prompt(self: &Rc<Self>) -> Dom {
        let state = self;
        html!("textarea" => HtmlTextAreaElement, {
            .prop("slot", "prompt")
            .prop("rows", 3)
            .attr("dir", "auto")
            .attr("maxlength", &MAX_GENERATE_PROMPT_CHARS.to_string())
            .attr("aria-label", match state.background {
                true => "Describe your background",
                false => "Describe your image",
            })
            .prop_signal("value", state.prompt.signal_cloned())
            .with_node!(textarea => {
                .event(clone!(state => move |_: events::Input| {
                    state.prompt.set_neq(textarea.value());
                }))
            })
        })
    }

    fn render_styles(self: &Rc<Self>) -> Vec<Dom> {
        let state = self;
        let styles = match state.background {
            true => ImageGenerationStyle::BACKGROUND,
            false => ImageGenerationStyle::IMAGE,
        };
        styles
            .into_iter()
            .map(|style| {
                html!("image-generate-chip", {
                    .prop("slot", "styles")
                    .prop("label", style.label())
                    .prop_signal("selected", state.style.signal().map(move |selected| selected == style))
                    .event(clone!(state => move |_: events::Click| {
                        state.style.set_neq(style);
                    }))
                })
            })
            .collect()
    }

    fn render_shapes(self: &Rc<Self>) -> Vec<Dom> {
        let state = self;
        if state.background {
            return vec![];
        }
        ImageGenerationShape::IMAGE
            .into_iter()
            .map(|shape| {
                html!("image-generate-chip", {
                    .prop("slot", "shapes")
                    .prop("label", shape.label())
                    .prop("shape", shape.to_string())
                    .prop_signal("selected", state.shape.signal().map(move |selected| selected == shape))
                    .event(clone!(state => move |_: events::Click| {
                        state.shape.set_neq(shape);
                    }))
                })
            })
            .collect()
    }

    /// What was asked for, e.g. “a happy whale” · Cartoon · Square
    fn summary_signal(&self) -> impl Signal<Item = String> {
        map_ref! {
            let prompt = self.prompt.signal_cloned(),
            let style = self.style.signal(),
            let shape = self.shape.signal() => {
                format!("“{}” · {} · {}", prompt.trim(), style.label(), shape.label())
            }
        }
    }

    fn render_option(self: &Rc<Self>, index: usize, url: &str) -> Dom {
        let state = self;
        html!("image-generate-option", {
            .prop("slot", "options")
            .prop("mode", state.mode())
            .prop("src", url)
            .prop("label", format!("Option {}", index + 1))
            .prop_signal("selected", state.picked.signal().map(move |picked| picked == index))
            .event(clone!(state => move |_: events::Click| {
                if !state.saving.get() {
                    state.picked.set_neq(index);
                }
            }))
        })
    }

    fn render_actions(self: &Rc<Self>, step: GenerateStep, search: &Rc<ImageSearch>) -> Vec<Dom> {
        let state = self;
        match step {
            GenerateStep::Closed => vec![],
            GenerateStep::Describe => vec![html!("button-rect", {
                .prop("slot", "main-action")
                .prop("color", "blue")
                .prop("size", "large")
                .prop_signal("disabled", state.prompt.signal_ref(|prompt| prompt.trim().is_empty()))
                .child(html!("fa-icon", {
                    .prop("icon", "fa-solid fa-sparkles")
                }))
                .text(match state.background {
                    true => STR_GENERATE_BACKGROUNDS,
                    false => STR_GENERATE_IMAGES,
                })
                .event(clone!(state => move |_: events::Click| {
                    state.generate();
                }))
            })],
            GenerateStep::Drawing => vec![html!("button-rect", {
                .prop("slot", "main-action")
                .prop("color", "blue")
                .prop("kind", "outline")
                .text(STR_CANCEL)
                .event(clone!(state => move |_: events::Click| {
                    state.show(GenerateStep::Describe);
                }))
            })],
            GenerateStep::Results => vec![
                html!("button-rect", {
                    .prop("slot", "main-action")
                    .prop("color", "blue")
                    .prop("size", "large")
                    .prop_signal("disabled", state.saving.signal())
                    .text_signal(state.saving.signal().map(clone!(state => move |saving| {
                        match (saving, state.background) {
                            (true, _) => STR_SAVING,
                            (false, true) => STR_USE_BACKGROUND,
                            (false, false) => STR_USE_IMAGE,
                        }
                    })))
                    .event(clone!(state, search => move |_: events::Click| {
                        state.use_picked(&search);
                    }))
                }),
                html!("button-rect", {
                    .prop("slot", "actions")
                    .prop("color", "blue")
                    .prop("kind", "outline")
                    .prop_signal("disabled", state.saving.signal())
                    .text(STR_TRY_AGAIN)
                    .event(clone!(state => move |_: events::Click| {
                        state.generate();
                    }))
                }),
                html!("button-rect", {
                    .prop("slot", "actions")
                    .prop("color", "blue")
                    .prop("kind", "outline")
                    .prop_signal("disabled", state.saving.signal())
                    .text(STR_EDIT)
                    .event(clone!(state => move |_: events::Click| {
                        state.show(GenerateStep::Describe);
                    }))
                }),
            ],
        }
    }
}
