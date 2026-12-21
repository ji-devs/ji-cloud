use super::state::*;
use crate::images::meta::state::{MutableImage, State as MetaState};
use dominator::{clone, html, with_node, Dom};
use futures_signals::{
    map_ref,
    signal::{Signal, SignalExt},
};
use shared::domain::image::ai_edit::{
    format_usd, ImageAiRun, ImageAiRunStatus, ImageAiSession, ImageAiSessionId, ImageAiVariation,
};
use std::rc::Rc;
use utils::events;
use wasm_bindgen::JsCast;
use web_sys::HtmlTextAreaElement;

const STR_VIEW_SOURCE: &str = "Source";
const STR_VIEW_CURRENT: &str = "Current";
const STR_VIEW_SIDE: &str = "Side by side";
const STR_PAINT: &str = "Paint region";
const STR_BRUSH: &str = "Brush";
const STR_CLEAR_MASK: &str = "Clear mask";
const STR_MAKE_CURRENT: &str = "Make current";
const STR_COMPARE: &str = "Compare with current";
const STR_DOWNLOAD: &str = "Download PNG";
const STR_REMOVE: &str = "Remove variation…";
const STR_SEND: &str = "Send";
const STR_CANCEL: &str = "Cancel";
const STR_TRY_AGAIN: &str = "Try again";
const STR_DISCARD: &str = "Discard copy…";
const STR_BACK: &str = "Back to image";
const STR_SAVE: &str = "Save as new image…";
const STR_PLACEHOLDER: &str = "Describe the change, e.g. \"turn this into a beach ball\"";
const STR_GREETING: &str = "Hi! Tell me how to change this copy: a new style, something to add, remove or replace, or a new background. To change just one part, paint it first with \"Paint region\". Every result is added as a new variation; nothing happens to the original image.";
const EXAMPLES: [&str; 4] = [
    "Make it look like a watercolor painting",
    "Remove the background",
    "Replace the background with a sunny beach",
    "Make it sharper and higher resolution",
];

const STR_REMOVE_TITLE: &str = "Remove variation";
const STR_REMOVE_CONTENT: &str = "This variation is removed from the copy and can't be brought back. The original image and any image already saved from it aren't affected.";
const STR_REMOVE_CONFIRM: &str = "Yes, remove";
const STR_DISCARD_TITLE: &str = "Discard copy";
const STR_DISCARD_CONTENT: &str = "All the variations of this copy are removed. The original image and any images you saved from the copy are kept.";
const STR_DISCARD_CONFIRM: &str = "Yes, discard";
const STR_KEEP: &str = "Keep it";

pub struct AiEditDom {}

