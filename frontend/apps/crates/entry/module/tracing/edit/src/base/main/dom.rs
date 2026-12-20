use super::state::*;
use crate::{base::state::*, strings::*};
use components::{
    backgrounds::dom::render_backgrounds,
    module::_common::edit::prelude::*,
    stickers::dom::{render_stickers_options, render_stickers_raw, BaseRenderOptions},
};
use dominator::{clone, html, Dom};
use futures_signals::{
    map_ref,
    signal::{Signal, SignalExt},
};
use serde::Serialize;
use shared::domain::module::body::tracing::{Selection, Step, Strictness};
use std::rc::Rc;
use tracing_common::{
    board::ItemNoun,
    config::tolerance,
    events::{PointDelete, PointMove, PointUp, TraceDown, TraceMove, TraceUp, TracingAction},
};
use utils::{events, unwrap::UnwrapJiExt};
use wasm_bindgen::JsValue;

const BOARD_SIZE: f64 = 760.0;

fn js<T: Serialize>(value: &T) -> JsValue {
    serde_wasm_bindgen::to_value(value).unwrap_ji()
}

#[derive(Serialize)]
struct Chip {
    label: String,
    current: bool,
}

impl DomRenderable for Main {
    fn render(state: Rc<Main>) -> Dom {
        let base = state.base.clone();
        html!("empty-fragment", {
            .style("grid-column", "1")
            .style("grid-row", "1")
            .style("width", "100%")
            .style("height", "100%")
            .style("overflow", "hidden")
            // the stroke tool only takes input on the Content step
            .future(base.step.signal().for_each(clone!(base => move |_| {
                base.refresh_board();
                async {}
            })))
            .child_signal(base.step.signal().map(clone!(base => move |step| {
                match step {
                    Step::One => Some(render_stickers_options(
                        base.stickers.clone(),
                        BaseRenderOptions::new_animations(),
                    )),
                    Step::Two | Step::Three => Some(render_canvas(base.clone(), step)),
                    Step::Four => None,
                }
            })))
        })
    }
}

impl MainDomRenderable for Main {
    fn render_bg(state: Rc<Main>) -> Option<Dom> {
        Some(render_backgrounds(state.base.backgrounds.clone(), None))
    }
}

fn noun(base: &Base) -> ItemNoun {
    ItemNoun::for_source(&base.source.get_cloned())
}

fn render_canvas(base: Rc<Base>, step: Step) -> Dom {
    let raw_stickers: Vec<_> = base
        .stickers
        .list
        .lock_ref()
        .iter()
        .map(|s| s.to_raw())
        .collect();
    html!("empty-fragment", {
        .child(render_stickers_raw(&raw_stickers, base.theme_id.get()))
        .child(html!("tracing-edit-canvas", {
            .apply_if(step == Step::Two, |dom| {
                dom.child_signal(strip_visible(&base).map(clone!(base => move |visible| {
                    visible.then(|| render_strip(base.clone()))
                })))
            })
            .child(render_board(base.clone(), step))
            .child(html!("div", {
                .prop("slot", "bottom")
                .style("display", "contents")
                .apply(|dom| match step {
                    Step::Three => dom
                        .child(html!("tracing-legend", {
                            .prop_signal("band", base.play_settings.signal_ref(|s| match s.strictness {
                                Strictness::Gentle => STR_SETTINGS_BAND_GENTLE,
                                Strictness::Medium => STR_SETTINGS_BAND_MEDIUM,
                                Strictness::Strict => STR_SETTINGS_BAND_STRICT,
                            }))
                        }))
                        .child(html!("button-rect", {
                            .prop("kind", "filled")
                            .prop("color", "blue")
                            .text(STR_TRY_IT)
                            .event(clone!(base => move |_: events::Click| base.go_to_preview()))
                        })),
                    _ => dom.child_signal(map_ref! {
                        let board = base.board.signal_cloned(),
                        let editing = base.editing_strokes.signal(),
                        let tab = base.tab.signal(),
                        let alphabet_editor = base.alphabet_editor.signal_cloned() => {
                            (board.empty, *editing, *tab, alphabet_editor.is_some())
                        }
                    }.map(clone!(base => move |(empty, editing, tab, drawing_alphabet)| {
                        if drawing_alphabet || tab == ContentTab::Upload {
                            None
                        } else if empty {
                            Some(html!("tracing-banner", { .text(STR_NO_ITEMS) }))
                        } else {
                            Some(html!("button-rect", {
                                .prop("kind", if editing { "filled" } else { "outline" })
                                .prop("color", "blue")
                                .text(if editing { STR_DONE_EDITING } else { STR_EDIT_STROKE_ORDER })
                                .event(clone!(base => move |_: events::Click| {
                                    base.set_editing_strokes(!base.editing_strokes.get());
                                }))
                            }))
                        }
                    }))),
                })
            }))
        }))
    })
}

fn strip_visible(base: &Rc<Base>) -> impl Signal<Item = bool> {
    map_ref! {
        let tab = base.tab.signal(),
        let editing = base.editing_strokes.signal(),
        let alphabet_editor = base.alphabet_editor.signal_cloned() => {
            *tab != ContentTab::Upload && !*editing && alphabet_editor.is_none()
        }
    }
}

