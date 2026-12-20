//! The crossword generator and the crossword board used in play.
//!
//! Generator:
//! - Greedy placement: the longest word first, then each word at the crossing with the best
//!   score (most intersections, then smallest bounding box).
//! - A word never touches another side by side except where they genuinely cross.
//! - 50 random word orders are tried from the seed; the layout with the most placed words,
//!   then the smallest area, is kept.
//! - Entries are numbered in reading order: top to bottom, then along the row in logical order
//!   (left to right in English, right to left on screen in Hebrew).

use crate::{rng::Rng, word_search::GridWord};
use shared::domain::module::body::word_puzzles::{
    same_letter, CrosswordEntry, CrosswordLayout, WordItem, WordLanguage,
};
use std::collections::HashMap;
use uuid::Uuid;

/// Word orders tried per generation
pub const ORDERS_TRIED: u32 = 50;

#[derive(Clone, Copy, Debug)]
struct Placed {
    word: usize,
    row: i32,
    col: i32,
    across: bool,
}

#[derive(Clone, Default)]
struct Grid {
    /// letter at a cell, and whether an across / down word uses it
    cells: HashMap<(i32, i32), (String, bool, bool)>,
    placed: Vec<Placed>,
    min_r: i32,
    max_r: i32,
    min_c: i32,
    max_c: i32,
}

impl Grid {
    fn occupied(&self, r: i32, c: i32) -> bool {
        self.cells.contains_key(&(r, c))
    }

    fn area_with(&self, r0: i32, c0: i32, r1: i32, c1: i32) -> i64 {
        let (min_r, max_r) = (self.min_r.min(r0), self.max_r.max(r1));
        let (min_c, max_c) = (self.min_c.min(c0), self.max_c.max(c1));
        (max_r - min_r + 1) as i64 * (max_c - min_c + 1) as i64
    }

    fn area(&self) -> i64 {
        if self.placed.is_empty() {
            0
        } else {
            (self.max_r - self.min_r + 1) as i64 * (self.max_c - self.min_c + 1) as i64
        }
    }

    /// The number of crossings if the word fits here, `None` if it doesn't.
    fn check(&self, letters: &[String], row: i32, col: i32, across: bool) -> Option<usize> {
        let (dr, dc) = if across { (0, 1) } else { (1, 0) };
        let len = letters.len() as i32;
        // the squares just before and after the word stay empty
        if self.occupied(row - dr, col - dc) || self.occupied(row + dr * len, col + dc * len) {
            return None;
        }
        let mut crossings = 0;
        for (i, letter) in letters.iter().enumerate() {
            let (r, c) = (row + dr * i as i32, col + dc * i as i32);
            match self.cells.get(&(r, c)) {
                Some((existing, used_across, used_down)) => {
                    // a crossing: same letter, used only by a word in the other direction
                    if existing != letter || (across && *used_across) || (!across && *used_down) {
                        return None;
                    }
                    crossings += 1;
                }
                None => {
                    // a new square can't sit beside another word
                    let (sr, sc) = (dc, dr);
                    if self.occupied(r + sr, c + sc) || self.occupied(r - sr, c - sc) {
                        return None;
                    }
                }
            }
        }
        Some(crossings)
    }

    fn place(&mut self, word: usize, letters: &[String], row: i32, col: i32, across: bool) {
        let (dr, dc) = if across { (0, 1) } else { (1, 0) };
        let len = letters.len() as i32;
        for (i, letter) in letters.iter().enumerate() {
            let (r, c) = (row + dr * i as i32, col + dc * i as i32);
            let cell = self
                .cells
                .entry((r, c))
                .or_insert_with(|| (letter.clone(), false, false));
            if across {
                cell.1 = true;
            } else {
                cell.2 = true;
            }
        }
        let (end_r, end_c) = (row + dr * (len - 1), col + dc * (len - 1));
        if self.placed.is_empty() {
            (self.min_r, self.max_r, self.min_c, self.max_c) = (row, end_r, col, end_c);
        } else {
            self.min_r = self.min_r.min(row);
            self.max_r = self.max_r.max(end_r);
            self.min_c = self.min_c.min(col);
            self.max_c = self.max_c.max(end_c);
        }
        self.placed.push(Placed {
            word,
            row,
            col,
            across,
        });
    }

