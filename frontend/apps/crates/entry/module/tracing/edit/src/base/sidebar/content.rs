//! Step 2 (Content) sidebar: Letters / Numbers / Shapes / Upload, the alphabet dropdown,
//! case toggle, glyph grid, item sound, and the stroke tool.

use crate::{base::state::*, strings::*};
use components::{
    audio::input::{AudioInput, AudioInputCallbacks, AudioInputOptions},
    image::search::{ImageSearch, ImageSearchCallbacks, ImageSearchKind, ImageSearchOptions},
};
use dominator::{clone, html, Dom};
use futures_signals::{map_ref, signal::SignalExt};
use serde::Serialize;
use shared::domain::module::body::{
    tracing::{BuiltInSet, ItemSource, LetterCase},
    Audio,
};
use std::rc::Rc;
use tracing_common::{
    board::ItemNoun,
    events::{TracingAction, TracingActionData},
};
use utils::{events, unwrap::UnwrapJiExt};
use wasm_bindgen::JsValue;

fn js<T: Serialize>(value: &T) -> JsValue {
    serde_wasm_bindgen::to_value(value).unwrap_ji()
}

#[derive(Serialize)]
struct GridGlyph {
    label: String,
    state: &'static str,
    disabled: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    icon: Option<Vec<String>>,
}

#[derive(Serialize)]
struct SelectOption {
    value: String,
    label: String,
}

fn option(value: &str, label: &str) -> SelectOption {
    SelectOption {
        value: value.to_string(),
        label: label.to_string(),
    }
}

pub fn render(base: Rc<Base>) -> Dom {
    html!("tracing-sidebar", {
        .child_signal(base.alphabet_editor.signal_cloned().map(clone!(base => move |editor| {
            Some(match editor {
                Some(editor) => render_alphabet_editor(base.clone(), editor),
                None => render_tabs_and_body(base.clone()),
            })
        })))
    })
}

fn tab_value(tab: ContentTab) -> &'static str {
    match tab {
        ContentTab::Letters => "letters",
        ContentTab::Numbers => "numbers",
        ContentTab::Shapes => "shapes",
        ContentTab::Upload => "upload",
    }
}

fn render_tabs_and_body(base: Rc<Base>) -> Dom {
    html!("tracing-sidebar-section", {
        .child(html!("tracing-segmented", {
            .attr("role", "tablist")
            .prop("kind", "tab")
            .prop("options", js(&vec![
                option("letters", STR_TAB_LETTERS),
                option("numbers", STR_TAB_NUMBERS),
                option("shapes", STR_TAB_SHAPES),
                option("upload", STR_TAB_UPLOAD),
            ]))
            .prop_signal("value", base.tab.signal().map(tab_value))
            .event(clone!(base => move |evt: TracingAction| {
                let tab = match evt.data().value.as_deref() {
                    Some("numbers") => ContentTab::Numbers,
                    Some("shapes") => ContentTab::Shapes,
                    Some("upload") => ContentTab::Upload,
                    _ => ContentTab::Letters,
                };
                base.select_tab(tab);
            }))
        }))
        .child_signal(map_ref! {
            let tab = base.tab.signal(),
            let editing = base.editing_strokes.signal() => (*tab, *editing)
        }.map(clone!(base => move |(tab, editing)| {
            Some(if editing && tab != ContentTab::Upload {
                render_stroke_tool(base.clone(), true)
            } else {
                match tab {
                    ContentTab::Letters => render_letters(base.clone()),
                    ContentTab::Numbers | ContentTab::Shapes => render_grid_tab(base.clone()),
                    ContentTab::Upload => render_upload(base.clone()),
                }
            })
        })))
    })
}

