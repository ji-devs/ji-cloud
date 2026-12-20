use super::state::*;
use crate::strings::*;
use dominator::{clone, html, Dom};
use futures_signals::{map_ref, signal::SignalExt};
use serde::Serialize;
use std::rc::Rc;
use tracing_common::{
    board::BoardInk,
    events::{TraceDown, TraceMove, TraceUp},
};
use utils::{events, unwrap::UnwrapJiExt};
use wasm_bindgen::JsValue;

const CURSOR_IDS: [&str; 6] = ["pencil", "wand", "snake", "elephant", "snail", "paintbrush"];
const BOARD_SIZE: f64 = 760.0;
const SCORE_BOARD_SIZE: f64 = 360.0;

#[derive(Serialize)]
struct CursorOption {
    id: &'static str,
    locked: bool,
}

/// Focus the `<button>` inside a `button-rect` (for keyboard users when the score card opens).
/// Waits a frame so the element has rendered its shadow root.
fn focus_inner_button(elem: web_sys::HtmlElement) {
    use wasm_bindgen::JsCast;
    gloo_timers::callback::Timeout::new(50, move || {
        if let Some(button) = elem
            .shadow_root()
            .and_then(|root| root.query_selector("button").ok().flatten())
            .and_then(|button| button.dyn_into::<web_sys::HtmlElement>().ok())
        {
            let _ = button.focus();
        }
    })
    .forget();
}

fn js<T: Serialize>(value: &T) -> JsValue {
    serde_wasm_bindgen::to_value(value).unwrap_ji()
}

fn ink_js(ink: &[BoardInk]) -> JsValue {
    js(&ink.to_vec())
}

pub fn render(state: Rc<Game>) -> Dom {
    let base = state.base.clone();
    let settings = base.settings.clone();

    html!("tracing-play-layout", {
        .future(base.module_phase.signal_cloned().for_each(clone!(state => move |phase| {
            if state.base.can_play(&phase) {
                state.play_audio_once();
            }
            async {}
        })))
        .child(html!("div", {
            .prop("slot", "banner")
            .style("display", "contents")
            .child(html!("tracing-banner", {
                .text(&state.banner_text())
            }))
            .apply(|dom| match state.best_before {
                Some(best) => dom.child(html!("tracing-best-chip", {
                    .prop("best", format!("{STR_BEST_SCORE} {best}%"))
                    // a locked item can't be beaten any more
                    .prop("beat", if state.locked { "" } else { STR_BEAT_IT })
                })),
                None => dom,
            })
        }))
        .child(html!("tracing-cursor-picker", {
            .prop("slot", "left")
            .prop("label", STR_PICK_CURSOR)
            .prop("lockedHint", STR_LOCKED_HINT)
            .prop_signal("value", base.cursor.signal())
            .prop_signal("color", base.color.signal().map(|c| c as f64))
            .prop_signal("options", base.cursors_unlocked.signal().map(clone!(settings => move |unlocked| {
                let options: Vec<CursorOption> = if settings.unlock_cursors {
                    CURSOR_IDS.iter().map(|id| CursorOption { id, locked: *id != "pencil" && !unlocked }).collect()
                } else {
                    vec![CursorOption { id: "pencil", locked: false }]
                };
                js(&options)
            })))
            .event(clone!(base => move |evt: events::CustomChange| {
                let value = evt.value();
                if let Some(id) = CURSOR_IDS.iter().find(|id| **id == value) {
                    // only the pencil until the fun cursors are unlocked
                    let unlocked = base.settings.unlock_cursors && base.cursors_unlocked.get();
                    if *id == "pencil" || unlocked {
                        base.cursor.set_neq(id);
                    }
                }
            }))
        }))
        .apply_if(settings.student_picks_color, |dom| {
            dom.child(html!("tracing-color-picker", {
                .prop("slot", "right")
                .prop("label", STR_PICK_COLOR)
                .prop_signal("value", base.color.signal().map(|c| c as f64))
                .event(clone!(base => move |evt: events::CustomChange| {
                    if let Ok(color) = evt.value().parse::<u8>() {
                        let color = color.min(6);
                        base.color.set_neq(color);
                        // a stroke being drawn carries on in the new color
                        if let Some(game) = base.game.get_cloned() {
                            game.set_color(color);
                        }
                    }
                }))
            }))
        })
        .child(render_board(state.clone()))
        .child(html!("div", {
            .prop("slot", "bottom")
            .style("display", "contents")
            .child(html!("tracing-stroke-counter", {
                .prop("total", state.strokes.len() as f64)
                .prop_signal("current", state.current_stroke.signal().map(clone!(state => move |s| {
                    s.unwrap_or(state.strokes.len()) as f64
                })))
                .prop_signal("done", state.done.signal_cloned().map(|done| js(&done)))
            }))
            .child(if state.locked {
                // No tries left on this item: only move on
                let label = if state.base.is_last_item(state.index) { STR_DONE } else { state.next_label() };
                html!("button-rect", {
                    .prop("kind", "filled")
                    .prop("color", "blue")
                    .prop("size", "large")
                    .text(label)
                    .event(clone!(state => move |_: events::Click| state.next()))
                })
            } else {
                html!("button-rect", {
                    .prop("kind", "outline")
                    .prop("color", "blue")
                    .prop("size", "large")
                    .text(STR_START_OVER)
                    .event(clone!(state => move |_: events::Click| state.start_over()))
                })
            })
        }))
        .child_signal(state.phase.signal_cloned().map(clone!(state => move |phase| {
            match phase {
                Phase::Tracing => None,
                Phase::WellDone => Some(html!("tracing-well-done", {
                    .prop("slot", "overlay")
                    .text(STR_WELL_DONE)
                })),
                Phase::ScoreCard(info) => Some(render_score_card(state.clone(), info)),
            }
        })))
    })
}

