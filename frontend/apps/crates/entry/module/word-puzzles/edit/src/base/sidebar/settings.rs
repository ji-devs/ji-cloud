//! Step 3 (Settings) sidebar: the instructions at the top, then the play settings.

use crate::{base::state::Base, strings::*};
use components::instructions::editor::{
    callbacks::Callbacks as InstructionsEditorCallbacks,
    dom::render as render_instructions,
    state::{InstructionsType, State as InstructionsEditorState},
};
use dominator::{clone, html, Dom};
use shared::domain::module::body::word_puzzles::{
    CheckAnswers, CrosswordInput, Timer, WordListShows, DEFAULT_COUNTDOWN_SECONDS,
};
use std::rc::Rc;
use utils::events;
use word_puzzles_common::events::WordAction;

pub fn render(base: Rc<Base>) -> Dom {
    let callbacks =
        InstructionsEditorCallbacks::new(clone!(base => move |instructions, also_history| {
            if also_history {
                base.history.push_modify(|raw| {
                    if let Some(content) = raw.content.as_mut() {
                        content.base.instructions = instructions;
                    }
                });
            } else {
                base.history.save_current_modify(|raw| {
                    if let Some(content) = raw.content.as_mut() {
                        content.base.instructions = instructions;
                    }
                });
            }
        }));
    let instructions = Rc::new(InstructionsEditorState::new(
        base.instructions.clone(),
        callbacks,
        InstructionsType::Instructions,
    ));

    let assess_review = base.assess_review;
    html!("wp-sidebar-layout", {
        .child(html!("wp-settings", {
            // Assess & Review: the questions-per-play stepper and the Clues option
            .apply_if(assess_review, |dom| {
                let (min, max, step) = base.per_play_range();
                dom.prop("assessReview", true)
                    .prop("perPlayMin", min)
                    .prop("perPlayMax", max)
                    .prop("perPlayStep", step)
                    .prop("perPlayLabel", STR_AR_PER_PLAY)
                    .prop("perPlayHelp", STR_AR_PER_PLAY_HELP)
                    .prop_signal("perPlay", base.per_play.signal())
            })
            .prop_signal("across", base.play_settings.signal_ref(|s| s.directions.across))
            .prop_signal("down", base.play_settings.signal_ref(|s| s.directions.down))
            .prop_signal("diagonal", base.play_settings.signal_ref(|s| s.directions.diagonal))
            .prop_signal("backwards", base.play_settings.signal_ref(|s| s.directions.backwards))
            .prop_signal("shows", base.play_settings.signal_ref(|s| match s.word_list_shows {
                WordListShows::Words => "words",
                WordListShows::Pictures => "pictures",
                WordListShows::SoundOnly => "sound",
                WordListShows::Clues => "clues",
            }))
            .prop_signal("timer", base.play_settings.signal_ref(|s| match s.timer {
                Timer::Off => "off",
                Timer::CountUp => "up",
                Timer::CountDown { .. } => "down",
            }))
            .prop_signal("minutes", base.play_settings.signal_ref(|s| match s.timer {
                Timer::CountDown { seconds } => (seconds / 60) as f64,
                _ => (DEFAULT_COUNTDOWN_SECONDS / 60) as f64,
            }))
            .prop_signal("hints", base.play_settings.signal_ref(|s| s.hints))
            .prop_signal("sound", base.play_settings.signal_ref(|s| s.play_word_sound))
            .prop_signal("score", base.play_settings.signal_ref(|s| s.show_score))
            .prop_signal("input", base.play_settings.signal_ref(|s| match s.crossword_input {
                CrosswordInput::Keyboard => "keyboard",
                CrosswordInput::LetterTiles => "tiles",
            }))
            .prop_signal("check", base.play_settings.signal_ref(|s| match s.check_answers {
                CheckAnswers::AtTheEnd => "end",
                CheckAnswers::AsTheyType => "type",
            }))
            .event(clone!(base => move |evt: WordAction| {
                let action = evt.data();
                let value = action.value.clone().unwrap_or_default();
                let flag = action.flag.unwrap_or(false);
                match action.kind.as_str() {
                    "direction" => base.set_directions(|d| match value.as_str() {
                        "across" => d.across = flag,
                        "down" => d.down = flag,
                        "diagonal" => d.diagonal = flag,
                        "backwards" => d.backwards = flag,
                        _ => {}
                    }),
                    "shows" => base.update_settings(|s| s.word_list_shows = match value.as_str() {
                        "pictures" => WordListShows::Pictures,
                        "sound" => WordListShows::SoundOnly,
                        "clues" => WordListShows::Clues,
                        _ => WordListShows::Words,
                    }),
                    "timer" => base.update_settings(|s| s.timer = match value.as_str() {
                        "up" => Timer::CountUp,
                        "down" => Timer::CountDown { seconds: DEFAULT_COUNTDOWN_SECONDS },
                        _ => Timer::Off,
                    }),
                    "minutes" => {
                        if let Some(m) = action.number {
                            let seconds = (m.round() as u16).clamp(1, 10) * 60;
                            base.update_settings(|s| s.timer = Timer::CountDown { seconds });
                        }
                    }
                    "toggle" => base.update_settings(|s| match value.as_str() {
                        "hints" => s.hints = flag,
                        "sound" => s.play_word_sound = flag,
                        "score" => s.show_score = flag,
                        _ => {}
                    }),
                    "input" => base.update_settings(|s| s.crossword_input = if value == "tiles" {
                        CrosswordInput::LetterTiles
                    } else {
                        CrosswordInput::Keyboard
                    }),
                    "per-play" => {
                        if let Some(n) = action.number {
                            base.set_per_play(n.round().max(0.0) as u32);
                        }
                    }
                    "check" => base.update_settings(|s| s.check_answers = if value == "type" {
                        CheckAnswers::AsTheyType
                    } else {
                        CheckAnswers::AtTheEnd
                    }),
                    _ => {}
                }
            }))
            .child(html!("div", {
                .prop("slot", "instructions")
                .child(render_instructions(instructions))
            }))
        }))
        .child(html!("button-rect", {
            .prop("slot", "bottom")
            .prop("kind", "outline")
            .prop("color", "blue")
            .text(STR_TRY_IT)
            .event(clone!(base => move |_: events::Click| base.go_to_preview()))
        }))
    })
}