/// Heading and mode labels for the current source's noun.
fn strip_labels(base: &Base) -> (&'static str, [&'static str; 3]) {
    match noun(base) {
        ItemNoun::Letter => (
            STR_LETTERS_TO_TRACE,
            [STR_ONE_LETTER, STR_A_RANGE, STR_PICK_LETTERS],
        ),
        ItemNoun::Number => (
            STR_NUMBERS_TO_TRACE,
            [STR_ONE_NUMBER, STR_A_RANGE, STR_PICK_NUMBERS],
        ),
        ItemNoun::Shape => (
            STR_SHAPES_TO_TRACE,
            [STR_ONE_SHAPE, STR_A_RANGE, STR_PICK_SHAPES],
        ),
    }
}

fn render_strip(base: Rc<Base>) -> Dom {
    // a shared alphabet loads after the strip is shown: follow the source and the alphabet
    let source_changes = clone!(base => move || map_ref! {
        let _source = base.source.signal_cloned(),
        let _alphabet = base.alphabet.signal_cloned() => ()
    });
    html!("tracing-selection-strip", {
        .prop("slot", "strip")
        .prop_signal("heading", source_changes().map(clone!(base => move |_| strip_labels(&base).0)))
        .prop_signal("modeLabels", source_changes().map(clone!(base => move |_| js(&strip_labels(&base).1))))
        .prop_signal("options", source_changes().map(clone!(base => move |_| {
            let options: Vec<String> = base
                .source_glyphs()
                .into_iter()
                .filter(|g| g.ready)
                .map(|g| g.label)
                .collect();
            js(&options)
        })))
        .prop_signal("rtl", source_changes().map(clone!(base => move |_| base.source_is_rtl())))
        .prop_signal("mode", base.selection.signal_ref(|s| match s {
            Selection::One => "one",
            Selection::Range { .. } => "range",
            Selection::Pick => "pick",
        }))
        .prop_signal("from", base.selection.signal_ref(|s| match s {
            Selection::Range { from, .. } => from.clone(),
            _ => String::new(),
        }))
        .prop_signal("to", base.selection.signal_ref(|s| match s {
            Selection::Range { to, .. } => to.clone(),
            _ => String::new(),
        }))
        .prop_signal("chips", map_ref! {
            let items = base.items.signal_cloned(),
            let current = base.current.signal() => {
                let chips: Vec<Chip> = items.iter().enumerate().map(|(i, item)| Chip {
                    label: item.label.clone(),
                    current: i == *current,
                }).collect();
                js(&chips)
            }
        })
        .event(clone!(base => move |evt: TracingAction| {
            let action = evt.data();
            match action.kind.as_str() {
                "selection" => base.set_selection_mode(action.value.as_deref().unwrap_or("one")),
                "range-from" => base.set_range(action.value, None),
                "range-to" => base.set_range(None, action.value),
                "chip" => {
                    if let Some(index) = action.index {
                        base.select_item(index);
                    }
                }
                "chip-move" => {
                    if let (Some(from), Some(to)) = (action.index, action.to) {
                        base.move_item(from, to);
                    }
                }
                _ => {}
            }
        }))
    })
}

fn render_board(base: Rc<Base>, step: Step) -> Dom {
    html!("tracing-board", {
        .prop("slot", "board")
        .prop("size", BOARD_SIZE)
        .style("width", format!("{BOARD_SIZE}rem"))
        .style("height", format!("{BOARD_SIZE}rem"))
        .prop("starts", true)
        .prop("activeStroke", 0.0)
        .prop_signal("strokes", base.board.signal_ref(|b| js(&b.strokes)))
        .prop_signal("laneWidth", base.board.signal_ref(|b| b.lane_width as f64))
        .prop_signal("guideImage", base.board.signal_ref(|b| b.guide_image.clone().unwrap_or_default()))
        .prop_signal("guideOutline", base.board.signal_ref(|b| b.guide_outline.clone().unwrap_or_default()))
        .prop_signal("label", base.board.signal_ref(|b| b.label.clone()))
        .prop_signal("handles", base.board.signal_ref(|b| js(&b.handles)))
        .prop_signal("editPoints", base.board.signal_ref(|b| b.edit_points))
        .prop_signal("highlightStroke", base.board.signal_ref(|b| b.highlight as f64))
        .prop_signal("arrows", base.board.signal_ref(|b| b.tool_open))
        .prop_signal("interactive", base.board.signal_ref(|b| b.tool_open))
        .prop_signal("systemCursor", base.board.signal_ref(|b| b.tool_open))
        .prop_signal("hint", base.board.signal_ref(|b| !b.tool_open && !b.strokes.is_empty()))
        .prop_signal("parked", base.board.signal_ref(|b| !b.tool_open && !b.strokes.is_empty()))
        .prop_signal("ink", base.stroke_tool.preview.signal_cloned().map(|ink| js(&ink)))
        .apply_if(step == Step::Three, |dom| {
            dom.prop_signal("tolerance", map_ref! {
                let board = base.board.signal_cloned(),
                let settings = base.play_settings.signal_cloned() => {
                    tolerance(board.lane_width, settings.strictness) as f64
                }
            })
        })
        .event(clone!(base => move |evt: TraceDown| base.tool_down(evt.point())))
        .event(clone!(base => move |evt: TraceMove| base.tool_move(evt.point())))
        .event(clone!(base => move |_: TraceUp| base.tool_up()))
        .event(clone!(base => move |evt: PointMove| {
            let d = evt.data();
            base.move_point(d.stroke, d.index, tracing_common::geometry::Point::new(d.x, d.y), false);
        }))
        .event(clone!(base => move |_: PointUp| base.commit_strokes()))
        .event(clone!(base => move |evt: PointDelete| {
            let d = evt.data();
            base.delete_point(d.stroke, d.index);
        }))
    })
}