fn render_board(state: Rc<Game>) -> Dom {
    let base = state.base.clone();
    let show_start = base.settings.show_start;
    let lane = state.item.lane_width as f64;

    html!("tracing-board", {
        .prop("slot", "board")
        .prop("strokes", js(&state.strokes))
        .prop("laneWidth", lane)
        .prop("size", BOARD_SIZE)
        .style("width", format!("{BOARD_SIZE}rem"))
        .style("height", format!("{BOARD_SIZE}rem"))
        .apply(|dom| match &state.guide_image {
            Some(url) => dom.prop("guideImage", url),
            None => dom,
        })
        .apply(|dom| match &state.guide_outline {
            Some(d) => dom.prop("guideOutline", d),
            None => dom,
        })
        .prop("starts", show_start)
        .prop("oopsText", STR_OOPS)
        .prop("label", format!("{STR_BOARD_LABEL}, {}", state.item.label))
        .prop_signal("activeStroke", state.current_stroke.signal().map(|s| s.map_or(-1.0, |s| s as f64)))
        .prop_signal("hint", state.show_ring.signal())
        .prop_signal("startLabel", state.start_label.signal_cloned().map(|l| l.unwrap_or_default()))
        .prop_signal("ink", state.ink.signal_cloned().map(|ink| ink_js(&ink)))
        .prop_signal("fading", state.fading.signal_cloned().map(|ink| ink_js(&ink)))
        .prop_signal("oops", state.oops.signal())
        .prop_signal("cursor", base.cursor.signal())
        .prop_signal("color", base.color.signal().map(|c| c as f64))
        .prop_signal("interactive", {
            let locked = state.locked;
            let base = base.clone();
            map_ref! {
                let phase = state.phase.signal_cloned(),
                let module_phase = base.module_phase.signal_cloned() => move {
                    !locked && matches!(phase, Phase::Tracing) && base.can_play(module_phase)
                }
            }
        })
        .event(clone!(state => move |evt: TraceDown| state.pointer_down(evt.point())))
        .event(clone!(state => move |evt: TraceMove| state.pointer_move(evt.point())))
        .event(clone!(state => move |_evt: TraceUp| state.pointer_up()))
    })
}

fn render_score_card(state: Rc<Game>, info: Rc<ScoreInfo>) -> Dom {
    let heading = if info.passed {
        STR_GREAT_JOB
    } else {
        STR_NICE_TRY
    };
    let best_line = if info.saved_best {
        STR_SAVED_BEST.to_string()
    } else {
        format!("{STR_YOUR_BEST_IS} {}%", info.best)
    };
    let next_label = if info.is_last {
        STR_DONE
    } else {
        state.next_label()
    };
    let unlock_on = state.base.settings.unlock_cursors;

    // (label, filled, action)
    let mut buttons: Vec<(&'static str, bool, bool)> = Vec::new(); // bool: is "next"
    if !info.tries_left {
        buttons.push((next_label, true, true));
    } else if info.passed {
        let again = if unlock_on && state.base.cursors_unlocked.get() {
            STR_TRY_AGAIN_NEW_CURSOR
        } else {
            STR_TRY_AGAIN
        };
        buttons.push((again, false, false));
        buttons.push((next_label, true, true));
    } else {
        buttons.push((next_label, false, true));
        buttons.push((STR_TRY_AGAIN, true, false));
    }

    html!("tracing-score-card", {
        .prop("slot", "overlay")
        .prop("heading", heading)
        .prop("score", info.score.score as f64)
        .prop("stars", info.stars as f64)
        .prop("inside", info.score.inside as f64)
        .prop("order", info.score.order as f64)
        .prop("insideLabel", STR_INSIDE)
        .prop("orderLabel", STR_ORDER)
        .prop("wholeLabel", state.whole_label())
        .prop("bestLine", best_line)
        .prop("unlocked", info.unlocked_now)
        .prop("unlockedLabel", STR_UNLOCKED)
        .child(html!("tracing-board", {
            .prop("slot", "trace")
            .prop("strokes", js(&state.strokes))
            .prop("laneWidth", state.item.lane_width as f64)
            .prop("size", SCORE_BOARD_SIZE)
            .prop("centerline", false)
            .prop("ink", ink_js(&info.ink))
            .style("width", format!("{SCORE_BOARD_SIZE}rem"))
            .style("height", format!("{SCORE_BOARD_SIZE}rem"))
        }))
        .children(buttons.into_iter().map(|(label, filled, is_next)| {
            html!("button-rect", {
                .prop("slot", "actions")
                .prop("kind", if filled { "filled" } else { "outline" })
                .prop("color", "blue")
                .prop("size", "large")
                .text(label)
                .apply_if(filled, |dom| dom.after_inserted(focus_inner_button))
                .event(clone!(state => move |_: events::Click| {
                    if is_next {
                        state.next();
                    } else {
                        state.try_again();
                    }
                }))
            })
        }))
    })
}