    /// The best crossing placement for a word: most crossings, then smallest area.
    fn best_spot(&self, letters: &[String]) -> Option<(i32, i32, bool)> {
        let mut best: Option<(usize, i64, i32, i32, bool)> = None;
        let mut cells: Vec<(&(i32, i32), &(String, bool, bool))> = self.cells.iter().collect();
        // HashMap order is random: sort so the result only depends on the seed
        cells.sort_by_key(|(pos, _)| **pos);
        for ((r, c), (existing, _, _)) in cells {
            for (i, letter) in letters.iter().enumerate() {
                if letter != existing {
                    continue;
                }
                for across in [true, false] {
                    let (row, col) = if across {
                        (*r, c - i as i32)
                    } else {
                        (r - i as i32, *c)
                    };
                    if let Some(crossings) = self.check(letters, row, col, across) {
                        let len = letters.len() as i32;
                        let (end_r, end_c) = if across {
                            (row, col + len - 1)
                        } else {
                            (row + len - 1, col)
                        };
                        let area = self.area_with(row, col, end_r, end_c);
                        let better = match best {
                            None => true,
                            Some((bx, ba, ..)) => crossings > bx || (crossings == bx && area < ba),
                        };
                        if better {
                            best = Some((crossings, area, row, col, across));
                        }
                    }
                }
            }
        }
        best.map(|(_, _, row, col, across)| (row, col, across))
    }
}

fn build(words: &[GridWord], order: &[usize]) -> Grid {
    let mut grid = Grid::default();
    let mut skipped = Vec::new();
    for &index in order {
        let letters = &words[index].letters;
        if grid.placed.is_empty() {
            grid.place(index, letters, 0, 0, true);
        } else if let Some((row, col, across)) = grid.best_spot(letters) {
            grid.place(index, letters, row, col, across);
        } else {
            skipped.push(index);
        }
    }
    // words skipped early may cross words placed after them
    for index in skipped {
        if let Some((row, col, across)) = grid.best_spot(&words[index].letters) {
            grid.place(index, &words[index].letters, row, col, across);
        }
    }
    grid
}

/// Generate a crossword. Words that don't fit are listed in `unplaced`.
pub fn generate(words: &[GridWord], seed: u32) -> CrosswordLayout {
    let mut rng = Rng::new(seed);
    let mut best: Option<Grid> = None;
    if !words.is_empty() {
        let longest = words.iter().map(|w| w.letters.len()).max().unwrap_or(0);
        for _ in 0..ORDERS_TRIED {
            // one of the longest words first, the rest in random order
            let mut order: Vec<usize> = (0..words.len()).collect();
            rng.shuffle(&mut order);
            if let Some(pos) = order
                .iter()
                .position(|i| words[*i].letters.len() == longest)
            {
                let first = order.remove(pos);
                order.insert(0, first);
            }
            let grid = build(words, &order);
            let better = match &best {
                None => true,
                Some(b) => {
                    grid.placed.len() > b.placed.len()
                        || (grid.placed.len() == b.placed.len() && grid.area() < b.area())
                }
            };
            if better {
                best = Some(grid);
            }
        }
    }
    let grid = best.unwrap_or_default();
    to_layout(words, &grid, seed)
}

fn to_layout(words: &[GridWord], grid: &Grid, seed: u32) -> CrosswordLayout {
    if grid.placed.is_empty() {
        return CrosswordLayout {
            rows: 0,
            cols: 0,
            entries: Vec::new(),
            unplaced: words.iter().map(|w| w.id).collect(),
            seed,
        };
    }
    let mut placed: Vec<Placed> = grid
        .placed
        .iter()
        .map(|p| Placed {
            row: p.row - grid.min_r,
            col: p.col - grid.min_c,
            ..*p
        })
        .collect();
    // reading order, across before down at the same square
    placed.sort_by_key(|p| (p.row, p.col, !p.across));
    let mut entries = Vec::with_capacity(placed.len());
    let mut number = 0u8;
    let mut last_start = None;
    for p in &placed {
        if last_start != Some((p.row, p.col)) {
            number += 1;
            last_start = Some((p.row, p.col));
        }
        entries.push(CrosswordEntry {
            word_id: words[p.word].id,
            row: p.row as u8,
            col: p.col as u8,
            across: p.across,
            number,
        });
    }
    let unplaced = words
        .iter()
        .enumerate()
        .filter(|(i, _)| !grid.placed.iter().any(|p| p.word == *i))
        .map(|(_, w)| w.id)
        .collect();
    CrosswordLayout {
        rows: (grid.max_r - grid.min_r + 1) as u8,
        cols: (grid.max_c - grid.min_c + 1) as u8,
        entries,
        unplaced,
        seed,
    }
}

