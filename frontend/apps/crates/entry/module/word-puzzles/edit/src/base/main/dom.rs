//! The editor canvas: the word search or crossword preview over the theme background.

use super::state::*;
use crate::{base::state::*, strings::*};
use components::{backgrounds::dom::render_backgrounds, module::_common::edit::prelude::*};
use dominator::{clone, html, Dom};
use futures_signals::{map_ref, signal::SignalExt};
use serde::Serialize;
use shared::domain::module::body::word_puzzles::{
    grid_letters, word_errors, CrosswordLayout, Direction, Directions, GridSize, Mode, Origin,
    Step, WordItem, WordLanguage, WordSearchLayout, MIN_WORDS,
};
use std::rc::Rc;
use utils::{events, unwrap::UnwrapJiExt};
use wasm_bindgen::JsValue;
use word_puzzles_common::{
    colors::word_color,
    events::WordAction,
    word_search::{auto_size, was_enlarged, GridWord},
};

/// Word search cell size on the canvas, in rem (a 10 × 10 grid)
const WS_CELL: f64 = 61.0;
/// Crossword square size, in rem (10 squares across)
const CW_CELL: f64 = 77.0;
const HEBREW_FONT: &str = "'Noto Sans Hebrew', 'Assistant-SemiBold', Poppins, sans-serif";

fn js<T: Serialize>(value: &T) -> JsValue {
    serde_wasm_bindgen::to_value(value).unwrap_ji()
}

#[derive(Serialize)]
struct GridLine {
    cells: Vec<(i32, i32)>,
    color: &'static str,
}

#[derive(Serialize)]
struct Square {
    letter: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    number: Option<u8>,
    label: String,
}

