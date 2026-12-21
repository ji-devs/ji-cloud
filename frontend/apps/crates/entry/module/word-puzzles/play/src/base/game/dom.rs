use super::state::*;
use dominator::{clone, html, Dom};
use futures_signals::{
    map_ref,
    signal::{Signal, SignalExt},
};
use serde::Serialize;
use shared::{
    domain::module::body::{
        word_puzzles::{grid_letters, CheckAnswers, CrosswordInput, Mode, Timer, WordListShows},
        Image,
    },
    media::PngImageFile,
};
use std::rc::Rc;
use utils::{events, path::module_image_url, unwrap::UnwrapJiExt};
use uuid::Uuid;
use wasm_bindgen::JsValue;
use word_puzzles_common::{
    alphabet::keyboard_rows,
    colors::word_color,
    crossword::Board,
    events::{CellDown, CellMove, CellUp, SquareTap, WordAction, WordKey},
    strings::format_time,
};

/// Word search cell size on the stage, in rem
const WS_CELL: f64 = 69.0;
/// Crossword square size on the stage, in rem
const CW_CELL: f64 = 66.0;
/// Miniature sizes on the score card
const WS_MINI: f64 = 41.0;
const CW_MINI: f64 = 50.0;
/// The Hebrew font stack, passed down through `--wp-font`
const HEBREW_FONT: &str = "'Noto Sans Hebrew', 'Assistant-SemiBold', Poppins, sans-serif";

fn js<T: Serialize>(value: &T) -> JsValue {
    serde_wasm_bindgen::to_value(value).unwrap_ji()
}

fn image_url(image: &Image) -> String {
    module_image_url(image.lib, image.kind, PngImageFile::Resized, image.id)
}

#[derive(Serialize)]
struct GridLine {
    cells: Vec<(i32, i32)>,
    color: &'static str,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ListItem {
    text: String,
    color: &'static str,
    found: bool,
    image: Option<String>,
    has_audio: bool,
    playing: bool,
}

#[derive(Serialize)]
struct Square {
    letter: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    number: Option<u8>,
    #[serde(skip_serializing_if = "Option::is_none")]
    state: Option<&'static str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    color: Option<&'static str>,
    label: String,
}

#[derive(Serialize)]
struct ClueItem {
    number: u8,
    text: String,
    solved: bool,
    current: bool,
    index: usize,
}

#[derive(Serialize)]
struct ScoreRow {
    label: String,
    value: String,
}

pub fn render(game: Rc<Game>) -> Dom {
    let base = game.base.clone();
    let rtl = base.language.is_rtl();
    html!("wp-play-layout", {
        .prop("game", match base.mode {
            Mode::WordSearch => "word-search",
            Mode::Crossword => "crossword",
        })
        .prop("rtl", rtl)
        .apply_if(rtl, |dom| dom.style("--wp-font", HEBREW_FONT))
        .prop_signal("status", game.status.signal_cloned())
        .future(base.module_phase.signal_cloned().for_each(clone!(game => move |phase| {
            if game.base.can_play(&phase) {
                game.start();
            }
            async {}
        })))
        .child(html!("wp-banner", {
            .prop("slot", "banner")
            .text(&base.banner)
        }))
        .apply_if(base.settings.timer.is_on(), |dom| dom.child(render_timer(game.clone())))
        .apply(|dom| match base.mode {
            Mode::WordSearch => dom
                .child(render_word_search(game.clone()))
                .child(render_word_list(game.clone())),
            Mode::Crossword => dom
                .child(render_crossword(game.clone()))
                .child(render_clue_panel(game.clone())),
        })
        .child(html!("div", {
            .prop("slot", "aside")
            .style("display", "contents")
            .child_signal(game.toast.signal_cloned().map(clone!(base => move |toast| {
                toast.map(|toast| html!("wp-toast", {
                    .prop("word", toast.word)
                    .prop("color", toast.color)
                    .prop("sub", if toast.playing_sound { base.strings.playing_sound } else { "" })
                }))
            })))
            .child_signal(game.show_tip.signal().map(clone!(base => move |show| {
                show.then(|| html!("wp-tip", { .text(base.strings.drag_tip) }))
            })))
        }))
        .child(render_bottom_start(game.clone()))
        .child(render_bottom_end(game.clone()))
        .child_signal(game.phase.signal_cloned().map(clone!(game => move |phase| match phase {
            Phase::Playing => None,
            Phase::WellDone => Some(html!("wp-well-done", {
                .prop("slot", "overlay")
                .text(game.base.strings.well_done)
            })),
            Phase::Score(info) => Some(render_score_card(game.clone(), info)),
        })))
    })
}