impl AiEditDom {
    pub fn render(
        meta: Rc<MetaState>,
        image: Rc<MutableImage>,
        session_id: ImageAiSessionId,
    ) -> Dom {
        let state = AiEdit::new(meta, image, session_id);
        state.load();

        html!("image-meta-section-ai-edit", {
            .prop_signal("imageName", state.image.name.signal_cloned())
            .child(html!("window-loader-block", {
                .prop_signal("visible", state.loader.is_loading())
            }))
            .children(&mut [
                render_toolbar(&state),
                render_preview(&state),
                html!("empty-fragment", {
                    .prop("slot", "variations")
                    .style("display", "contents")
                    .children_signal_vec(state.session.signal_cloned().map(clone!(state => move |session| {
                        session
                            .map(|s| s.variations.iter().map(|v| render_variation(&state, v)).collect())
                            .unwrap_or_default()
                    })).to_signal_vec())
                }),
                render_chat(&state),
                html!("div", {
                    .prop("slot", "status")
                    .text_signal(state.session.signal_ref(|session| {
                        session.as_ref().map(status_line).unwrap_or_default()
                    }))
                }),
                html!("button-rect", {
                    .prop("slot", "footer-actions")
                    .prop("kind", "text")
                    .prop("color", "blue")
                    .text(STR_BACK)
                    .event(clone!(state => move |_: events::Click| {
                        // the copy stays: it's listed under "AI copies of this image"
                        state.meta.session_id.set(None);
                        state.meta.section.set(crate::images::meta::state::Section::Summary);
                    }))
                }),
                html!("button-rect", {
                    .prop("slot", "footer-actions")
                    .prop("kind", "text")
                    .prop("color", "blue")
                    .text(STR_DISCARD)
                    .event(clone!(state => move |_: events::Click| {
                        state.confirm_discard.set_neq(true);
                    }))
                }),
                html!("button-rect", {
                    .prop("slot", "footer-actions")
                    .prop("color", "red")
                    .text(STR_SAVE)
                    .prop_signal("disabled", map_ref! {
                        let current = state.current_signal(),
                        let pending = state.is_pending_signal() =>
                            *pending || current.as_ref().map_or(true, |v| v.is_source)
                    })
                    .event(clone!(state => move |_: events::Click| {
                        if state.current().is_some_and(|v| !v.is_source) {
                            state.save_open.set_neq(true);
                        }
                    }))
                }),
            ])
            .child_signal(state.confirm_remove.signal().map(clone!(state => move |target| {
                target.map(|variation| html!("modal-confirm", {
                    .prop("slot", "modal")
                    .prop("dangerous", true)
                    .prop("title", STR_REMOVE_TITLE)
                    .prop("content", STR_REMOVE_CONTENT)
                    .prop("cancel_text", STR_KEEP)
                    .prop("confirm_text", STR_REMOVE_CONFIRM)
                    .event(clone!(state => move |_: events::CustomCancel| state.confirm_remove.set(None)))
                    .event(clone!(state => move |_: events::CustomConfirm| {
                        state.confirm_remove.set(None);
                        state.remove_variation(variation);
                    }))
                }))
            })))
            .child_signal(state.confirm_discard.signal().map(clone!(state => move |open| {
                open.then(|| html!("modal-confirm", {
                    .prop("slot", "modal")
                    .prop("dangerous", true)
                    .prop("title", STR_DISCARD_TITLE)
                    .prop("content", STR_DISCARD_CONTENT)
                    .prop("cancel_text", STR_KEEP)
                    .prop("confirm_text", STR_DISCARD_CONFIRM)
                    .event(clone!(state => move |_: events::CustomCancel| state.confirm_discard.set_neq(false)))
                    .event(clone!(state => move |_: events::CustomConfirm| {
                        state.confirm_discard.set_neq(false);
                        state.discard();
                    }))
                }))
            })))
            .child_signal(state.save_open.signal().map(clone!(state => move |open| {
                open.then(|| super::save::render(&state))
            })))
        })
    }
}

fn status_line(session: &ImageAiSession) -> String {
    let count = session.variations.iter().filter(|v| !v.is_source).count();
    let current = session
        .current_variation_id
        .and_then(|id| session.variations.iter().find(|v| v.id == id))
        .map(|v| v.label.clone())
        .unwrap_or_default();
    format!(
        "Current: {current} · {count} variation{}",
        if count == 1 { "" } else { "s" }
    )
}

fn view_button(state: &Rc<AiEdit>, view: View, label: &str) -> Dom {
    html!("button-rect", {
        .prop("kind", "text")
        .prop_signal("color", state.view.signal().map(move |v| if v == view { "blue" } else { "grey" }))
        .text(label)
        .event(clone!(state => move |_: events::Click| {
            if view != View::Current {
                // the paint belongs to the current view's picture
                state.painting.set_neq(false);
                state.clear_mask();
            }
            if view != View::SideBySide {
                state.compare_with.set(None);
            }
            state.view.set_neq(view);
        }))
    })
}