impl DomRenderable for Main {
    fn render(state: Rc<Main>) -> Dom {
        let base = state.base.clone();
        let assess_review = base.assess_review;
        html!("empty-fragment", {
            .style("grid-column", "1")
            .style("grid-row", "1")
            .style("width", "100%")
            .style("height", "100%")
            .style("overflow", "hidden")
            .style("position", "relative")
            .child_signal(map_ref! {
                let step = base.step.signal(),
                let mode = base.mode.signal(),
                let has_cw = base.crossword.signal_ref(|l| l.is_some()),
                let has_ws = base.word_search.signal_ref(|l| l.is_some()) => move {
                    // Assess & Review: a crossword sample that placed too few words is shown as
                    // the word search a play would fall back to
                    let mode = if assess_review && *mode == Mode::Crossword && !*has_cw && *has_ws {
                        Mode::WordSearch
                    } else {
                        *mode
                    };
                    (*step, mode)
                }
            }.dedupe().map(clone!(base => move |(step, mode)| {
                match step {
                    Step::Four => None,
                    _ => Some(match mode {
                        Mode::WordSearch => render_word_search(base.clone(), step),
                        Mode::Crossword => render_crossword(base.clone(), step),
                    }),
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

/// Why there's no grid to show, if there isn't
fn empty_message(
    words: &[WordItem],
    language: WordLanguage,
    mode: Mode,
    has_layout: bool,
    suggestions: bool,
) -> &'static str {
    if words.iter().all(|w| w.text.trim().is_empty()) {
        if suggestions {
            STR_EMPTY_CANVAS
        } else {
            STR_EMPTY_CANVAS_NO_SUGGESTIONS
        }
    } else if word_errors(words.iter().map(|w| w.text.as_str()), language, mode)
        .iter()
        .any(Option::is_some)
    {
        STR_FIX_WORDS
    } else if !has_layout && words.len() < MIN_WORDS {
        STR_TOO_FEW_WORDS
    } else if !has_layout {
        STR_FIX_WORDS
    } else {
        ""
    }
}

/// Every placed word, highlighted in list order
fn all_lines(
    layout: &WordSearchLayout,
    words: &[WordItem],
    language: WordLanguage,
) -> Vec<GridLine> {
    words
        .iter()
        .enumerate()
        .filter_map(|(i, w)| {
            let p = layout.placements.iter().find(|p| p.word_id == w.id)?;
            let len = grid_letters(&w.text, language).len();
            Some(GridLine {
                cells: WordSearchLayout::path(p, len),
                color: word_color(i),
            })
        })
        .collect()
}

/// One example word per enabled direction (Settings), with its arrow and text
fn example_lines(
    layout: &WordSearchLayout,
    words: &[WordItem],
    language: WordLanguage,
    directions: &Directions,
) -> (Vec<GridLine>, Vec<(&'static str, String, &'static str)>) {
    let groups: [(&'static str, bool, &[Direction]); 4] = [
        ("→", directions.across, &[Direction::Across]),
        ("↓", directions.down, &[Direction::Down]),
        (
            "↘",
            directions.diagonal,
            &[Direction::DiagonalDown, Direction::DiagonalUp],
        ),
        (
            "←",
            directions.backwards,
            &[
                Direction::AcrossBack,
                Direction::DownBack,
                Direction::DiagonalDownBack,
                Direction::DiagonalUpBack,
            ],
        ),
    ];
    let mut lines = Vec::new();
    let mut legend = Vec::new();
    for (arrow, on, dirs) in groups {
        if !on {
            continue;
        }
        let found = layout
            .placements
            .iter()
            .find(|p| dirs.contains(&p.dir))
            .and_then(|p| {
                let w = words.iter().find(|w| w.id == p.word_id)?;
                Some((p, w))
            });
        if let Some((p, w)) = found {
            let color = word_color(lines.len());
            lines.push(GridLine {
                cells: WordSearchLayout::path(p, grid_letters(&w.text, language).len()),
                color,
            });
            legend.push((arrow, w.text.clone(), color));
        }
    }
    (lines, legend)
}

fn render_word_search(base: Rc<Base>, step: Step) -> Dom {
    let editing = step == Step::One;
    let assess_review = base.assess_review;
    html!("wp-edit-canvas", {
        .apply(|dom| dom.style_signal("--wp-font", base.topic.signal_ref(|t| t.language.is_rtl().then_some(HEBREW_FONT))))
        .event(clone!(base => move |evt: WordAction| {
            let action = evt.data();
            if action.kind == "grid-size" {
                let size = match action.value.as_deref() {
                    Some("8") => GridSize::Fixed(8),
                    Some("10") => GridSize::Fixed(10),
                    Some("12") => GridSize::Fixed(12),
                    _ => GridSize::Auto,
                };
                base.set_grid_size(size);
            }
        }))
        .prop_signal("caption", map_ref! {
            let suggest = base.suggest.signal_cloned(),
            let fresh = base.words.signal_ref(|w| !w.is_empty() && w.iter().all(|w| w.origin == Origin::Suggested)) => move {
                if assess_review {
                    STR_AR_CAPTION
                } else if !editing {
                    ""
                } else if matches!(suggest, SuggestState::Suggested { .. }) && *fresh {
                    STR_WS_CAPTION_FRESH
                } else {
                    STR_WS_CAPTION
                }
            }
        })
        .prop_signal("note", base.word_search.signal_ref(move |l| {
            match l {
                Some(layout) if editing && !assess_review && was_enlarged(layout) => STR_ENLARGED,
                _ => "",
            }
        }))
        .prop_signal("empty", map_ref! {
            let words = base.words.signal_cloned(),
            let layout = base.word_search.signal_ref(|l| l.is_some()),
            let language = base.topic.signal_ref(|t| t.language),
            let suggestions = base.suggestions_available.signal() => move {
                if *layout {
                    ""
                } else if assess_review {
                    STR_AR_EMPTY
                } else {
                    empty_message(words, *language, Mode::WordSearch, false, *suggestions)
                }
            }
        })
        // Assess & Review: each play builds its own grid, so no grid size or Shuffle
        .apply_if(editing && !assess_review, |dom| {
            dom.child(html!("wp-grid-size", {
                .prop("slot", "toolbar-start")
                .prop_signal("value", base.word_search.signal_ref(|l| match l.as_ref().map(|l| l.grid_size) {
                    Some(GridSize::Fixed(n)) => n.to_string(),
                    _ => "auto".to_string(),
                }))
                .prop_signal("auto", map_ref! {
                    let words = base.words.signal_cloned(),
                    let language = base.topic.signal_ref(|t| t.language) => {
                        auto_size(&GridWord::from_items(words, *language)) as f64
                    }
                })
            }))
            .child(html!("wp-pill-button", {
                .prop("slot", "toolbar-end")
                .prop("icon", "shuffle")
                .text(STR_SHUFFLE)
                .prop_signal("disabled", base.word_search.signal_ref(|l| l.is_none()))
                .event(clone!(base => move |_: events::Click| base.shuffle()))
            }))
        })
        .child_signal(map_ref! {
            let layout = base.word_search.signal_cloned(),
            let words = base.words.signal_cloned(),
            let settings = base.play_settings.signal_cloned(),
            let language = base.topic.signal_ref(|t| t.language) => move {
                layout.clone().map(|layout| {
                    let (lines, legend) = if step == Step::Three {
                        example_lines(&layout, words, *language, &settings.directions)
                    } else {
                        (all_lines(&layout, words, *language), Vec::new())
                    };
                    (layout, lines, legend, *language)
                })
            }
        }.map(move |data| {
            data.map(|(layout, lines, legend, language)| {
                html!("div", {
                    .style("display", "flex")
                    .style("flex-direction", "column")
                    .style("align-items", "center")
                    .style("gap", "16rem")
                    .child(html!("wp-word-search-grid", {
                        .prop("size", layout.size as f64)
                        .prop("cells", js(&layout.cells))
                        .prop("rtl", language.is_rtl())
                        .prop("cell", (WS_CELL * 10.0 / layout.size as f64).floor())
                        .prop("label", "Word search preview")
                        .prop("highlights", js(&lines))
                    }))
                    .apply_if(!legend.is_empty(), |dom| {
                        dom.child(html!("div", {
                            .style("font-size", "17rem")
                            .style("color", "#272727")
                            .style("background", "rgba(255,255,255,0.85)")
                            .style("border-radius", "8rem")
                            .style("padding", "4rem 10rem")
                            .text(&format!("{STR_EXAMPLE_PREFIX} "))
                            .children(legend.iter().enumerate().map(|(i, (arrow, word, color))| {
                                html!("span", {
                                    .child(html!("strong", {
                                        .style("color", *color)
                                        .text(&format!("{}{arrow} ", if i > 0 { " · " } else { "" }))
                                    }))
                                    .text(word)
                                })
                            }))
                        }))
                    })
                })
            })
        }))
    })
}

/// The squares with answers, for the preview
fn answer_squares(
    layout: &CrosswordLayout,
    words: &[WordItem],
    language: WordLanguage,
) -> Option<Vec<Option<Square>>> {
    let solution = layout.solution(words, language)?;
    let cols = layout.cols as usize;
    Some(
        solution
            .into_iter()
            .enumerate()
            .map(|(i, letter)| {
                letter.map(|letter| Square {
                    letter,
                    number: layout
                        .entries
                        .iter()
                        .find(|e| e.row as usize * cols + e.col as usize == i)
                        .map(|e| e.number),
                    label: String::new(),
                })
            })
            .collect(),
    )
}

fn render_crossword(base: Rc<Base>, step: Step) -> Dom {
    let editing = step == Step::One;
    let assess_review = base.assess_review;
    let caption = if assess_review {
        STR_AR_CAPTION
    } else if editing {
        STR_CW_CAPTION
    } else {
        ""
    };
    html!("wp-edit-canvas", {
        .apply(|dom| dom.style_signal("--wp-font", base.topic.signal_ref(|t| t.language.is_rtl().then_some(HEBREW_FONT))))
        .prop("caption", caption)
        .prop_signal("empty", map_ref! {
            let words = base.words.signal_cloned(),
            let layout = base.crossword.signal_ref(|l| l.as_ref().map_or(false, |l| !l.entries.is_empty())),
            let language = base.topic.signal_ref(|t| t.language),
            let suggestions = base.suggestions_available.signal() => move {
                if *layout {
                    ""
                } else if assess_review {
                    STR_AR_EMPTY
                } else {
                    empty_message(words, *language, Mode::Crossword, false, *suggestions)
                }
            }
        })
        // Assess & Review: no Rearrange
        .apply_if(editing && !assess_review, |dom| {
            dom.child(html!("wp-pill-button", {
                .prop("slot", "toolbar-end")
                .prop("icon", "refresh")
                .text(STR_REARRANGE)
                .prop_signal("disabled", base.crossword.signal_ref(|l| l.is_none()))
                .event(clone!(base => move |_: events::Click| base.shuffle()))
            }))
        })
        .child_signal(map_ref! {
            let layout = base.crossword.signal_cloned(),
            let words = base.words.signal_cloned(),
            let language = base.topic.signal_ref(|t| t.language) => {
                layout.as_ref().filter(|l| !l.entries.is_empty()).and_then(|layout| {
                    answer_squares(layout, words, *language).map(|squares| (layout.rows, layout.cols, squares, *language))
                })
            }
        }.map(|data| {
            data.map(|(rows, cols, squares, language)| {
                let longest = rows.max(cols).max(1) as f64;
                html!("wp-crossword-grid", {
                    .prop("rows", rows as f64)
                    .prop("cols", cols as f64)
                    .prop("rtl", language.is_rtl())
                    .prop("cell", (CW_CELL * 10.0 / longest).min(CW_CELL).floor())
                    .prop("label", "Crossword preview")
                    .prop("squares", js(&squares))
                })
            })
        }))
    })
}
