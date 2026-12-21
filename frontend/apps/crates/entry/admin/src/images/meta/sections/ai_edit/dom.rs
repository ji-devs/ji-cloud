//! The workspace: chat only. Each message makes one new version of the picture; the large
//! preview shows the current version (with a "generating" overlay while the assistant works),
//! and the versions strip lets the admin go back to any earlier one.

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

const STR_MAKE_CURRENT: &str = "Continue from this version";
const STR_DOWNLOAD: &str = "Download PNG";
const STR_REMOVE: &str = "Remove version…";
const STR_SEND: &str = "Send";
const STR_CANCEL: &str = "Cancel";
const STR_TRY_AGAIN: &str = "Try again";
const STR_DISCARD: &str = "Discard copy…";
const STR_BACK: &str = "Back to image";
const STR_SAVE: &str = "Save as new image…";
const STR_SEE_DETAILS: &str = "See details";
const STR_HIDE_DETAILS: &str = "Hide details";
const STR_PLACEHOLDER: &str = "Describe one change, e.g. \"make the eye green\"";
const STR_GREETING: &str = "Hi! Tell me one change at a time, and I'll make a new version of this copy for each one. The original image never changes.";
const EXAMPLES: [&str; 4] = [
    "Make it look like a watercolor painting",
    "Make the colors brighter",
    "Make it look like a cartoon",
    "Add a soft shadow underneath",
];

const STR_REMOVE_TITLE: &str = "Remove version";
const STR_REMOVE_CONTENT: &str = "This version is removed from the copy and can't be brought back. The original image and any image already saved from it aren't affected.";
const STR_REMOVE_CONFIRM: &str = "Yes, remove";
const STR_DISCARD_TITLE: &str = "Discard copy";
const STR_DISCARD_CONTENT: &str = "All the versions of this copy are removed. The original image and any images you saved from the copy are kept.";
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
        "Showing {current} · {count} version{}",
        if count == 1 { "" } else { "s" }
    )
}

/// The current version, large, with a "generating" overlay while the assistant works. One
/// element whose properties follow the session, so the picture doesn't flicker when polled.
fn render_preview(state: &Rc<AiEdit>) -> Dom {
    html!("image-ai-edit-canvas", {
        .prop("slot", "preview")
        .prop_signal("src", state.current_signal().map(clone!(state => move |v| {
            v.map(|v| state.url(&v)).unwrap_or_default()
        })))
        .prop_signal("width", state.current_signal().map(|v| v.map_or(0, |v| v.width)))
        .prop_signal("height", state.current_signal().map(|v| v.map_or(0, |v| v.height)))
        .prop_signal("label", state.current_signal().map(|v| v.map(|v| v.label).unwrap_or_default()))
        .prop_signal("busy", state.is_pending_signal())
        .prop_signal("busyLabel", state.pending.signal_cloned().switch(|pending| match pending {
            Some(pending) => pending.status_text.signal_cloned().boxed_local(),
            None => futures_signals::signal::always(None).boxed_local(),
        }).map(|status| busy_label(status.as_deref())))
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
        .with_node!(tile => {
            .event(clone!(state => move |evt: events::Click| {
                // clicks on the tile itself (its shadow DOM is retargeted to it) select it; clicks
                // on its "⋯" menu target the menu
                let on_tile = evt
                    .target()
                    .and_then(|t| t.dyn_into::<web_sys::Element>().ok())
                    .is_some_and(|t| t == tile.clone().unchecked_into::<web_sys::Element>());
                if on_tile && state.pending.lock_ref().is_none() {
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

/// The words beside the "thinking" animation in the chat: "Thinking" while the assistant
/// decides, otherwise what's running. The animated dots replace the ellipsis.
fn thinking_label(status: Option<&str>) -> String {
    match status.map(|s| s.trim().trim_end_matches('…').trim_end_matches("...")) {
        None | Some("") => "Thinking".to_owned(),
        Some(s) if s.starts_with("Asking the assistant") => "Thinking".to_owned(),
        Some(s) => s.to_owned(),
    }
}

/// The words on the preview's overlay
fn busy_label(status: Option<&str>) -> String {
    match thinking_label(status).as_str() {
        "Thinking" => "Working out the change".to_owned(),
        other => other.to_owned(),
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

/// What a run sent to the image services (Gemini, Recraft), hidden behind "See details" (for
/// checking a result that came out wrong): each call (service, operation, cost) and its
/// instruction or prompt.
fn details_toggle(state: &Rc<AiEdit>, run: &ImageAiRun) -> Option<Dom> {
    if run.service_calls.is_empty() {
        return None;
    }
    let details: Vec<String> = run
        .service_calls
        .iter()
        .map(|call| match &call.prompt {
            Some(prompt) if call.service == "gemini" => {
                format!("{}\nInstruction: {prompt}", call.summary)
            }
            Some(prompt) => format!("{}\nPrompt: {prompt}", call.summary),
            None => call.summary.clone(),
        })
        .collect();
    let run_id = run.id;
    let open = state
        .shown_prompts
        .signal_ref(move |shown| shown.contains(&run_id));
    Some(html!("div", {
        .prop("slot", "lines")
        .child(html!("span", {
            .style("cursor", "pointer")
            .style("color", "var(--main-blue)")
            .style("font-size", "12px")
            .text_signal(state.shown_prompts.signal_ref(move |shown| {
                if shown.contains(&run_id) { STR_HIDE_DETAILS } else { STR_SEE_DETAILS }
            }))
            .event(clone!(state => move |_: events::Click| {
                let mut shown = state.shown_prompts.lock_mut();
                if !shown.remove(&run_id) {
                    shown.insert(run_id);
                }
            }))
        }))
        .child_signal(open.map(move |open| {
            open.then(|| html!("div", {
                .style("margin-top", "4px")
                .style("white-space", "pre-wrap")
                .style("color", "var(--dark-gray-5)")
                .text(&details.join("\n\n"))
            }))
        }))
    }))
}

fn render_run(
    state: &Rc<AiEdit>,
    session: &ImageAiSession,
    run: &ImageAiRun,
    is_last: bool,
) -> Vec<Dom> {
    let mut out = vec![bubble("admin", &run.message)];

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
            .children(details_toggle(state, run))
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
                .children(details_toggle(state, run))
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
            .children(details_toggle(state, run))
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
            out.push(bubble("admin", &pending.text));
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
                    v.map(|v| format!("Your next change builds on {}", v.label)).unwrap_or_default()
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
    })
}