fn render_toolbar(state: &Rc<AiEdit>) -> Dom {
    html!("div", {
        .prop("slot", "toolbar")
        .style("display", "flex")
        .style("flex-wrap", "wrap")
        .style("align-items", "center")
        .style("gap", "16px")
        .children(&mut [
            html!("div", {
                .style("display", "flex")
                .style("gap", "4px")
                .children(&mut [
                    view_button(state, View::Source, STR_VIEW_SOURCE),
                    view_button(state, View::Current, STR_VIEW_CURRENT),
                    view_button(state, View::SideBySide, STR_VIEW_SIDE),
                ])
            }),
            html!("input-checkbox", {
                .prop("label", STR_PAINT)
                .prop_signal("checked", state.painting.signal())
                .prop_signal("disabled", state.view.signal().map(|v| v != View::Current))
                .event(clone!(state => move |evt: events::CustomToggle| {
                    state.painting.set_neq(evt.value());
                }))
            }),
            html!("label", {
                .style("display", "flex")
                .style("align-items", "center")
                .style("gap", "6px")
                .text(STR_BRUSH)
                .child(html!("input" => web_sys::HtmlInputElement, {
                    .attr("type", "range")
                    .attr("min", "6")
                    .attr("max", "120")
                    .prop_signal("value", state.brush_size.signal().map(|s| s.to_string()))
                    .with_node!(elem => {
                        .event(clone!(state => move |_: events::Input| {
                            if let Ok(size) = elem.value().parse::<u32>() {
                                state.brush_size.set_neq(size);
                            }
                        }))
                    })
                }))
            }),
            html!("button-rect", {
                .prop("kind", "text")
                .prop("color", "blue")
                .text(STR_CLEAR_MASK)
                .prop_signal("disabled", state.mask.signal_ref(Option::is_none))
                .event(clone!(state => move |_: events::Click| state.clear_mask()))
            }),
        ])
    })
}

fn canvas(state: &Rc<AiEdit>, variation: ImageAiVariation, label: Option<String>) -> Dom {
    let id = variation.id;
    html!("image-ai-edit-canvas", {
        .prop("src", state.url(&variation))
        .prop("width", variation.width)
        .prop("height", variation.height)
        .prop("label", label.unwrap_or_default())
        .event(clone!(state => move |_: events::ImageError| state.refresh_urls(id)))
    })
}

fn render_preview(state: &Rc<AiEdit>) -> Dom {
    html!("div", {
        .prop("slot", "preview")
        .child_signal(state.view.signal().map(clone!(state => move |view| {
            Some(match view {
                View::Current => render_current_canvas(&state),
                View::Source => html!("div", {
                    .child_signal(state.source_signal().map(clone!(state => move |source| {
                        source.map(|v| canvas(&state, v, Some("Source".to_owned())))
                    })))
                }),
                View::SideBySide => html!("div", {
                    .style("display", "grid")
                    .style("grid-template-columns", "1fr 1fr")
                    .style("gap", "12px")
                    .style("--ai-edit-max-height", "360px")
                    .child_signal(map_ref! {
                        let session = state.session.signal_cloned(),
                        let compare = state.compare_with.signal() =>
                            (session.clone(), *compare)
                    }.map(clone!(state => move |(session, compare)| {
                        let session = session?;
                        let current = session.current_variation_id
                            .and_then(|id| session.variations.iter().find(|v| v.id == id))?
                            .clone();
                        let left = compare
                            .and_then(|id| session.variations.iter().find(|v| v.id == id))
                            .or_else(|| session.variations.iter().find(|v| v.is_source))?
                            .clone();
                        let left_label = left.label.clone();
                        let current_label = format!("{} (current)", current.label);
                        Some(html!("empty-fragment", {
                            .style("display", "contents")
                            .children(&mut [
                                canvas(&state, left, Some(left_label)),
                                canvas(&state, current, Some(current_label)),
                            ])
                        }))
                    })))
                }),
            })
        })))
    })
}

/// The current variation, paintable. One element whose properties follow the session, so the
/// paint isn't lost when the session is polled; it clears itself when the size changes.
fn render_current_canvas(state: &Rc<AiEdit>) -> Dom {
    html!("image-ai-edit-canvas", {
        .prop_signal("src", state.current_signal().map(clone!(state => move |v| {
            v.map(|v| state.url(&v)).unwrap_or_default()
        })))
        .prop_signal("width", state.current_signal().map(|v| v.map_or(0, |v| v.width)))
        .prop_signal("height", state.current_signal().map(|v| v.map_or(0, |v| v.height)))
        .prop_signal("label", state.current_signal().map(|v| v.map(|v| v.label).unwrap_or_default()))
        .prop_signal("paintable", state.painting.signal())
        .prop("showMask", true)
        .prop_signal("brushSize", state.brush_size.signal())
        .prop_signal("resetKey", state.mask_reset.signal())
        .event(clone!(state => move |evt: events::CustomChange| {
            let value = evt.value();
            state.mask.set(if value.is_empty() { None } else { Some(value) });
        }))
        .event(clone!(state => move |_: events::ImageError| {
            if let Some(v) = state.current() {
                state.refresh_urls(v.id);
            }
        }))
    })
}