fn render_timer(game: Rc<Game>) -> Dom {
    let countdown = matches!(game.base.settings.timer, Timer::CountDown { .. });
    html!("wp-timer-chip", {
        .prop("slot", "timer")
        .prop("label", game.base.strings.timer)
        .prop_signal("time", game.elapsed.signal().map(clone!(game => move |e| {
            format_time(game.clock_seconds(e))
        })))
        .prop_signal("low", game.elapsed.signal().map(clone!(game => move |e| {
            countdown && game.clock_seconds(e) <= 10
        })))
    })
}

// ---- word search ----

/// The found words' capsules, in found order (so in their colours)
fn found_lines(cells: &[Vec<(i32, i32)>]) -> Vec<GridLine> {
    cells
        .iter()
        .enumerate()
        .map(|(i, cells)| GridLine {
            cells: cells.clone(),
            color: word_color(i),
        })
        .collect()
}

fn render_word_search(game: Rc<Game>) -> Dom {
    let base = game.base.clone();
    let layout = base.word_search.clone().unwrap_ji();
    let state = game.word_search().unwrap_ji();
    html!("wp-word-search-grid", {
        .prop("slot", "grid")
        .prop("size", layout.size as f64)
        .prop("cells", js(&layout.cells))
        .prop("rtl", base.language.is_rtl())
        .prop("cell", (WS_CELL * 10.0 / layout.size as f64).min(WS_CELL).floor())
        .prop("label", base.strings.word_search_grid)
        .prop_signal("interactive", game.phase.signal_cloned().map(|p| matches!(p, Phase::Playing)))
        .prop_signal("highlights", state.found_cells.signal_cloned().map(clone!(game => move |cells| {
            js(&found_lines(&cells))
        })))
        .prop_signal("selection", map_ref! {
            let selection = state.selection.signal(),
            let found = game.found.signal_ref(|f| f.len()) => {
                match selection {
                    Some(s) => js(&GridLine { cells: s.cells(), color: word_color(*found) }),
                    None => JsValue::NULL,
                }
            }
        })
        .prop_signal("flash", state.flash.signal().map(|f| js(&f.map(|c| vec![c]).unwrap_or_default())))
        .event(clone!(game => move |evt: CellDown| {
            let d = evt.data();
            game.cell_down(d.row, d.col);
        }))
        .event(clone!(game => move |evt: CellMove| {
            let d = evt.data();
            game.cell_move(d.row, d.col);
        }))
        .event(clone!(game => move |evt: CellUp| {
            let d = evt.data();
            game.cell_up(d.row, d.col);
        }))
    })
}

