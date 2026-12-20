use super::state::*;
use crate::strings::*;
use dominator::clone;
use gloo_timers::{callback::Timeout, future::TimeoutFuture};
use std::rc::Rc;
use tracing_common::{
    board::{board_ink, ItemNoun},
    config::{stars, OOPS_HIDE_MS, REJECT_FADE_MS, WELL_DONE_MS},
    geometry::Point,
    scoring::{DownOutcome, TryScore, UpOutcome},
};
use wasm_bindgen_futures::spawn_local;

impl Game {
    fn is_tracing(&self) -> bool {
        !self.locked && matches!(self.phase.lock_ref().clone(), Phase::Tracing)
    }

    /// Push the try state's ink, counter and current stroke to the signals.
    fn refresh(&self) {
        let state = self.try_state.borrow();
        self.ink.set(board_ink(state.ink()));
        self.done
            .set_neq(state.progress().iter().map(|p| p.complete).collect());
        self.current_stroke.set_neq(state.current_stroke());
    }

    pub fn pointer_down(self: &Rc<Self>, p: Point) {
        if !self.is_tracing() {
            return;
        }
        // A new touch cancels a pending "Start at number N"
        self.cancel_reject_timer();
        // The label hides at the first touch
        self.start_label.set_neq(None);
        if self.rejected_hint.replace(false) {
            self.show_ring.set_neq(self.base.settings.show_start);
        }
        let color = self.base.color.get();
        let outcome = self.try_state.borrow_mut().pointer_down(p, color);
        if let DownOutcome::DotRejected { start_at } = outcome {
            self.show_where_to_start(start_at);
        }
        self.refresh();
    }

    pub fn pointer_move(self: &Rc<Self>, p: Point) {
        if !self.is_tracing() {
            return;
        }
        let off = self.try_state.borrow_mut().pointer_move(p);
        self.update_oops(off);
        self.refresh();
    }

    pub fn pointer_up(self: &Rc<Self>) {
        if !self.is_tracing() {
            return;
        }
        let outcome = self.try_state.borrow_mut().pointer_up();
        self.update_oops(false);
        match outcome {
            UpOutcome::Rejected { start_at, ink } => {
                self.fading.set(board_ink(ink.iter()));
                let state = self.clone();
                *self.reject_timer.borrow_mut() = Some(Timeout::new(REJECT_FADE_MS, move || {
                    state.reject_timer.borrow_mut().take();
                    state.fading.set(Vec::new());
                    state.show_where_to_start(start_at);
                }));
            }
            UpOutcome::Accepted {
                finished: Some(score),
                ..
            } => {
                self.refresh();
                self.finish_try(score);
                return;
            }
            _ => {}
        }
        self.refresh();
    }

    fn cancel_reject_timer(&self) {
        if self.reject_timer.borrow_mut().take().is_some() {
            self.fading.set(Vec::new());
        }
    }

    pub fn set_color(&self, color: u8) {
        self.try_state.borrow_mut().set_color(color);
    }

    /// Move the ring and parked cursor to the right start, with "Start at number N".
    fn show_where_to_start(&self, stroke: usize) {
        self.rejected_hint.set(true);
        self.show_ring.set_neq(true);
        self.start_label
            .set(Some(format!("{STR_START_AT_NUMBER} {}", stroke + 1)));
    }

    /// The bubble shows while off track and hides 1 s after the point is back inside.
    fn update_oops(self: &Rc<Self>, off: bool) {
        if off {
            self.oops_timer.borrow_mut().take();
            self.oops.set_neq(true);
        } else if self.oops.get() && self.oops_timer.borrow().is_none() {
            let state = self.clone();
            *self.oops_timer.borrow_mut() = Some(Timeout::new(OOPS_HIDE_MS, move || {
                state.oops.set_neq(false);
                state.oops_timer.borrow_mut().take();
            }));
        }
    }