fn render_variation(state: &Rc<AiEdit>, variation: &ImageAiVariation) -> Dom {
    let id = variation.id;
    let download = state.download_url(variation);
    html!("image-ai-edit-variation", {
        .prop("slot", "variations")
        .prop("src", state.url(variation))
        .prop("label", &variation.label)
        .prop("locked", variation.is_source)
        .prop("saved", variation.saved_as_image_id.is_some())
        .prop_signal("current", state.session.signal_ref(move |s| {
            s.as_ref().and_then(|s| s.current_variation_id) == Some(id)
        }))
        .prop_signal("compare", map_ref! {
            let view = state.view.signal(),
            let compare = state.compare_with.signal() =>
                (*view, *compare)
        }.map(move |(view, compare)| view == View::SideBySide && compare == Some(id)))
        .with_node!(tile => {
            .event(clone!(state => move |evt: events::Click| {
                // clicks on the tile itself (its shadow DOM is retargeted to it) select it; clicks
                // on its "⋯" menu target the menu
                let on_tile = evt
                    .target()
                    .and_then(|t| t.dyn_into::<web_sys::Element>().ok())
                    .is_some_and(|t| t == tile.clone().unchecked_into::<web_sys::Element>());
                if on_tile {
                    state.set_current(id);
                }
            }))
        })
        .event(clone!(state => move |_: events::ImageError| state.refresh_urls(id)))
        .apply_if(!variation.is_source, clone!(state => move |dom| {
            dom.child(html!("menu-kebab", {
                .prop("slot", "menu")
                .prop("offsetVertical", 0)
                .children(&mut [
                    html!("menu-line", {
                        .prop("customLabel", STR_MAKE_CURRENT)
                        .event(clone!(state => move |evt: events::Click| {
                            close_menu(evt.target());
                            state.set_current(id);
                        }))
                    }),
                    html!("menu-line", {
                        .prop("customLabel", STR_COMPARE)
                        .event(clone!(state => move |evt: events::Click| {
                            close_menu(evt.target());
                            state.painting.set_neq(false);
                            state.clear_mask();
                            state.compare_with.set(Some(id));
                            state.view.set(View::SideBySide);
                        }))
                    }),
                    html!("a", {
                        .attr("href", &download)
                        .attr("target", "_blank")
                        .attr("rel", "noopener")
                        .style("text-decoration", "none")
                        .style("color", "inherit")
                        .event(|evt: events::Click| close_menu(evt.target()))
                        .child(html!("menu-line", {
                            .prop("customLabel", STR_DOWNLOAD)
                        }))
                    }),
                    html!("menu-line", {
                        .prop("customLabel", STR_REMOVE)
                        .event(clone!(state => move |evt: events::Click| {
                            close_menu(evt.target());
                            state.confirm_remove.set(Some(id));
                        }))
                    }),
                ])
            }))
        }))
    })
}

/// Close the "⋯" menu an item was clicked in.
fn close_menu(target: Option<web_sys::EventTarget>) {
    let menu = target
        .and_then(|t| t.dyn_into::<web_sys::Element>().ok())
        .and_then(|el| el.closest("menu-kebab").ok().flatten());
    if let Some(menu) = menu {
        let _ = js_sys::Reflect::set(&menu, &"visible".into(), &false.into());
    }
}

/// The words beside the "thinking" animation: "Thinking" while the assistant decides, otherwise
/// what's running (e.g. "Running Recraft inpaint"). The animated dots replace the ellipsis.
fn thinking_label(status: Option<&str>) -> String {
    match status.map(|s| s.trim().trim_end_matches('…').trim_end_matches("...")) {
        None | Some("") => "Thinking".to_owned(),
        Some(s) if s.starts_with("Asking the assistant") => "Thinking".to_owned(),
        Some(s) => s.to_owned(),
    }
}

fn bubble(kind: &str, text: &str) -> Dom {
    html!("image-ai-edit-bubble", {
        .prop("slot", "messages")
        .prop("kind", kind)
        .text(text)
    })
}

