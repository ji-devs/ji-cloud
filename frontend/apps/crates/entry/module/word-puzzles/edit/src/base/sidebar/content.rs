//! Step 1 (Content) sidebar: the game switch, the topic box, the word list, the clues, and
//! the selected word's sound or picture.

use crate::{base::state::*, strings::*};
use components::{
    audio::input::{AudioInput, AudioInputCallbacks, AudioInputOptions},
    image::search::{ImageSearch, ImageSearchCallbacks, ImageSearchKind, ImageSearchOptions},
};
use dominator::{clone, html, Dom};
use futures_signals::{map_ref, signal::SignalExt};
use serde::Serialize;
use shared::domain::module::body::{
    word_puzzles::{
        word_errors, AgeBand, CrosswordLayout, Mode, Origin, WordItem, WordLanguage, MAX_WORDS,
        MIN_CROSSWORD_ENTRIES, MIN_WORDS,
    },
    Audio, Image,
};
use std::rc::Rc;
use utils::{events, unwrap::UnwrapJiExt};
use wasm_bindgen::JsValue;
use word_puzzles_common::events::{ActionData, WordAction};

fn js<T: Serialize>(value: &T) -> JsValue {
    serde_wasm_bindgen::to_value(value).unwrap_ji()
}

#[derive(Serialize)]
struct Opt {
    value: &'static str,
    label: &'static str,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct WordRow {
    id: String,
    text: String,
    suggested: bool,
    error: Option<String>,
    has_image: bool,
    has_audio: bool,
    selected: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ClueRow {
    id: String,
    number: u8,
    arrow: &'static str,
    direction: &'static str,
    word: String,
    edited: bool,
    clue: String,
    has_image: bool,
    has_audio: bool,
    selected: bool,
    loading: bool,
}

/// The placed entries in clue order (number, across first), with each word's index in the list
pub fn clue_order(layout: &CrosswordLayout, words: &[WordItem]) -> Vec<(usize, u8, bool)> {
    let mut entries: Vec<_> = layout
        .entries
        .iter()
        .filter_map(|e| {
            words
                .iter()
                .position(|w| w.id == e.word_id)
                .map(|i| (i, e.number, e.across))
        })
        .collect();
    entries.sort_by_key(|(_, number, across)| (*number, !*across));
    entries
}

pub fn render(base: Rc<Base>) -> Dom {
    html!("wp-sidebar-layout", {
        .event(clone!(base => move |evt: WordAction| handle(&base, evt.data())))
        .child(html!("wp-segmented", {
            .prop("slot", "top")
            .prop("kind", "mode")
            .prop("label", STR_GAME)
            .prop("options", js(&vec![
                Opt { value: "word-search", label: STR_WORD_SEARCH },
                Opt { value: "crossword", label: STR_CROSSWORD },
            ]))
            .prop_signal("value", base.mode.signal().map(|m| match m {
                Mode::WordSearch => "word-search",
                Mode::Crossword => "crossword",
            }))
        }))
        .child_signal(base.mode.signal().map(clone!(base => move |mode| {
            (mode == Mode::Crossword).then(|| html!("wp-segmented", {
                .prop("slot", "top")
                .prop("kind", "tab")
                .prop("tabs", true)
                .prop("options", js(&vec![
                    Opt { value: "words", label: STR_TAB_WORDS },
                    Opt { value: "clues", label: STR_TAB_CLUES },
                ]))
                .prop_signal("value", base.tab.signal().map(|t| match t {
                    ContentTab::Words => "words",
                    ContentTab::Clues => "clues",
                }))
            }))
        })))
        .child_signal(map_ref! {
            let mode = base.mode.signal(),
            let tab = base.tab.signal() => {
                if *mode == Mode::Crossword && *tab == ContentTab::Clues {
                    ContentTab::Clues
                } else {
                    ContentTab::Words
                }
            }
        }.dedupe().map(clone!(base => move |tab| {
            Some(match tab {
                ContentTab::Words => render_words(base.clone()),
                ContentTab::Clues => render_clues(base.clone()),
            })
        })))
        // the fixed bottom area
        .child_signal(map_ref! {
            let mode = base.mode.signal(),
            let tab = base.tab.signal(),
            let available = base.suggestions_available.signal() => {
                (*mode == Mode::Crossword && *tab == ContentTab::Clues, *available)
            }
        }.dedupe().map(clone!(base => move |(clues, available)| {
            if clues {
                available.then(|| html!("button-rect", {
                    .prop("slot", "bottom")
                    .prop("kind", "outline")
                    .prop("color", "blue")
                    .text(STR_SUGGEST_ALL_CLUES)
                    .event(clone!(base => move |_: events::Click| base.suggest_all_clues()))
                }))
            } else {
                Some(html!("button-rect", {
                    .prop("slot", "bottom")
                    .prop("kind", "outline")
                    .prop("color", "blue")
                    .text(STR_ADD_WORD)
                    .prop_signal("disabled", base.words.signal_ref(|w| w.len() >= MAX_WORDS))
                    .event(clone!(base => move |_: events::Click| base.add_word()))
                }))
            }
        })))
    })
}

fn handle(base: &Rc<Base>, action: ActionData) {
    let value = action.value.clone().unwrap_or_default();
    let index = action.index;
    match action.kind.as_str() {
        "mode" => base.set_mode(if value == "crossword" {
            Mode::Crossword
        } else {
            Mode::WordSearch
        }),
        "tab" => {
            base.panel.set(None);
            base.tab.set(if value == "clues" {
                ContentTab::Clues
            } else {
                ContentTab::Words
            });
        }
        "topic" => base.topic_commit(value),
        "age" => base.set_age(&value),
        "language" => base.set_language(&value),
        "count" => {
            if let Some(n) = action.number {
                base.count.set((n as u8).clamp(4, 12));
            }
        }
        "note-close" => base.note_closed.set(true),
        "new-list" => base.new_list(),
        "add-more" => base.add_more(),
        "select" => {
            if let Some(i) = index {
                base.select(i, None);
            }
        }
        "word-input" => {
            if let Some(i) = index {
                base.word_input(i, value);
            }
        }
        "word-commit" => {
            if let Some(i) = index {
                base.word_commit(i, value);
            }
        }
        "picture" => {
            if let Some(i) = index {
                base.select(i, Some(Panel::WordPicture));
            }
        }
        "sound" => {
            if let Some(i) = index {
                base.select(i, Some(Panel::WordSound));
            }
        }
        "remove" => {
            if let Some(i) = index {
                base.remove_word(i);
            }
        }
        kind @ ("clue-select" | "clue-input" | "clue-commit" | "clue-refresh" | "clue-picture"
        | "clue-sound") => {
            let Some(row) = index else {
                return;
            };
            let word_index = base
                .crossword
                .lock_ref()
                .as_ref()
                .and_then(|l| clue_order(l, &base.words.lock_ref()).get(row).map(|e| e.0));
            let Some(i) = word_index else {
                return;
            };
            match kind {
                "clue-select" => base.selected.set_neq(Some(i)),
                "clue-input" => base.clue_input(i, value),
                "clue-commit" => base.clue_commit(i, value),
                "clue-refresh" => base.refresh_clue(i),
                "clue-picture" => {
                    base.selected.set(Some(i));
                    base.panel.set(Some(Panel::CluePicture));
                }
                _ => {
                    base.selected.set(Some(i));
                    base.panel.set(Some(Panel::ClueSound));
                }
            }
        }
        _ => {}
    }
}

fn age_id(age: AgeBand) -> &'static str {
    age.as_str_id()
}