fn render_letters(base: Rc<Base>) -> Dom {
    html!("tracing-sidebar-section", {
        .child(html!("tracing-select", {
            .prop("label", STR_ALPHABET)
            .prop("kind", "alphabet")
            .prop_signal("value", base.source.signal_ref(|source| match source {
                ItemSource::BuiltIn { set: BuiltInSet::HebrewPrint, .. } => "hebrew_print".to_string(),
                ItemSource::BuiltIn { set: BuiltInSet::HebrewCursive, .. } => "hebrew_cursive".to_string(),
                ItemSource::SharedAlphabet { id, .. } => id.to_string(),
                _ => "english".to_string(),
            }))
            .prop_signal("options", base.alphabets.signal_cloned().map(clone!(base => move |alphabets| {
                let mut options = vec![
                    option("english", STR_ENGLISH),
                    option("hebrew_print", STR_HEBREW_PRINT),
                    option("hebrew_cursive", STR_HEBREW_CURSIVE),
                ];
                options.extend(alphabets.iter().map(|a| option(&a.id.to_string(), &a.name)));
                options.push(option("add", STR_ADD_LANGUAGE));
                if base.is_admin {
                    options.push(option("manage", STR_MANAGE_LANGUAGES));
                }
                js(&options)
            })))
            .event(clone!(base => move |evt: TracingAction| {
                if let Some(value) = evt.data().value {
                    base.select_alphabet(&value);
                }
            }))
        }))
        .child_signal(map_ref! {
            let source = base.source.signal_cloned(),
            let _alphabet = base.alphabet.signal_cloned() => source.clone()
        }.map(clone!(base => move |source| {
            base.source_has_case().then(|| {
                let case = match source {
                    ItemSource::BuiltIn { case, .. } | ItemSource::SharedAlphabet { case, .. } => case,
                    ItemSource::Upload => LetterCase::Upper,
                };
                html!("tracing-segmented", {
                    .attr("role", "radiogroup")
                    .attr("aria-label", STR_CASE_LABEL)
                    .prop("kind", "case")
                    .prop("options", js(&vec![option("upper", STR_CASE_UPPER), option("lower", STR_CASE_LOWER)]))
                    .prop("value", if case == LetterCase::Lower { "lower" } else { "upper" })
                    .event(clone!(base => move |evt: TracingAction| {
                        base.set_case(if evt.data().value.as_deref() == Some("lower") {
                            LetterCase::Lower
                        } else {
                            LetterCase::Upper
                        });
                    }))
                })
            })
        })))
        .child_signal(map_ref! {
            let source = base.source.signal_cloned(),
            let alphabets = base.alphabets.signal_cloned() => {
                match source {
                    ItemSource::SharedAlphabet { id, .. } => alphabets.iter().any(|a| a.id == *id && a.can_edit),
                    _ => false,
                }
            }
        }.map(clone!(base => move |can_edit| {
            can_edit.then(|| html!("button-rect", {
                .prop("kind", "outline")
                .prop("color", "blue")
                .text(STR_DRAW_ALPHABET_STROKES)
                .event(clone!(base => move |_: events::Click| base.edit_current_alphabet()))
            }))
        })))
        .child(render_grid(base.clone()))
        .child(render_item_sound(base))
    })
}

fn render_grid_tab(base: Rc<Base>) -> Dom {
    html!("tracing-sidebar-section", {
        .child(render_grid(base.clone()))
        .child(render_item_sound(base))
    })
}

fn render_grid(base: Rc<Base>) -> Dom {
    html!("tracing-letter-grid", {
        .prop("disabledTooltip", STR_NOT_READY)
        .prop_signal("rtl", base.source.signal_cloned().map(clone!(base => move |_| base.source_is_rtl())))
        .prop_signal("glyphs", {
            let state = base.clone();
            map_ref! {
            let items = base.items.signal_cloned(),
            let current = base.current.signal(),
            let source = base.source.signal_cloned(),
            let _alphabet = base.alphabet.signal_cloned() => move {
                let is_shapes = matches!(source, ItemSource::BuiltIn { set: BuiltInSet::Shapes, .. });
                let current_label = items.get(*current).map(|i| i.label.clone());
                let glyphs: Vec<GridGlyph> = state.source_glyphs().into_iter().map(|g| {
                    let state = if Some(&g.label) == current_label.as_ref() {
                        "current"
                    } else if items.iter().any(|i| i.label == g.label) {
                        "selected"
                    } else {
                        ""
                    };
                    GridGlyph {
                        icon: is_shapes.then(|| g.strokes.iter().map(|s| s.path.clone()).collect()),
                        label: g.label,
                        state,
                        disabled: !g.ready,
                    }
                }).collect();
                js(&glyphs)
            }
        }
        })
        .event(clone!(base => move |evt: TracingAction| {
            let action = evt.data();
            if action.kind == "glyph" {
                if let Some(label) = action.value {
                    base.select_glyph(&label);
                }
            }
        }))
    })
}

fn render_item_sound(base: Rc<Base>) -> Dom {
    html!("div", {
        .child_signal(map_ref! {
            let items = base.items.signal_cloned(),
            let current = base.current.signal() => {
                items.get(*current).map(|item| (item.id, item.label.clone()))
            }
        }.dedupe_cloned().map(clone!(base => move |current| {
            current.map(|(_, item_label)| {
                let text = match ItemNoun::for_source(&base.source.get_cloned()) {
                    ItemNoun::Letter => format!("{STR_LETTER_SOUND} ({item_label})"),
                    ItemNoun::Number => format!("{STR_NUMBER_SOUND} ({item_label})"),
                    ItemNoun::Shape => STR_SHAPE_SOUND.to_string(),
                };
                let audio_signal = map_ref! {
                    let items = base.items.signal_cloned(),
                    let current = base.current.signal() => {
                        items.get(*current).and_then(|i| i.audio.clone())
                    }
                };
                let input = AudioInput::new(
                    AudioInputOptions::new(Some(audio_signal)),
                    AudioInputCallbacks::new(
                        Some(clone!(base => move |audio: Audio| base.set_item_audio(Some(audio)))),
                        Some(clone!(base => move || base.set_item_audio(None))),
                    ),
                );
                html!("tracing-sidebar-section", {
                    .prop("heading", &text)
                    .child(AudioInput::render(input, None))
                })
            })
        })))
    })
}

