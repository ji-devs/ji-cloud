//! Crossword play: selecting squares and words, typing, checking and hints.

use super::state::*;
use shared::domain::module::body::word_puzzles::{grid_letters, CheckAnswers};
use std::rc::Rc;
use word_puzzles_common::{
    alphabet::{letter_tiles, normalize_key},
    crossword::Board,
};

impl Game {
    fn board(&self) -> Option<Rc<Board>> {
        self.base.board.clone()
    }

    /// Select an entry (a clue tap): its first open square becomes active.
    pub fn select_entry(&self, entry: usize) {
        let (Some(state), Some(board)) = (self.crossword(), self.board()) else {
            return;
        };
        let Some(e) = board.entries.get(entry) else {
            return;
        };
        let typed = state.typed.get_cloned();
        let cell = board
            .first_open_cell(entry, &typed)
            .or_else(|| e.cells.first().copied())
            .unwrap_or(0);
        state.entry.set_neq(entry);
        state.cell.set_neq(cell);
        self.refresh_tiles();
    }

    /// Tap a square: select it and its word; tapping it again switches Across / Down.
    pub fn tap_square(&self, index: usize) {
        let (Some(state), Some(board)) = (self.crossword(), self.board()) else {
            return;
        };
        if board.solution.get(index).map_or(true, |s| s.is_none()) {
            return;
        }
        let current = state.entry.get();
        let across = board.entries.get(current).map_or(true, |e| e.across);
        let entry = if state.cell.get() == index {
            // same square: the other direction where two words cross
            board.entry_at(index, !across)
        } else if board
            .entries
            .get(current)
            .map_or(false, |e| e.cells.contains(&index))
        {
            Some(current)
        } else {
            board.entry_at(index, across)
        };
        state.cell.set_neq(index);
        if let Some(entry) = entry {
            state.entry.set_neq(entry);
        }
        self.refresh_tiles();
    }

    /// The selected word's letters, shuffled, plus two decoys.
    pub fn refresh_tiles(&self) {
        let (Some(state), Some(board)) = (self.crossword(), self.board()) else {
            return;
        };
        let entry = state.entry.get();
        let Some(e) = board.entries.get(entry) else {
            return;
        };
        let letters = self
            .base
            .word(e.word_id)
            .map(|w| grid_letters(&w.text, self.base.language))
            .unwrap_or_default();
        let seed =
            (entry as u32 + 1).wrapping_mul(0x9E37_79B9) ^ self.found.lock_ref().len() as u32;
        state
            .tiles
            .set(letter_tiles(&letters, self.base.language, seed));
    }

    fn is_locked(&self, cell: usize) -> bool {
        self.crossword().map_or(false, |s| {
            s.locked.lock_ref().get(cell).copied().unwrap_or(false)
        })
    }

    /// The next (or previous) square of the selected word that isn't locked.
    fn step_in_entry(&self, from: usize, forward: bool) -> Option<usize> {
        let (state, board) = (self.crossword()?, self.board()?);
        let cells = &board.entries.get(state.entry.get())?.cells;
        let pos = cells.iter().position(|c| *c == from)?;
        let mut candidates: Box<dyn Iterator<Item = &usize>> = if forward {
            Box::new(cells[pos + 1..].iter())
        } else {
            Box::new(cells[..pos].iter().rev())
        };
        candidates.find(|c| !self.is_locked(**c)).copied()
    }