fn render_words(base: Rc<Base>) -> Dom {
    html!("div", {
        .style("display", "contents")
        .child(html!("wp-topic-box", {
            .prop_signal("topic", base.topic.signal_ref(|t| t.text.clone()))
            .prop_signal("age", base.topic.signal_ref(|t| age_id(t.age)))
            .prop_signal("language", base.topic.signal_ref(|t| t.language.code()))
            .prop_signal("count", base.count.signal().map(|c| c as f64))
        }))
        .child_signal(render_note(base.clone()))
        .child(html!("wp-word-rows", {
            .prop("hint", STR_PICTURES_HINT)
            .prop_signal("rows", map_ref! {
                let words = base.words.signal_cloned(),
                let selected = base.selected.signal(),
                let mode = base.mode.signal(),
                let language = base.topic.signal_ref(|t| t.language) => {
                    js(&word_rows(words, *selected, *mode, *language))
                }
            })
            .prop_signal("loading", base.suggest.signal_ref(|s| matches!(s, SuggestState::Loading(_))))
            .prop_signal("suggestMore", map_ref! {
                let available = base.suggestions_available.signal(),
                let closed = base.note_closed.signal(),
                let has_words = base.words.signal_ref(|w| !w.is_empty()),
                let loading = base.suggest.signal_ref(|s| matches!(s, SuggestState::Loading(_))) => {
                    *available && *closed && *has_words && !*loading
                }
            })
            .prop_signal("suggestMoreDisabled", base.words.signal_ref(|w| w.len() >= MAX_WORDS))
        }))
        .child_signal(render_panel(base.clone(), false))
    })
}