fn cost_note(run: &ImageAiRun) -> String {
    if run.cost_micro_usd == 0 {
        "Nothing was charged.".to_owned()
    } else {
        format!("This turn cost {}.", format_usd(run.cost_micro_usd))
    }
}

fn render_run(
    state: &Rc<AiEdit>,
    session: &ImageAiSession,
    run: &ImageAiRun,
    is_last: bool,
) -> Vec<Dom> {
    let mut out = Vec::new();
    let admin_text = if run.had_mask {
        format!("{}\n(with a painted area)", run.message)
    } else {
        run.message.clone()
    };
    out.push(bubble("admin", &admin_text));

    let lines: Vec<Dom> = run
        .recraft_calls
        .iter()
        .map(|call| html!("div", { .prop("slot", "lines").text(&call.summary) }))
        .collect();
    let results: Vec<Dom> = run
        .result_variation_ids
        .iter()
        .filter_map(|id| session.variations.iter().find(|v| v.id == *id))
        .map(|v| {
            let id = v.id;
            html!("img", {
                .prop("slot", "results")
                .attr("src", &state.url(v))
                .attr("title", &v.label)
                .event(clone!(state => move |_: events::Click| state.set_current(id)))
                .event(clone!(state => move |_: events::Error| state.refresh_urls(id)))
            })
        })
        .collect();

    let reply = match run.status {
        ImageAiRunStatus::Running => html!("image-ai-edit-bubble", {
            .prop("slot", "messages")
            .prop("kind", "assistant")
            .prop("busy", true)
            .text(&thinking_label(run.status_text.as_deref()))
            .children(lines)
            .child(html!("button-rect", {
                .prop("slot", "actions")
                .prop("kind", "text")
                .prop("color", "blue")
                .text(STR_CANCEL)
                .event(clone!(state => move |_: events::Click| {
                    // a run left by another tab or a closed one
                    if let Some(run) = state.session.lock_ref().as_ref()
                        .and_then(|s| s.runs.iter().rev().find(|r| r.status == ImageAiRunStatus::Running))
                        .map(|r| r.id)
                    {
                        state.cancel_run(run);
                    }
                }))
            }))
        }),
        ImageAiRunStatus::Done => html!("image-ai-edit-bubble", {
            .prop("slot", "messages")
            .prop("kind", "assistant")
            .text(run.assistant_text.as_deref().unwrap_or("Done."))
            .children(results)
            .children(lines)
        }),
        ImageAiRunStatus::Failed => {
            let message = run.message.clone();
            html!("image-ai-edit-bubble", {
                .prop("slot", "messages")
                .prop("kind", "error")
                .text(&format!(
                    "{}\n{}",
                    run.error.as_deref().unwrap_or("Something went wrong."),
                    cost_note(run)
                ))
                .children(results)
                .children(lines)
                .apply_if(is_last, clone!(state => move |dom| {
                    dom.child(html!("button-rect", {
                        .prop("slot", "actions")
                        .prop("kind", "text")
                        .prop("color", "blue")
                        .text(STR_TRY_AGAIN)
                        .prop_signal("disabled", state.is_pending_signal())
                        .event(clone!(state, message => move |_: events::Click| {
                            state.try_again(message.clone());
                        }))
                    }))
                }))
            })
        }
        ImageAiRunStatus::Cancelled => html!("image-ai-edit-bubble", {
            .prop("slot", "messages")
            .prop("kind", "assistant")
            .text(&if run.cost_micro_usd > 0 {
                format!("Cancelled. {}", cost_note(run))
            } else {
                "Cancelled.".to_owned()
            })
            .children(results)
            .children(lines)
        }),
    };
    out.push(reply);
    out
}