fn render_word_list(game: Rc<Game>) -> Dom {
    let base = game.base.clone();
    let shows = match base.settings.word_list_shows {
        WordListShows::Words => "words",
        WordListShows::Pictures => "pictures",
        WordListShows::SoundOnly => "sound",
        WordListShows::Clues => "clues",
    };
    html!("wp-word-list", {
        .prop("slot", "panel")
        .prop("heading", base.strings.words_to_find)
        .prop("shows", shows)
        .prop("hearLabel", base.strings.hear)
        .prop("foundLabel", base.strings.found)
        .prop_signal("count", game.found.signal_ref(clone!(base => move |f| {
            base.strings.n_of_m(f.len(), base.total)
        })))
        .prop_signal("items", { let base = base.clone(); map_ref! {
            let found = game.found.signal_cloned(),
            let playing = base.playing.signal() => move {
                let items: Vec<ListItem> = base.words.iter().map(|w| {
                    let position = found.iter().position(|f| *f == w.id);
                    // the clue (the bank's question) instead of the word; the word once found
                    let text = if base.settings.word_list_shows == WordListShows::Clues
                        && !w.clue.text.trim().is_empty()
                    {
                        if position.is_some() {
                            format!("{} · {}", w.clue.text, w.text)
                        } else {
                            w.clue.text.clone()
                        }
                    } else {
                        w.text.clone()
                    };
                    ListItem {
                        text,
                        color: word_color(position.unwrap_or(0)),
                        found: position.is_some(),
                        image: w.image.as_ref().map(image_url),
                        has_audio: w.audio.is_some(),
                        playing: *playing == Some(w.id),
                    }
                }).collect();
                js(&items)
            }
        }})
        .event(clone!(game => move |evt: WordAction| {
            let action = evt.data();
            if action.kind == "play" {
                if let Some(word) = action.index.and_then(|i| game.base.words.get(i)) {
                    if let Some(audio) = &word.audio {
                        game.base.play_audio(audio, Some(word.id));
                    }
                }
            }
        }))
    })
}

// ---- crossword ----

/// The squares for the grid element
fn squares(
    game: &Game,
    board: &Board,
    typed: &[Option<String>],
    locked: &[bool],
    wrong: &[usize],
    entry: usize,
    cell: usize,
    show_all: bool,
) -> Vec<Option<Square>> {
    let strings = game.base.strings;
    let found = game.found.lock_ref();
    board
        .solution
        .iter()
        .enumerate()
        .map(|(i, answer)| {
            answer.as_ref()?;
            let number = board
                .entries
                .iter()
                .find(|e| e.cells.first() == Some(&i))
                .map(|e| e.number);
            // the colour of a solved word through this square
            let color = board
                .entries
                .iter()
                .filter(|e| e.cells.contains(&i))
                .filter_map(|e| found.iter().position(|f| *f == e.word_id))
                .min()
                .map(word_color);
            let in_entry = board
                .entries
                .get(entry)
                .map_or(false, |e| e.cells.contains(&i));
            let state = if !show_all && i == cell {
                Some("active")
            } else if locked.get(i).copied().unwrap_or(false) && color.is_some() {
                Some("locked")
            } else if wrong.contains(&i) {
                Some("wrong")
            } else if !show_all && in_entry {
                Some("word")
            } else {
                None
            };
            let label = board
                .entries
                .iter()
                .find(|e| e.cells.contains(&i))
                .map(|e| {
                    let dir = if e.across {
                        strings.across
                    } else {
                        strings.down
                    };
                    format!("{} {dir}", e.number)
                })
                .unwrap_or_default();
            Some(Square {
                letter: typed.get(i).cloned().flatten().unwrap_or_default(),
                number,
                state,
                color: if state == Some("locked") { color } else { None },
                label,
            })
        })
        .collect()
}

fn squares_signal(game: Rc<Game>, show_all: bool) -> impl Signal<Item = JsValue> {
    let state = game.crossword().unwrap_ji();
    let (typed, locked, wrong, entry, cell, found) = (
        state.typed.signal_cloned(),
        state.locked.signal_cloned(),
        state.wrong.signal_cloned(),
        state.entry.signal(),
        state.cell.signal(),
        game.found.signal_ref(|f| f.len()),
    );
    map_ref! {
        let typed = typed,
        let locked = locked,
        let wrong = wrong,
        let entry = entry,
        let cell = cell,
        let _found = found => move {
            let board = game.base.board.clone().unwrap_ji();
            js(&squares(&game, &board, typed, locked, wrong, *entry, *cell, show_all))
        }
    }
}