fn word_rows(
    words: &[WordItem],
    selected: Option<usize>,
    mode: Mode,
    language: WordLanguage,
) -> Vec<WordRow> {
    let errors = word_errors(words.iter().map(|w| w.text.as_str()), language, mode);
    words
        .iter()
        .zip(errors)
        .enumerate()
        .map(|(i, (word, error))| WordRow {
            id: word.id.to_string(),
            text: word.text.clone(),
            suggested: word.origin == Origin::Suggested,
            // an empty new row isn't an error yet
            error: error
                .filter(|_| !word.text.trim().is_empty())
                .map(|e| e.message(language)),
            has_image: word.image.is_some(),
            has_audio: word.audio.is_some(),
            selected: selected == Some(i),
        })
        .collect()
}

fn render_note(base: Rc<Base>) -> impl futures_signals::signal::Signal<Item = Option<Dom>> {
    map_ref! {
        let state = base.suggest.signal_cloned(),
        let closed = base.note_closed.signal(),
        let available = base.suggestions_available.signal(),
        let full = base.words.signal_ref(|w| w.len() >= MAX_WORDS),
        let count = base.words.signal_ref(|w| w.len()) => {
            (state.clone(), *closed, *available, *full, *count)
        }
    }
    .map(move |(state, closed, available, full, count)| {
        if !available {
            return None;
        }
        match state {
            SuggestState::Loading(topic) => Some(html!("wp-note", {
                .prop("color", "purple")
                .prop("loading", true)
                .text(&format!("{STR_FINDING_WORDS} {topic}…"))
            })),
            SuggestState::Suggested {
                count: n,
                topic,
                age,
            } if !closed => Some(html!("wp-note", {
                .prop("color", "purple")
                .prop("closeable", true)
                .prop("newList", true)
                .prop("addMore", true)
                .prop("addMoreDisabled", full)
                .child(html!("strong", { .text(&format!("{n} {STR_WORDS_SUGGESTED}")) }))
                .text(&format!(" {STR_FOR} {topic}, {STR_AGES} {age}. {STR_EDIT_HINT}"))
            })),
            SuggestState::Error if !closed => Some(html!("wp-note", {
                .prop("color", "red")
                .prop("closeable", true)
                .text(STR_SUGGEST_FAILED)
            })),
            SuggestState::RateLimited if !closed => Some(html!("wp-note", {
                .prop("color", "red")
                .prop("closeable", true)
                .text(STR_RATE_LIMITED)
            })),
            _ if count > 0 && count < MIN_WORDS => Some(html!("wp-note", {
                .prop("color", "blue")
                .text(STR_TOO_FEW_WORDS)
            })),
            _ => None,
        }
    })
}

/// The selected word's (or clue's) sound or picture, under the list.
fn render_panel(
    base: Rc<Base>,
    clues: bool,
) -> impl futures_signals::signal::Signal<Item = Option<Dom>> {
    map_ref! {
        let selected = base.selected.signal(),
        let panel = base.panel.signal(),
        let count = base.words.signal_ref(|w| w.len()) => {
            selected.filter(|i| *i < *count).zip(*panel)
        }
    }
    .dedupe()
    .map(move |current| {
        let (index, panel) = current?;
        let is_clue_panel = matches!(panel, Panel::ClueSound | Panel::CluePicture);
        if is_clue_panel != clues {
            return None;
        }
        let word = base.words.lock_ref().get(index)?.text.clone();
        Some(match panel {
            Panel::WordSound | Panel::ClueSound => {
                let heading = if panel == Panel::WordSound {
                    format!("{word} {STR_SOUND_SUFFIX}")
                } else {
                    format!("{STR_CLUE_SOUND} {word}")
                };
                let audio_signal = base.words.signal_ref(move |words| {
                    words.get(index).and_then(|w| match panel {
                        Panel::WordSound => w.audio.clone(),
                        _ => w.clue.audio.clone(),
                    })
                });
                let input = AudioInput::new(
                    AudioInputOptions::new(Some(audio_signal)),
                    AudioInputCallbacks::new(
                        Some(clone!(base => move |audio: Audio| match panel {
                            Panel::WordSound => base.set_word_audio(index, Some(audio)),
                            _ => base.set_clue_audio(index, Some(audio)),
                        })),
                        Some(clone!(base => move || match panel {
                            Panel::WordSound => base.set_word_audio(index, None),
                            _ => base.set_clue_audio(index, None),
                        })),
                    ),
                );
                html!("wp-panel-section", {
                    .prop("heading", heading)
                    .child(AudioInput::render(input, None))
                })
            }
            Panel::WordPicture | Panel::CluePicture => {
                let heading = if panel == Panel::WordPicture {
                    format!("{word} {STR_PICTURE_SUFFIX}")
                } else {
                    format!("{STR_CLUE_PICTURE} {word}")
                };
                let search = ImageSearch::new(
                    ImageSearchOptions {
                        kind: ImageSearchKind::Sticker,
                        ..ImageSearchOptions::default()
                    },
                    ImageSearchCallbacks::new(Some(clone!(base => move |image: Option<Image>| {
                        match panel {
                            Panel::WordPicture => base.set_word_image(index, image),
                            _ => base.set_clue_image(index, image),
                        }
                    }))),
                );
                html!("wp-panel-section", {
                    .prop("heading", heading)
                    .child(search.render(None))
                })
            }
        })
    })
}