fn messages_signal(state: &Rc<AiEdit>) -> impl Signal<Item = Vec<Dom>> {
    map_ref! {
        let session = state.session.signal_cloned(),
        let pending = state.pending.signal_cloned(),
        let notice = state.notice.signal_cloned() =>
            (session.clone(), pending.clone(), notice.clone())
    }
    .map(clone!(state => move |(session, pending, notice)| {
        let mut out = vec![bubble("assistant", STR_GREETING)];
        if let Some(session) = &session {
            let runs: Vec<&ImageAiRun> = session
                .runs
                .iter()
                // while this tab waits on a message, its running run is shown from `pending`
                .filter(|r| pending.is_none() || r.status != ImageAiRunStatus::Running)
                .collect();
            if runs.is_empty() && pending.is_none() {
                out.push(html!("div", {
                    .prop("slot", "messages")
                    .style("display", "flex")
                    .style("flex-wrap", "wrap")
                    .style("gap", "6px")
                    .children(EXAMPLES.iter().map(|example| html!("button-rect", {
                        .prop("kind", "outline")
                        .prop("color", "blue")
                        .prop("size", "regular")
                        .text(example)
                        .event(clone!(state => move |_: events::Click| {
                            state.text.set(example.to_string());
                        }))
                    })))
                }));
            }
            let last = runs.len().saturating_sub(1);
            for (i, run) in runs.iter().enumerate() {
                out.extend(render_run(&state, session, run, i == last && pending.is_none()));
            }
        }
        if let Some(pending) = pending {
            let admin_text = if pending.had_mask {
                format!("{}\n(with a painted area)", pending.text)
            } else {
                pending.text.clone()
            };
            out.push(bubble("admin", &admin_text));
            out.push(html!("image-ai-edit-bubble", {
                .prop("slot", "messages")
                .prop("kind", "assistant")
                .prop("busy", true)
                .text_signal(pending.status_text.signal_cloned().map(|t| thinking_label(t.as_deref())))
                .child(html!("button-rect", {
                    .prop("slot", "actions")
                    .prop("kind", "text")
                    .prop("color", "blue")
                    .text(STR_CANCEL)
                    .event(clone!(state => move |_: events::Click| state.cancel_pending()))
                }))
            }));
        }
        if let Some(notice) = notice {
            out.push(bubble("error", &notice));
        }
        out
    }))
}

fn render_chat(state: &Rc<AiEdit>) -> Dom {
    html!("image-ai-edit-chat", {
        .prop("slot", "chat")
        .prop_signal("spend", state.session.signal_ref(|s| {
            s.as_ref()
                .map(|s| format!("This session: {}", format_usd(s.spend_micro_usd)))
                .unwrap_or_default()
        }))
        .prop_signal("scrollKey", state.scroll_key.signal())
        .children_signal_vec(messages_signal(state).to_signal_vec())
        .children(&mut [
            html!("span", {
                .prop("slot", "chips")
                .style("font-size", "13px")
                .style("background-color", "#edf2ff")
                .style("border-radius", "12px")
                .style("padding", "2px 10px")
                .text_signal(state.current_signal().map(|v| {
                    v.map(|v| format!("Working on {}", v.label)).unwrap_or_default()
                }))
            }),
            html!("textarea" => HtmlTextAreaElement, {
                .prop("slot", "input")
                .attr("placeholder", STR_PLACEHOLDER)
                .attr("rows", "2")
                .prop_signal("value", state.text.signal_cloned())
                .with_node!(elem => {
                    .event(clone!(state, elem => move |_: events::Input| {
                        state.text.set_neq(elem.value());
                    }))
                    .event_with_options(&dominator::EventOptions::preventable(), clone!(state => move |evt: events::KeyDown| {
                        if evt.key() == "Enter" && !evt.shift_key() {
                            evt.prevent_default();
                            if state.pending.lock_ref().is_none() {
                                state.send_current();
                            }
                        }
                    }))
                })
            }),
            html!("button-rect", {
                .prop("slot", "send")
                .prop("color", "blue")
                .text(STR_SEND)
                .prop_signal("disabled", map_ref! {
                    let pending = state.is_pending_signal(),
                    let text = state.text.signal_ref(|t| t.trim().is_empty()) =>
                        *pending || *text
                })
                .event(clone!(state => move |_: events::Click| state.send_current()))
            }),
        ])
        .child_signal(state.mask.signal_ref(Option::is_some).dedupe().map(clone!(state => move |has_mask| {
            has_mask.then(|| html!("span", {
                .prop("slot", "chips")
                .style("font-size", "13px")
                .style("background-color", "#ffe3e3")
                .style("border-radius", "12px")
                .style("padding", "2px 10px")
                .style("cursor", "pointer")
                .attr("title", "Remove the painted area")
                .text("Painted area attached ×")
                .event(clone!(state => move |_: events::Click| state.clear_mask()))
            }))
        })))
    })
}
