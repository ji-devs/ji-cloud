use super::state::*;
use gloo_timers::callback::{Interval, Timeout};
use shared::domain::module::body::word_puzzles::{CheckAnswers, Mode, Timer};
use std::rc::Rc;
use uuid::Uuid;
use word_puzzles_common::{
    colors::word_color,
    scoring::{score, stars},
};

impl Game {
    /// Start the clock once play has started (called on every phase change).
    pub fn start(self: &Rc<Self>) {
        if self.started.replace(true) {
            return;
        }
        let weak = Rc::downgrade(self);
        *self.interval.borrow_mut() = Some(Interval::new(1_000, move || {
            if let Some(game) = weak.upgrade() {
                game.tick();
            }
        }));
    }

    fn tick(self: &Rc<Self>) {
        if !self.is_playing() {
            return;
        }
        let elapsed = self.elapsed.get() + 1;
        self.elapsed.set(elapsed);
        if let Timer::CountDown { seconds } = self.base.settings.timer {
            if elapsed >= seconds as u32 {
                self.end_attempt();
            }
        }
    }

    /// Seconds shown on the chip: up from 0, or down to 0
    pub fn clock_seconds(&self, elapsed: u32) -> u32 {
        match self.base.settings.timer {
            Timer::CountDown { seconds } => (seconds as u32).saturating_sub(elapsed),
            _ => elapsed,
        }
    }

    /// The colour the next found word gets
    pub fn next_color(&self) -> &'static str {
        word_color(self.found.lock_ref().len())
    }

    /// A word was found (word search) or solved (crossword).
    pub fn word_found(self: &Rc<Self>, id: Uuid) {
        if self.found.lock_ref().contains(&id) {
            return;
        }
        let color = self.next_color();
        self.found.lock_mut().push(id);
        self.base.first_play.set(false);
        self.show_tip.set_neq(false);

        let base = self.base.clone();
        let (text, audio) = match base.word(id) {
            Some(word) => (word.text.clone(), word.audio.clone()),
            None => return,
        };
        let audio = audio.filter(|_| base.settings.play_word_sound);
        if let Some(audio) = &audio {
            base.play_audio(audio, Some(id));
        }
        let found = self.found.lock_ref().len();
        let strings = base.strings;
        self.status.set(format!(
            "{}: {text}. {}",
            strings.found,
            strings.n_of_m(found, base.total)
        ));
        self.toast.set(Some(Toast {
            word: text,
            color,
            playing_sound: audio.is_some(),
        }));
        let weak = Rc::downgrade(self);
        *self.toast_timer.borrow_mut() = Some(Timeout::new(TOAST_MS, move || {
            if let Some(game) = weak.upgrade() {
                game.toast.set(None);
            }
        }));

        if found >= base.total && !self.ending.get() {
            self.end_attempt();
        }
    }

    pub fn use_hint(&self) {
        self.hints.set(self.hints.get() + 1);
    }

    /// A hint was used on this word (for the per-word results)
    pub fn mark_hinted(&self, word_id: Uuid) {
        let mut hinted = self.hinted.borrow_mut();
        if !hinted.contains(&word_id) {
            hinted.push(word_id);
        }
    }

    /// Finish pressed, the countdown ran out, or every word is found.
    pub fn end_attempt(self: &Rc<Self>) {
        if !self.is_playing() || self.ending.replace(true) {
            return;
        }
        // At the end: a countdown end or Finish runs Check once first
        if self.base.mode == Mode::Crossword
            && self.base.settings.check_answers == CheckAnswers::AtTheEnd
        {
            self.check_answers();
        }
        self.interval.borrow_mut().take();
        if let Some(state) = self.word_search() {
            state.selection.set(None);
        }

        let base = self.base.clone();
        let found = self.found.lock_ref().len();
        let hints = self.hints.get();
        let attempt_score = score(found, base.total, hints as usize);
        let clamp = |n: usize| n.min(u8::MAX as usize) as u8;
        let found_ids = self.found.get_cloned();
        let hinted_ids = self.hinted.borrow().clone();
        let (saved_best, best) = base.record_attempt(
            attempt_score,
            clamp(found),
            clamp(hints as usize),
            &found_ids,
            &hinted_ids,
        );

        if base.settings.show_score {
            self.status.set(format!("{attempt_score}%"));
            self.phase.set(Phase::Score(Rc::new(ScoreInfo {
                score: attempt_score,
                stars: stars(attempt_score),
                found,
                hints,
                seconds: self.elapsed.get(),
                saved_best,
                best,
            })));
        } else {
            self.phase.set(Phase::WellDone);
            let base = base.clone();
            Timeout::new(WELL_DONE_MS, move || base.finish()).forget();
        }
    }

    pub fn play_again(&self) {
        self.base.new_game();
    }

    pub fn done(&self) {
        self.base.finish();
    }
}