fn render_crossword(game: Rc<Game>) -> Dom {
    let base = game.base.clone();
    let board = base.board.clone().unwrap_ji();
    let longest = board.rows.max(board.cols).max(1) as f64;
    html!("wp-crossword-grid", {
        .prop("slot", "grid")
        .prop("rows", board.rows as f64)
        .prop("cols", board.cols as f64)
        .prop("rtl", base.language.is_rtl())
        .prop("cell", (CW_CELL * 10.0 / longest).min(CW_CELL).floor())
        .prop("label", base.strings.crossword_grid)
        .prop_signal("interactive", game.phase.signal_cloned().map(|p| matches!(p, Phase::Playing)))
        .prop_signal("squares", squares_signal(game.clone(), false))
        // keyboard-only play starts in the grid
        .after_inserted(|elem| {
            gloo_timers::callback::Timeout::new(100, move || {
                use wasm_bindgen::JsCast;
                if let Some(grid) = elem
                    .shadow_root()
                    .and_then(|root| root.query_selector(".grid").ok().flatten())
                    .and_then(|grid| grid.dyn_into::<web_sys::HtmlElement>().ok())
                {
                    let _ = grid.focus();
                }
            })
            .forget();
        })
        .event(clone!(game => move |evt: SquareTap| game.tap_square(evt.data().index)))
        .event(clone!(game => move |evt: WordKey| game.key(&evt.data().key)))
    })
}

fn clue_items(game: &Game, board: &Board, across: bool, entry: usize) -> Vec<ClueItem> {
    let found = game.found.lock_ref();
    board
        .entries
        .iter()
        .enumerate()
        .filter(|(_, e)| e.across == across)
        .map(|(i, e)| ClueItem {
            number: e.number,
            text: game
                .base
                .word(e.word_id)
                .map(|w| w.clue.text.clone())
                .unwrap_or_default(),
            solved: found.contains(&e.word_id),
            current: i == entry,
            index: i,
        })
        .collect()
}

fn render_clue_panel(game: Rc<Game>) -> Dom {
    let base = game.base.clone();
    let board = base.board.clone().unwrap_ji();
    let state = game.crossword().unwrap_ji();
    let strings = base.strings;
    let current_word = clone!(game, board => move |entry: usize| -> Option<(Uuid, String, Option<String>, bool, usize, bool, u8)> {
        let e = board.entries.get(entry)?;
        let word = game.base.word(e.word_id)?;
        let len = grid_letters(&word.text, game.base.language).len();
        Some((
            e.word_id,
            word.clue.text.clone(),
            word.clue.image.as_ref().map(image_url),
            word.clue.audio.is_some(),
            len,
            e.across,
            e.number,
        ))
    });
    html!("wp-clue-panel", {
        .prop("slot", "panel")
        .prop("acrossLabel", strings.across)
        .prop("downLabel", strings.down)
        .prop("hearClueLabel", strings.hear_clue)
        .prop_signal("meta", state.entry.signal().map(clone!(current_word => move |entry| {
            current_word(entry).map(|(_, _, _, _, len, across, number)| {
                let dir = if across { strings.across } else { strings.down };
                format!("{number} {dir} · {len} {}", strings.letters)
            }).unwrap_or_default()
        })))
        .prop_signal("clue", state.entry.signal().map(clone!(current_word => move |entry| {
            current_word(entry).map(|c| c.1).unwrap_or_default()
        })))
        .prop_signal("image", state.entry.signal().map(clone!(current_word => move |entry| {
            current_word(entry).and_then(|c| c.2).unwrap_or_default()
        })))
        .prop_signal("hasAudio", state.entry.signal().map(clone!(current_word => move |entry| {
            current_word(entry).map_or(false, |c| c.3)
        })))
        .prop_signal("across", { let (game, board) = (game.clone(), board.clone()); map_ref! {
            let entry = state.entry.signal(),
            let _found = game.found.signal_ref(|f| f.len()) => move {
                js(&clue_items(&game, &board, true, *entry))
            }
        }})
        .prop_signal("down", { let (game, board) = (game.clone(), board.clone()); map_ref! {
            let entry = state.entry.signal(),
            let _found = game.found.signal_ref(|f| f.len()) => move {
                js(&clue_items(&game, &board, false, *entry))
            }
        }})
        .event(clone!(game => move |evt: WordAction| {
            let action = evt.data();
            match action.kind.as_str() {
                "clue" => {
                    if let Some(i) = action.index {
                        game.select_entry(i);
                    }
                }
                "play-clue" => {
                    let entry = game.crossword().map(|s| s.entry.get()).unwrap_or(0);
                    let word = game.base.board.as_ref()
                        .and_then(|b| b.entries.get(entry))
                        .and_then(|e| game.base.word(e.word_id));
                    if let Some(audio) = word.and_then(|w| w.clue.audio.clone()) {
                        game.base.play_audio(&audio, None);
                    }
                }
                _ => {}
            }
        }))
        .event(clone!(game => move |evt: WordKey| game.key(&evt.data().key)))
        .child(match base.settings.crossword_input {
            CrosswordInput::Keyboard => html!("wp-keyboard", {
                .prop("slot", "input")
                .prop("rows", js(&keyboard_rows(base.language)))
                .prop("rtl", base.language.is_rtl())
                .prop("deleteLabel", strings.delete_letter)
            }),
            CrosswordInput::LetterTiles => html!("wp-letter-tiles", {
                .prop("slot", "input")
                .prop("deleteLabel", strings.delete_letter)
                .prop_signal("tiles", state.tiles.signal_cloned().map(|t| js(&t)))
            }),
        })
    })
}