    /// Start over clears the drawing. It does not count as a try.
    pub fn start_over(&self) {
        if !self.is_tracing() {
            return;
        }
        self.cancel_reject_timer();
        self.try_state.borrow_mut().reset();
        self.fading.set(Vec::new());
        self.oops.set_neq(false);
        self.rejected_hint.set(false);
        let show_start = self.base.settings.show_start;
        self.show_ring.set_neq(show_start);
        self.start_label
            .set(show_start.then(|| STR_START_HERE.to_string()));
        self.refresh();
    }

    fn finish_try(self: &Rc<Self>, score: TryScore) {
        let base = &self.base;
        let previous = base.record_try(self.index, score.score);
        let (best, tries) = base.item_report(self.index);
        let passed = score.score >= base.settings.passing_score;
        let unlocked_now = base.settings.unlock_cursors && passed && !base.cursors_unlocked.get();
        if unlocked_now {
            base.cursors_unlocked.set(true);
        }
        self.oops.set_neq(false);
        self.start_label.set_neq(None);

        if base.settings.show_score {
            let info = ScoreInfo {
                score,
                stars: stars(score.score),
                passed,
                saved_best: previous.is_none_or(|b| score.score > b),
                best: best.unwrap_or(score.score),
                unlocked_now,
                tries_left: base.settings.attempts.allows_another(tries),
                is_last: base.is_last_item(self.index),
                ink: self.ink.get_cloned(),
            };
            self.phase.set(Phase::ScoreCard(Rc::new(info)));
        } else {
            self.phase.set(Phase::WellDone);
            let state = self.clone();
            spawn_local(async move {
                TimeoutFuture::new(WELL_DONE_MS).await;
                state.next();
            });
        }
    }

    pub fn try_again(&self) {
        self.base.go_to_item(self.index);
    }

    /// Next item, or finish the module after the last one.
    pub fn next(&self) {
        if self.base.is_last_item(self.index) {
            self.base.finish();
        } else {
            self.base.go_to_item(self.index + 1);
        }
    }

    pub fn banner_text(&self) -> String {
        match self.base.noun {
            ItemNoun::Letter => format!("{STR_TRACE_THE_LETTER} {}", self.item.label),
            ItemNoun::Number => format!("{STR_TRACE_THE_NUMBER} {}", self.item.label),
            ItemNoun::Shape => STR_TRACE_THE_SHAPE.to_string(),
        }
    }

    pub fn next_label(&self) -> &'static str {
        match self.base.noun {
            ItemNoun::Letter => STR_NEXT_LETTER,
            ItemNoun::Number => STR_NEXT_NUMBER,
            ItemNoun::Shape => STR_NEXT_SHAPE,
        }
    }

    pub fn whole_label(&self) -> &'static str {
        match self.base.noun {
            ItemNoun::Letter => STR_WHOLE_LETTER,
            ItemNoun::Number => STR_WHOLE_NUMBER,
            ItemNoun::Shape => STR_WHOLE_SHAPE,
        }
    }

    pub fn play_audio_once(self: &Rc<Self>) {
        use components::audio::mixer::AUDIO_MIXER;
        use shared::domain::module::body::{ModuleAssist, ModuleAssistType};
        use utils::iframe::{IframeAction, IframeMessageExt, ModuleToJigPlayerMessage};
        if self.audio_played.replace(true) {
            return;
        }
        if let Some(audio) = &self.item.audio {
            if utils::iframe::is_in_iframe() {
                let assist = ModuleAssist::new(None, Some(audio.clone()));
                let msg = IframeAction::new(ModuleToJigPlayerMessage::ModuleAssist(Some((
                    assist,
                    ModuleAssistType::InActivity,
                ))));
                let _ = msg.try_post_message_to_player();
            } else {
                AUDIO_MIXER.with(clone!(audio => move |mixer| {
                    mixer.play_oneshot(audio.into());
                }));
            }
        }
    }
}