fn render_clues(base: Rc<Base>) -> Dom {
    html!("div", {
        .style("display", "contents")
        .child_signal(map_ref! {
            let available = base.suggestions_available.signal(),
            let loading = base.clue_loading.signal_ref(|l| !l.is_empty()),
            let error = base.clue_error.signal(),
            let suggested = base.words.signal_ref(|w| w.iter().any(|w| w.clue.origin == Origin::Suggested && !w.clue.text.is_empty())),
            let topic = base.topic.signal_cloned() => {
                (*available, *loading, *error, *suggested, topic.text.clone(), topic.age.range_label())
            }
        }.map(|(available, loading, error, suggested, topic, age)| {
            if !available {
                return None;
            }
            if let Some(error) = error {
                return Some(html!("wp-note", { .prop("color", "red").text(error) }));
            }
            if loading {
                return Some(html!("wp-note", {
                    .prop("color", "purple")
                    .prop("loading", true)
                    .text(STR_FINDING_CLUES)
                }));
            }
            (suggested && !topic.is_empty()).then(|| html!("wp-note", {
                .prop("color", "purple")
                .text(&format!("{STR_CLUES_SUGGESTED} "))
                .child(html!("strong", { .text(&format!("{topic}, {STR_AGES} {age}")) }))
                .text(&format!(". {STR_CLUES_HINT}"))
            }))
        }))
        .child(html!("wp-clue-rows", {
            .prop_signal("refresh", base.suggestions_available.signal())
            .prop_signal("rows", map_ref! {
                let words = base.words.signal_cloned(),
                let layout = base.crossword.signal_cloned(),
                let selected = base.selected.signal(),
                let loading = base.clue_loading.signal_cloned(),
                let language = base.topic.signal_ref(|t| t.language) => {
                    let rows: Vec<ClueRow> = layout.as_ref().map(|layout| {
                        clue_order(layout, words).into_iter().map(|(i, number, across)| {
                            let w = &words[i];
                            ClueRow {
                                id: w.id.to_string(),
                                number,
                                arrow: match (across, language.is_rtl()) {
                                    (false, _) => "↓",
                                    (true, false) => "→",
                                    (true, true) => "←",
                                },
                                direction: if across { "Across" } else { "Down" },
                                word: w.text.clone(),
                                edited: w.clue.origin == Origin::Teacher,
                                clue: w.clue.text.clone(),
                                has_image: w.clue.image.is_some(),
                                has_audio: w.clue.audio.is_some(),
                                selected: *selected == Some(i),
                                loading: loading.contains(&w.id),
                            }
                        }).collect()
                    }).unwrap_or_default();
                    js(&rows)
                }
            })
        }))
        .child_signal(map_ref! {
            let words = base.words.signal_cloned(),
            let layout = base.crossword.signal_cloned() => {
                layout.as_ref().map(|l| {
                    let names: Vec<String> = l.unplaced.iter()
                        .filter_map(|id| words.iter().find(|w| w.id == *id))
                        .map(|w| w.text.clone())
                        .collect();
                    (names, l.entries.len())
                })
            }
        }.map(|placed| {
            let (names, entries) = placed?;
            if entries >= MIN_CROSSWORD_ENTRIES && names.is_empty() {
                return None;
            }
            let few = entries < MIN_CROSSWORD_ENTRIES;
            let heading = if few {
                STR_TOO_FEW_PLACED.to_string()
            } else if names.len() == 1 {
                format!("1 {STR_WORD_DOESNT_FIT}")
            } else {
                format!("{} words {STR_DONT_FIT}", names.len())
            };
            let text = if names.is_empty() {
                String::new()
            } else if few {
                format!("{}.", names.join(", "))
            } else {
                format!("{}. {STR_TRY_REARRANGE}", names.join(", "))
            };
            Some(html!("wp-note", {
                .prop("color", if few { "red" } else { "yellow" })
                .prop("heading", heading)
                .text(&text)
            }))
        }))
        .child_signal(render_panel(base.clone(), true))
    })
}
