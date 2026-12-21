use crate::base::state::Phase;

use super::state::*;

use std::sync::atomic::Ordering;

use components::{
    audio::mixer::{AudioPath, AUDIO_MIXER},
    module::_common::play::{
        prelude::{BaseExt, ModuleEnding, ModulePlayPhase},
        scoring::MAX_POINTS_PER_ITEM,
    },
};

use components::module::_groups::cards::play::assess_review::question_id;
use dominator::clone;
use futures_signals::signal::Mutable;
use gloo_timers::future::TimeoutFuture;
use rand::prelude::*;
use shared::domain::jig::codes::{JigPlaySessionCardQuizRound, JigPlaySessionModule};
use shared::domain::module::body::_groups::cards::CardPair;
use std::convert::TryInto;
use std::rc::Rc;
use utils::{prelude::*, toasts};

fn pair_ids(pair: &CardPair, index: usize) -> CardPairId {
    CardPairId(
        CardId {
            card: pair.0.clone(),
            pair_id: index,
        },
        CardId {
            card: pair.1.clone(),
            pair_id: index,
        },
    )
}
use wasm_bindgen_futures::spawn_local;

impl Game {
    pub fn next(state: Rc<Self>) {
        *state.audio_handle.borrow_mut() = None;

        let rounds_played = state.rounds_played.load(Ordering::SeqCst);

        let has_ended = {
            if rounds_played >= state.base.settings.n_rounds.try_into().unwrap_ji() {
                true
            } else if state.remaining.borrow().len() == 0 {
                log::info!("deck finished, re-shuffling!");
                Self::reset_deck(state.clone());
                false
            } else {
                false
            }
        };

        if !has_ended {
            let current = Current::new(state.clone());
            let current_pair_id = current.target.pair_id;
            state.current.set(Some(current));
            state
                .rounds_played
                .store(rounds_played + 1, Ordering::SeqCst);
            state
                .base
                .play_report
                .lock_mut()
                .rounds
                .push(JigPlaySessionCardQuizRound {
                    card_index: current_pair_id,
                    failed_tries: 0,
                    question_id: question_id(&state.base.question_ids, current_pair_id),
                });
            log::info!(
                "playing round {} of {}",
                rounds_played + 1,
                state.base.settings.n_rounds
            );
        } else {
            let feedback = &state.base.feedback;

            let info = state.base.play_report.lock_ref().clone();
            let info = JigPlaySessionModule::CardQuiz(info);
            let msg = IframeAction::new(ModuleToJigPlayerMessage::AddCodeSessionInfo(info));
            if msg.try_post_message_to_player().is_err() {
                toasts::error("Error saving progress");
                log::info!("Error saving progress");
            }

            if feedback.has_content() {
                state.base.feedback_signal.set(Some(feedback.clone()));
            } else {
                state.base.phase.set(Phase::Ending);
                state
                    .base
                    .set_play_phase(ModulePlayPhase::Ending(Some(ModuleEnding::Next)));
            }
        }
    }

    pub fn reset_deck(state: Rc<Self>) {
        // Assess & Review JIGs: only the dealt pairs are targets, each once, in deal order
        if let Some(dealt) = &state.base.dealt {
            let remaining: Vec<CardPairId> = dealt
                .iter()
                .rev()
                .map(|index| pair_ids(&state.base.raw_pairs[*index], *index))
                .collect();
            *state.used.borrow_mut() = Vec::with_capacity(remaining.len());
            *state.remaining.borrow_mut() = remaining;
            state.current.set(None);
            return;
        }
        let mut remaining: Vec<CardPairId> = state
            .base
            .raw_pairs
            .iter()
            .enumerate()
            .map(|(index, pair)| {
                CardPairId(
                    CardId {
                        card: pair.0.clone(),
                        pair_id: index,
                    },
                    CardId {
                        card: pair.1.clone(),
                        pair_id: index,
                    },
                )
            })
            .collect();

        remaining.shuffle(&mut *state.rng.borrow_mut());

        *state.used.borrow_mut() = Vec::with_capacity(remaining.len());
        *state.remaining.borrow_mut() = remaining;
        state.current.set(None);
    }

    pub fn evaluate(state: Rc<Self>, pair_id: usize, phase: Mutable<CurrentPhase>) {
        if phase.get() != CurrentPhase::Waiting {
            return;
        }

        let Some(current) = state.current.get_cloned() else {
            return;
        };

        if pair_id == current.target.pair_id {
            phase.set(CurrentPhase::Correct(pair_id));

            let points = calculate_point_count(
                state
                    .base
                    .play_report
                    .lock_mut()
                    .rounds
                    .last()
                    .unwrap_ji()
                    .failed_tries as u32,
            );
            let _ = IframeAction::new(ModuleToJigPlayerMessage::AddPoints(points))
                .try_post_message_to_player();

            let transition_state = state.clone();
            state.transition.load(async move {
                let state = transition_state;
                let audio_sequence = async {
                    if let Some(card_id) = current
                        .others
                        .iter()
                        .find(|card_id| card_id.pair_id == pair_id)
                    {
                        if let Some(audio) = &card_id.card.audio {
                            let ended = AUDIO_MIXER.with(|mixer| {
                                let (handle, ended) = mixer.play_until_ended(audio.into());
                                *state.audio_handle.borrow_mut() = Some(handle);
                                ended
                            });

                            if ended.await.is_err() {
                                return;
                            }
                        }

                        let ended = AUDIO_MIXER.with(|mixer| {
                            let (handle, ended) =
                                mixer.play_until_ended(mixer.get_random_positive().into());
                            *state.audio_handle.borrow_mut() = Some(handle);
                            ended
                        });

                        let _ = ended.await;
                    }
                };

                futures::future::join(
                    TimeoutFuture::new(crate::config::SUCCESS_TIME),
                    audio_sequence,
                )
                .await;

                if state
                    .current
                    .get_cloned()
                    .is_some_and(|active| Rc::ptr_eq(&active, &current))
                {
                    Self::next(state);
                }
            });
        } else {
            spawn_local(clone!(state, pair_id, phase => async move {
                AUDIO_MIXER.with(|mixer| {
                    let audio_path: AudioPath<'_> = mixer.get_random_negative().into();

                    // Play the negative effect and then the card audio
                    *state.audio_handle.borrow_mut() = Some(mixer.play_on_ended(audio_path, false, clone!(state => move || {
                        let current = state.current.get_cloned();
                        if let Some(current) = current {
                            let card_id = current.others.iter().find(|card_id| card_id.pair_id == pair_id);
                            if let Some(card_id) = card_id {
                                if let Some(audio) = &card_id.card.audio {
                                    AUDIO_MIXER.with(|mixer| {
                                        *state.audio_handle.borrow_mut() = Some(mixer.play(audio.into(), false));
                                    });
                                }
                            }
                        }
                    })));
                });
                phase.set(CurrentPhase::Wrong(pair_id));
                state.base.play_report.lock_mut().rounds.last_mut().unwrap_ji().failed_tries += 1;
                // We should be able to safely assume that current is Some(_), but
                // double-check here anyway because assumptions are bad.
                if let Some(current) = &*state.current.lock_ref() {
                    current.incorrect_choices.borrow_mut().push(pair_id);
                }
                phase.set(CurrentPhase::Waiting);
            }));
        }
    }
}

fn calculate_point_count(tried_count: u32) -> u32 {
    // start with 2 point, reduce one point for every try. min points: 0.
    let base = MAX_POINTS_PER_ITEM;
    base.saturating_sub(tried_count)
}
