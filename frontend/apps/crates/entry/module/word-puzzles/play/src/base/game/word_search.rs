//! Word search play: drag (or keyboard) selection and the hint.

use super::state::*;
use gloo_timers::callback::Timeout;
use std::rc::Rc;
use word_puzzles_common::{
    rng::Rng,
    selection::{match_word, snap, snap_directions, Selection},
};

impl Game {
    pub fn cell_down(&self, row: i32, col: i32) {
        if let Some(state) = self.word_search().filter(|_| self.is_playing()) {
            state.selection.set(Some(Selection::start(row, col)));
        }
    }

    pub fn cell_move(&self, row: i32, col: i32) {
        let (Some(state), Some(layout)) = (self.word_search(), self.base.word_search.as_ref())
        else {
            return;
        };
        let Some(current) = state.selection.get() else {
            return;
        };
        let dirs = snap_directions(&self.base.settings.directions);
        let next = snap(
            (current.row, current.col),
            (row, col),
            &dirs,
            layout.size as i32,
        );
        state.selection.set_neq(Some(next));
    }

    pub fn cell_up(self: &Rc<Self>, row: i32, col: i32) {
        self.cell_move(row, col);
        let (Some(state), Some(layout)) = (self.word_search(), self.base.word_search.as_ref())
        else {
            return;
        };
        let Some(selection) = state.selection.replace(None) else {
            return;
        };
        if !self.is_playing() {
            return;
        }
        let found = self.found.get_cloned();
        if let Some(id) = match_word(
            &selection,
            layout,
            &self.base.words,
            &found,
            self.base.language,
        ) {
            // highlight the cells the student selected, not the stored placement
            state.found_cells.lock_mut().push(selection.cells());
            self.word_found(id);
        }
    }

    /// Flash the first letter of a random unfound word for 1.5 s.
    pub fn word_search_hint(self: &Rc<Self>) {
        let (Some(state), Some(layout)) = (self.word_search(), self.base.word_search.as_ref())
        else {
            return;
        };
        if !self.is_playing() {
            return;
        }
        let found = self.found.get_cloned();
        let unfound: Vec<_> = layout
            .placements
            .iter()
            .filter(|p| !found.contains(&p.word_id))
            .collect();
        let seed = (js_sys::Math::random() * u32::MAX as f64) as u32;
        let Some(placement) = Rng::new(seed).pick(&unfound) else {
            return;
        };
        self.use_hint();
        self.mark_hinted(placement.word_id);
        state
            .flash
            .set(Some((placement.row as i32, placement.col as i32)));
        let weak = Rc::downgrade(self);
        *self.flash_timer.borrow_mut() = Some(Timeout::new(HINT_FLASH_MS, move || {
            if let Some(game) = weak.upgrade() {
                if let Some(state) = game.word_search() {
                    state.flash.set(None);
                }
            }
        }));
    }
}