    /// A key from the on-screen keyboard, a letter tile or the physical keyboard.
    pub fn key(self: &Rc<Self>, key: &str) {
        let (Some(state), Some(board)) = (self.crossword(), self.board()) else {
            return;
        };
        if !self.is_playing() {
            return;
        }
        let cell = state.cell.get();
        match key {
            "Backspace" => {
                let has_letter = state
                    .typed
                    .lock_ref()
                    .get(cell)
                    .map_or(false, |t| t.is_some());
                let target = if has_letter && !self.is_locked(cell) {
                    Some(cell)
                } else {
                    self.step_in_entry(cell, false)
                };
                if let Some(target) = target {
                    state.typed.lock_mut()[target] = None;
                    state.wrong.lock_mut().retain(|c| *c != target);
                    state.cell.set_neq(target);
                }
            }
            "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown" => {
                let (dr, dc): (i32, i32) = match key {
                    "ArrowLeft" => (0, -1),
                    "ArrowRight" => (0, 1),
                    "ArrowUp" => (-1, 0),
                    _ => (1, 0),
                };
                let (rows, cols) = (board.rows as i32, board.cols as i32);
                let (mut r, mut c) = ((cell / board.cols) as i32, (cell % board.cols) as i32);
                loop {
                    r += dr;
                    c += dc;
                    if r < 0 || c < 0 || r >= rows || c >= cols {
                        break;
                    }
                    let index = (r * cols + c) as usize;
                    if board.solution[index].is_some() {
                        let across = dr == 0;
                        state.cell.set_neq(index);
                        if let Some(entry) = board.entry_at(index, across) {
                            state.entry.set_neq(entry);
                        }
                        self.refresh_tiles();
                        break;
                    }
                }
            }
            _ => {
                let Some(letter) = normalize_key(key, self.base.language) else {
                    return;
                };
                if !self.is_locked(cell) {
                    state.typed.lock_mut()[cell] = Some(letter);
                    state.wrong.lock_mut().retain(|c| *c != cell);
                }
                if let Some(next) = self.step_in_entry(cell, true) {
                    state.cell.set_neq(next);
                }
                if self.base.settings.check_answers == CheckAnswers::AsTheyType {
                    self.solve_right_entries_at(cell);
                }
            }
        }
    }

    /// Lock and count every unsolved entry through `cell` that is now right.
    fn solve_right_entries_at(self: &Rc<Self>, cell: usize) {
        let (Some(state), Some(board)) = (self.crossword(), self.board()) else {
            return;
        };
        let (across, down) = board.entries_at(cell);
        for entry in [across, down].into_iter().flatten() {
            self.solve_if_right(&board, state, entry);
        }
    }

    fn solve_if_right(self: &Rc<Self>, board: &Board, state: &CrosswordState, entry: usize) {
        let e = &board.entries[entry];
        if self.found.lock_ref().contains(&e.word_id) {
            return;
        }
        if board.entry_is_right(entry, &state.typed.lock_ref()) {
            {
                let mut locked = state.locked.lock_mut();
                let mut typed = state.typed.lock_mut();
                for c in &e.cells {
                    locked[*c] = true;
                    // show the word as written (Hebrew final forms)
                    typed[*c] = board.solution[*c].clone();
                }
            }
            self.word_found(e.word_id);
        }
    }

    /// Check: wrong letters turn orange; right words lock and count as solved.
    pub fn check_answers(self: &Rc<Self>) {
        let (Some(state), Some(board)) = (self.crossword(), self.board()) else {
            return;
        };
        state.checked.set(true);
        let typed = state.typed.get_cloned();
        let locked = state.locked.get_cloned();
        state.wrong.set(
            board
                .wrong_cells(&typed)
                .into_iter()
                .filter(|c| !locked[*c])
                .collect(),
        );
        for entry in 0..board.entries.len() {
            self.solve_if_right(&board, state, entry);
        }
    }

    /// The Check button is enabled once every square has a letter
    pub fn can_check(&self) -> bool {
        match (self.crossword(), self.board()) {
            (Some(state), Some(board)) => board.is_full(&state.typed.lock_ref()),
            _ => false,
        }
    }

    /// Whether Hint can help with the selected word
    pub fn crossword_hint_available(&self) -> bool {
        let (Some(state), Some(board)) = (self.crossword(), self.board()) else {
            return false;
        };
        if self.found.lock_ref().len() >= self.base.total {
            return false;
        }
        !board.entry_is_right(state.entry.get(), &state.typed.lock_ref())
    }

    /// Fill the first empty or wrong square of the selected word and lock it.
    pub fn crossword_hint(self: &Rc<Self>) {
        let (Some(state), Some(board)) = (self.crossword(), self.board()) else {
            return;
        };
        if !self.is_playing() || !self.crossword_hint_available() {
            return;
        }
        let entry = state.entry.get();
        let typed = state.typed.get_cloned();
        let Some(cell) = board.first_open_cell(entry, &typed) else {
            return;
        };
        self.use_hint();
        if let Some(word) = board.entries.get(entry) {
            self.mark_hinted(word.word_id);
        }
        state.typed.lock_mut()[cell] = board.solution[cell].clone();
        state.locked.lock_mut()[cell] = true;
        state.wrong.lock_mut().retain(|c| *c != cell);
        if let Some(next) = self.step_in_entry(cell, true) {
            state.cell.set_neq(next);
        }
        // a word completed by a hint counts as solved
        self.solve_if_right(&board, state, entry);
        if self.base.settings.check_answers == CheckAnswers::AsTheyType {
            self.solve_right_entries_at(cell);
        }
    }
}