// ---- buttons ----

fn render_bottom_start(game: Rc<Game>) -> Dom {
    let base = game.base.clone();
    html!("div", {
        .prop("slot", "bottom-start")
        .style("display", "contents")
        .child(html!("wp-round-button", {
            .prop("kind", "speaker")
            .prop("label", base.strings.hear_instructions)
            .prop("disabled", base.instructions.audio.is_none())
            .event(clone!(base => move |_: events::Click| base.play_instructions()))
        }))
        .apply_if(base.settings.hints, |dom| {
            dom.child(html!("wp-round-button", {
                .prop("kind", "hint")
                .prop("label", base.strings.hint)
                .prop_signal("disabled", hint_disabled_signal(game.clone()))
                .event(clone!(game => move |_: events::Click| match game.base.mode {
                    Mode::WordSearch => game.word_search_hint(),
                    Mode::Crossword => game.crossword_hint(),
                }))
            }))
        })
    })
}

fn hint_disabled_signal(game: Rc<Game>) -> impl Signal<Item = bool> {
    let (typed, entry) = match game.crossword() {
        Some(s) => (
            s.typed.signal_ref(|_| ()).boxed_local(),
            s.entry.signal().map(|_| ()).boxed_local(),
        ),
        None => (
            futures_signals::signal::always(()).boxed_local(),
            futures_signals::signal::always(()).boxed_local(),
        ),
    };
    map_ref! {
        let found = game.found.signal_ref(|f| f.len()),
        let playing = game.phase.signal_cloned().map(|p| matches!(p, Phase::Playing)),
        let _typed = typed,
        let _entry = entry => move {
            !*playing || *found >= game.base.total || match game.base.mode {
                Mode::WordSearch => false,
                Mode::Crossword => !game.crossword_hint_available(),
            }
        }
    }
}

fn render_bottom_end(game: Rc<Game>) -> Dom {
    let base = game.base.clone();
    let check =
        base.mode == Mode::Crossword && base.settings.check_answers == CheckAnswers::AtTheEnd;
    html!("div", {
        .prop("slot", "bottom-end")
        .style("display", "contents")
        .child_signal(map_ref! {
            let elapsed = game.elapsed.signal(),
            let playing = game.phase.signal_cloned().map(|p| matches!(p, Phase::Playing)) => {
                *playing && *elapsed >= FINISH_AFTER_SECONDS
            }
        }.dedupe().map(clone!(game => move |show| {
            show.then(|| html!("wp-stage-button", {
                .text(game.base.strings.finish)
                .event(clone!(game => move |_: events::Click| game.end_attempt()))
            }))
        })))
        .apply_if(check, |dom| {
            let state = game.crossword().unwrap_ji();
            dom.child(html!("wp-stage-button", {
                .prop("filled", true)
                .text(base.strings.check)
                .prop_signal("disabled", { let game = game.clone(); map_ref! {
                    let _typed = state.typed.signal_ref(|_| ()),
                    let playing = game.phase.signal_cloned().map(|p| matches!(p, Phase::Playing)) => move {
                        !*playing || !game.can_check()
                    }
                }})
                .event(clone!(game => move |_: events::Click| {
                    if game.can_check() {
                        game.check_answers();
                    }
                }))
            }))
        })
    })
}