/// One entry on the play board
#[derive(Clone, Debug, PartialEq)]
pub struct BoardEntry {
    /// the word
    pub word_id: Uuid,
    /// the clue number
    pub number: u8,
    /// across or down
    pub across: bool,
    /// the squares, as indexes into the board's cells
    pub cells: Vec<usize>,
}

/// A crossword ready to play: the solution and which entries use each square.
#[derive(Clone, Debug)]
pub struct Board {
    /// rows
    pub rows: usize,
    /// columns
    pub cols: usize,
    /// the solution, `None` for black squares (row-major, logical order)
    pub solution: Vec<Option<String>>,
    /// the entries, in number order (across before down)
    pub entries: Vec<BoardEntry>,
}

impl Board {
    /// The board for a layout. `None` if the layout doesn't match the words.
    pub fn new(
        layout: &CrosswordLayout,
        words: &[WordItem],
        language: WordLanguage,
    ) -> Option<Self> {
        let solution = layout.solution(words, language)?;
        let cols = layout.cols as usize;
        let entries = layout
            .entries
            .iter()
            .map(|e| {
                let word = words.iter().find(|w| w.id == e.word_id)?;
                let len =
                    shared::domain::module::body::word_puzzles::grid_letters(&word.text, language)
                        .len();
                Some(BoardEntry {
                    word_id: e.word_id,
                    number: e.number,
                    across: e.across,
                    cells: CrosswordLayout::path(e, len)
                        .into_iter()
                        .map(|(r, c)| r * cols + c)
                        .collect(),
                })
            })
            .collect::<Option<Vec<_>>>()?;
        Some(Self {
            rows: layout.rows as usize,
            cols,
            solution,
            entries,
        })
    }

    /// The entries through a square: (across, down)
    pub fn entries_at(&self, cell: usize) -> (Option<usize>, Option<usize>) {
        let find = |across: bool| {
            self.entries
                .iter()
                .position(|e| e.across == across && e.cells.contains(&cell))
        };
        (find(true), find(false))
    }

    /// The entry to select at a square, preferring the given direction
    pub fn entry_at(&self, cell: usize, prefer_across: bool) -> Option<usize> {
        match self.entries_at(cell) {
            (Some(a), Some(d)) => Some(if prefer_across { a } else { d }),
            (a, d) => a.or(d),
        }
    }

    /// Whether a typed letter is right for a square
    pub fn is_right(&self, cell: usize, typed: Option<&str>) -> bool {
        match (self.solution.get(cell).and_then(|s| s.as_deref()), typed) {
            (Some(answer), Some(typed)) => same_letter(answer, typed),
            _ => false,
        }
    }

    /// Whether every square of an entry is typed correctly
    pub fn entry_is_right(&self, entry: usize, typed: &[Option<String>]) -> bool {
        self.entries.get(entry).map_or(false, |e| {
            e.cells
                .iter()
                .all(|c| self.is_right(*c, typed.get(*c).and_then(|t| t.as_deref())))
        })
    }

    /// Whether every white square has a letter
    pub fn is_full(&self, typed: &[Option<String>]) -> bool {
        self.solution
            .iter()
            .enumerate()
            .all(|(i, s)| s.is_none() || typed.get(i).map_or(false, |t| t.is_some()))
    }

    /// The squares typed wrong
    pub fn wrong_cells(&self, typed: &[Option<String>]) -> Vec<usize> {
        (0..self.solution.len())
            .filter(|i| {
                self.solution[*i].is_some()
                    && typed.get(*i).map_or(false, |t| t.is_some())
                    && !self.is_right(*i, typed[*i].as_deref())
            })
            .collect()
    }

    /// The first empty or wrong square of an entry (for a hint)
    pub fn first_open_cell(&self, entry: usize, typed: &[Option<String>]) -> Option<usize> {
        self.entries.get(entry).and_then(|e| {
            e.cells
                .iter()
                .copied()
                .find(|c| !self.is_right(*c, typed.get(*c).and_then(|t| t.as_deref())))
        })
    }
}
