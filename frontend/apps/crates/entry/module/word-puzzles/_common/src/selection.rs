//! Word search selection: a drag from a first letter snaps to the nearest enabled direction,
//! and on release matches an unfound word read either way.
//!
//! All cells are in logical order (column 0 is the rightmost column in Hebrew); the renderer
//! mirrors pointer positions before calling these.

use shared::domain::module::body::word_puzzles::{
    grid_letters, same_letter, Direction, Directions, WordItem, WordLanguage, WordSearchLayout,
};
use uuid::Uuid;

/// A selection: the first cell, the direction and the number of cells.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Selection {
    /// first row
    pub row: i32,
    /// first column
    pub col: i32,
    /// direction (`None` while only one cell is selected)
    pub dir: Option<Direction>,
    /// cells selected, at least 1
    pub len: i32,
}

impl Selection {
    /// One cell
    pub fn start(row: i32, col: i32) -> Self {
        Self {
            row,
            col,
            dir: None,
            len: 1,
        }
    }

    /// The selected cells, in order
    pub fn cells(&self) -> Vec<(i32, i32)> {
        let (dr, dc) = self.dir.map(|d| d.delta()).unwrap_or((0, 0));
        (0..self.len)
            .map(|i| (self.row + dr * i, self.col + dc * i))
            .collect()
    }

    /// The last cell
    pub fn end(&self) -> (i32, i32) {
        let (dr, dc) = self.dir.map(|d| d.delta()).unwrap_or((0, 0));
        (
            self.row + dr * (self.len - 1),
            self.col + dc * (self.len - 1),
        )
    }
}

/// The directions a drag can snap to: the enabled ones and their reverses, so a word can be
/// dragged from either end.
pub fn snap_directions(directions: &Directions) -> Vec<Direction> {
    let mut dirs = directions.allowed();
    for dir in dirs.clone() {
        if !dirs.contains(&dir.reversed()) {
            dirs.push(dir.reversed());
        }
    }
    dirs
}

/// Extend a selection from its first cell towards `(row, col)`, snapped to the nearest of
/// `dirs` and clamped to the grid.
pub fn snap(start: (i32, i32), to: (i32, i32), dirs: &[Direction], size: i32) -> Selection {
    let (r0, c0) = start;
    let (dr, dc) = (to.0 - r0, to.1 - c0);
    if (dr, dc) == (0, 0) || dirs.is_empty() {
        return Selection::start(r0, c0);
    }
    let angle = (dr as f64).atan2(dc as f64);
    let dir = *dirs
        .iter()
        .min_by(|a, b| {
            let diff = |d: &Direction| {
                let (ar, ac) = d.delta();
                let x = ((ar as f64).atan2(ac as f64) - angle).abs();
                x.min(std::f64::consts::TAU - x)
            };
            diff(a)
                .partial_cmp(&diff(b))
                .unwrap_or(std::cmp::Ordering::Equal)
        })
        .unwrap_or(&dirs[0]);
    let (sr, sc) = dir.delta();
    // length along the direction: the projection onto it
    let steps = match (sr, sc) {
        (0, _) => (dc * sc).max(0),
        (_, 0) => (dr * sr).max(0),
        _ => ((dr * sr + dc * sc) as f64 / 2.0).round().max(0.0) as i32,
    };
    // stay inside the grid
    let mut len = steps + 1;
    while len > 1 {
        let (er, ec) = (r0 + sr * (len - 1), c0 + sc * (len - 1));
        if er >= 0 && ec >= 0 && er < size && ec < size {
            break;
        }
        len -= 1;
    }
    Selection {
        row: r0,
        col: c0,
        dir: (len > 1).then_some(dir),
        len,
    }
}

/// The unfound word a selection spells, read forwards or backwards.
pub fn match_word(
    selection: &Selection,
    layout: &WordSearchLayout,
    words: &[WordItem],
    found: &[Uuid],
    language: WordLanguage,
) -> Option<Uuid> {
    if selection.len < 2 {
        return None;
    }
    let letters: Vec<&str> = selection
        .cells()
        .into_iter()
        .map(|(r, c)| {
            if r < 0 || c < 0 {
                None
            } else {
                layout.cell(r as u8, c as u8)
            }
        })
        .collect::<Option<Vec<_>>>()?;
    let spells = |word: &[String], reading: &mut dyn Iterator<Item = &&str>| {
        word.len() == letters.len() && word.iter().zip(reading).all(|(a, b)| same_letter(a, b))
    };
    words
        .iter()
        .filter(|w| !found.contains(&w.id))
        .find(|w| {
            let word = grid_letters(&w.text, language);
            spells(&word, &mut letters.iter()) || spells(&word, &mut letters.iter().rev())
        })
        .map(|w| w.id)
}