fn render_upload(base: Rc<Base>) -> Dom {
    let search = ImageSearch::new(
        ImageSearchOptions {
            kind: ImageSearchKind::Sticker,
            ..ImageSearchOptions::default()
        },
        ImageSearchCallbacks::new(Some(clone!(base => move |image: Option<_>| {
            if let Some(image) = image {
                base.set_item_picture(image);
            }
        }))),
    );
    html!("tracing-sidebar-section", {
        .child(html!("tracing-sidebar-section", {
            .prop("heading", STR_PICTURE)
            .child(search.render(None))
        }))
        .child_signal(base.items.signal_ref(|items| !items.is_empty()).map(clone!(base => move |has| {
            has.then(|| render_stroke_tool(base.clone(), false))
        })))
        .child(html!("div", {
            .style("display", "flex")
            .style("gap", "10px")
            .child(html!("button-rect", {
                .prop("kind", "outline")
                .prop("color", "blue")
                .text(STR_ADD_ANOTHER_SHAPE)
                .event(clone!(base => move |_: events::Click| base.add_upload_item()))
            }))
            .child_signal(base.items.signal_ref(|items| !items.is_empty()).map(clone!(base => move |has| {
                has.then(|| html!("button-rect", {
                    .prop("kind", "text")
                    .prop("color", "red")
                    .text(STR_REMOVE_SHAPE)
                    .event(clone!(base => move |_: events::Click| base.remove_current_upload_item()))
                }))
            })))
        }))
        .child(render_item_sound(base))
    })
}

fn handle_tool_action(base: &Rc<Base>, action: TracingActionData) {
    match action.kind.as_str() {
        "tool" => base.set_tool_mode(if action.value.as_deref() == Some("edit") {
            ToolMode::Edit
        } else {
            ToolMode::Draw
        }),
        "clear" => base.clear_strokes(),
        "stroke" => {
            if let Some(i) = action.index {
                base.select_stroke(i);
            }
        }
        "stroke-delete" => {
            if let Some(i) = action.index {
                base.delete_stroke(i);
            }
        }
        "stroke-move" => {
            if let (Some(from), Some(to)) = (action.index, action.to) {
                base.move_stroke(from, to);
            }
        }
        "lane" => {
            if let Some(n) = action.number {
                base.set_lane_width(n as f32);
            }
        }
        _ => {}
    }
}

/// The stroke tool panel. `with_done` adds the button that closes "Edit stroke order".
fn render_stroke_tool(base: Rc<Base>, with_done: bool) -> Dom {
    html!("tracing-stroke-tool", {
        .prop("heading", STR_DRAW_STROKES_HEADING)
        .prop_signal("count", base.board.signal_ref(|b| b.strokes.len() as f64))
        .prop_signal("laneWidth", base.board.signal_ref(|b| b.lane_width as f64))
        .prop_signal("selected", base.board.signal_ref(|b| b.highlight as f64))
        .prop_signal("tool", base.stroke_tool.mode.signal().map(|m| match m {
            ToolMode::Draw => "draw",
            ToolMode::Edit => "edit",
        }))
        .event(clone!(base => move |evt: TracingAction| handle_tool_action(&base, evt.data())))
        .apply_if(with_done, |dom| {
            dom.child(html!("button-rect", {
                .prop("kind", "filled")
                .prop("color", "blue")
                .text(STR_DONE_EDITING)
                .event(clone!(base => move |_: events::Click| base.set_editing_strokes(false)))
            }))
        })
    })
}

fn render_alphabet_editor(base: Rc<Base>, editor: Rc<AlphabetEditor>) -> Dom {
    html!("tracing-sidebar-section", {
        .child(html!("h2", {
            .text_signal(map_ref! {
                let alphabet = editor.alphabet.signal_cloned(),
                let index = editor.index.signal() => {
                    let label = alphabet.glyphs.get(*index).map(|g| g.label.clone()).unwrap_or_default();
                    format!("{} — {label} ({} {STR_OF} {})", alphabet.name, index + 1, alphabet.glyphs.len())
                }
            })
        }))
        .child(html!("div", {
            .attr("role", "status")
            .text_signal(editor.alphabet.signal_ref(|a| {
                format!("{} {STR_OF} {} {STR_LETTERS_READY}", a.ready_count(), a.glyphs.len())
            }))
        }))
        .child_signal(editor.error.signal_cloned().map(|error| {
            error.map(|error| html!("div", {
                .attr("role", "alert")
                .text(&error)
            }))
        }))
        .child(render_stroke_tool(base.clone(), false))
        .child(html!("div", {
            .style("display", "flex")
            .style("gap", "10px")
            .child(html!("button-rect", {
                .prop("kind", "outline")
                .prop("color", "blue")
                .text(STR_PREVIOUS)
                .event(clone!(base => move |_: events::Click| base.alphabet_glyph_step(-1)))
            }))
            .child(html!("button-rect", {
                .prop("kind", "outline")
                .prop("color", "blue")
                .text(STR_NEXT)
                .event(clone!(base => move |_: events::Click| base.alphabet_glyph_step(1)))
            }))
            .child(html!("button-rect", {
                .prop("kind", "filled")
                .prop("color", "blue")
                .text(STR_DONE_EDITING)
                .event(clone!(base => move |_: events::Click| base.close_alphabet_editor()))
            }))
        }))
    })
}