// ---- score card ----

/// Focus the `<button>` inside a `button-rect` once it has rendered.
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

fn render_score_card(game: Rc<Game>, info: Rc<ScoreInfo>) -> Dom {
    let base = game.base.clone();
    let strings = base.strings;
    let heading = if info.score < word_puzzles_common::scoring::GOOD_SCORE {
        strings.nice_try
    } else {
        match base.mode {
            Mode::WordSearch => strings.great_job,
            Mode::Crossword => strings.crossword_solved,
        }
    };
    let mut rows = vec![
        ScoreRow {
            label: match base.mode {
                Mode::WordSearch => strings.words_found,
                Mode::Crossword => strings.words_solved,
            }
            .to_string(),
            value: strings.n_of_m(info.found, base.total),
        },
        ScoreRow {
            label: strings.hints_used.to_string(),
            value: info.hints.to_string(),
        },
    ];
    if base.settings.timer.is_on() {
        rows.push(ScoreRow {
            label: strings.time.to_string(),
            value: format_time(info.seconds),
        });
    }
    let best_line = if info.saved_best {
        strings.saved_best.to_string()
    } else {
        format!("{} {}%", strings.your_best_is, info.best)
    };

    html!("wp-score-card", {
        .prop("slot", "overlay")
        .prop("heading", heading)
        .prop("score", info.score as f64)
        .prop("stars", info.stars as f64)
        .prop("starsLabel", strings.stars)
        .prop("rows", js(&rows))
        .prop("bestLine", best_line)
        .prop("savedBest", info.saved_best)
        .child(match base.mode {
            Mode::WordSearch => {
                let layout = base.word_search.clone().unwrap_ji();
                let cells = game.word_search().map(|s| s.found_cells.get_cloned()).unwrap_or_default();
                html!("wp-word-search-grid", {
                    .prop("slot", "grid")
                    .prop("size", layout.size as f64)
                    .prop("cells", js(&layout.cells))
                    .prop("rtl", base.language.is_rtl())
                    .prop("cell", (WS_MINI * 10.0 / layout.size as f64).min(WS_MINI).floor())
                    .prop("label", strings.word_search_grid)
                    .prop("highlights", js(&found_lines(&cells)))
                })
            }
            Mode::Crossword => {
                let board = base.board.clone().unwrap_ji();
                let state = game.crossword().unwrap_ji();
                let longest = board.rows.max(board.cols).max(1) as f64;
                let squares = squares(
                    &game,
                    &board,
                    &state.typed.lock_ref(),
                    &state.locked.lock_ref(),
                    &state.wrong.lock_ref(),
                    usize::MAX,
                    usize::MAX,
                    true,
                );
                html!("wp-crossword-grid", {
                    .prop("slot", "grid")
                    .prop("flat", true)
                    .prop("rows", board.rows as f64)
                    .prop("cols", board.cols as f64)
                    .prop("rtl", base.language.is_rtl())
                    .prop("cell", (CW_MINI * 10.0 / longest).min(CW_MINI).floor())
                    .prop("label", strings.crossword_grid)
                    .prop("squares", js(&squares))
                })
            }
        })
        .child(html!("button-rect", {
            .prop("slot", "actions")
            .prop("kind", "outline")
            .prop("color", "blue")
            .prop("size", "large")
            .text(strings.play_again)
            .after_inserted(focus_inner_button)
            .event(clone!(game => move |_: events::Click| game.play_again()))
        }))
        .child(html!("button-rect", {
            .prop("slot", "actions")
            .prop("kind", "filled")
            .prop("color", "blue")
            .prop("size", "large")
            .text(strings.done)
            .event(clone!(game => move |_: events::Click| game.done()))
        }))
    })
}
