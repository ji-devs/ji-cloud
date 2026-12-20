//! The word search generator.
//!
//! - Grid size: Auto = max(8, longest word + 2, ceil(√(total letters × 2.2))), clamped to 14;
//!   or a fixed size (8, 10, 12). When the words don't fit, the size goes up (Auto by 1, a fixed
//!   size to the next option) and the editor says "Grid enlarged to fit your words".
//! - The longest words are placed first, each in a random allowed direction, with up to 200
//!   attempts per word.
//! - Filler letters are random from the language's alphabet, never final forms.

use crate::{alphabet::filler_letters, rng::Rng};
use shared::domain::module::body::word_puzzles::{
    grid_letters, Direction, Directions, GridSize, Placement, WordItem, WordLanguage,
    WordSearchLayout, MAX_GRID_SIZE, MIN_GRID_SIZE,
};
use uuid::Uuid;

/// Attempts to place one word before the grid counts as too small
pub const ATTEMPTS_PER_WORD: usize = 200;
/// Whole-grid retries at one size before enlarging
const RETRIES_PER_SIZE: u32 = 8;

/// A word to place: its id and grid letters
#[derive(Clone, Debug)]
pub struct GridWord {
    /// the word's id
    pub id: Uuid,
    /// the grid form, one letter per entry
    pub letters: Vec<String>,
}

impl GridWord {
    /// The grid words of a list
    pub fn from_items(words: &[WordItem], language: WordLanguage) -> Vec<Self> {
        words
            .iter()
            .map(|w| Self {
                id: w.id,
                letters: grid_letters(&w.text, language),
            })
            .collect()
    }
}

/// The Auto size for these words
pub fn auto_size(words: &[GridWord]) -> u8 {
    let longest = words.iter().map(|w| w.letters.len()).max().unwrap_or(0);
    let total: usize = words.iter().map(|w| w.letters.len()).sum();
    let by_area = ((total as f64) * 2.2).sqrt().ceil() as usize;
    let size = (MIN_GRID_SIZE as usize).max(longest + 2).max(by_area);
    size.min(MAX_GRID_SIZE as usize) as u8
}

/// The sizes to try, smallest first
fn sizes_to_try(words: &[GridWord], grid_size: GridSize) -> Vec<u8> {
    match grid_size {
        GridSize::Auto => (auto_size(words)..=MAX_GRID_SIZE).collect(),
        GridSize::Fixed(n) => {
            let n = n.clamp(MIN_GRID_SIZE, MAX_GRID_SIZE);
            let mut sizes = vec![n];
            // the next options up, then the largest
            sizes.extend([10, 12, MAX_GRID_SIZE].into_iter().filter(|s| *s > n));
            sizes
        }
    }
}

/// Generate a word search. Returns `None` only if the words can't fit even the largest grid
/// (or there are none).
pub fn generate(
    words: &[GridWord],
    grid_size: GridSize,
    directions: &Directions,
    language: WordLanguage,
    seed: u32,
) -> Option<WordSearchLayout> {
    if words.is_empty() || words.iter().any(|w| w.letters.is_empty()) {
        return None;
    }
    let dirs = directions.allowed();
    for size in sizes_to_try(words, grid_size) {
        for retry in 0..RETRIES_PER_SIZE {
            let mut rng = Rng::new(seed ^ retry.wrapping_mul(0x9E37_79B9) ^ ((size as u32) << 24));
            if let Some((cells, placements)) = try_place(words, size, &dirs, &mut rng) {
                let filler = filler_letters(language);
                let cells = cells
                    .into_iter()
                    .map(|cell| cell.unwrap_or_else(|| filler[rng.below(filler.len())].to_string()))
                    .collect();
                return Some(WordSearchLayout {
                    size,
                    cells,
                    placements,
                    seed,
                    grid_size,
                });
            }
        }
    }
    None
}

/// Whether the layout is larger than the fixed size the teacher picked
pub fn was_enlarged(layout: &WordSearchLayout) -> bool {
    matches!(layout.grid_size, GridSize::Fixed(n) if layout.size > n)
}

fn try_place(
    words: &[GridWord],
    size: u8,
    dirs: &[Direction],
    rng: &mut Rng,
) -> Option<(Vec<Option<String>>, Vec<Placement>)> {
    let n = size as i32;
    let mut cells: Vec<Option<String>> = vec![None; (n * n) as usize];
    // longest first; equal lengths keep list order
    let mut order: Vec<&GridWord> = words.iter().collect();
    order.sort_by(|a, b| b.letters.len().cmp(&a.letters.len()));
    let mut placements = Vec::with_capacity(words.len());

    for word in order {
        let len = word.letters.len() as i32;
        if len > n {
            return None;
        }
        let mut placed = false;
        for _ in 0..ATTEMPTS_PER_WORD {
            let dir = *rng.pick(dirs)?;
            let (dr, dc) = dir.delta();
            // starts that keep the whole word inside the grid
            let range = |d: i32| -> (i32, i32) {
                match d {
                    1 => (0, n - len),
                    -1 => (len - 1, n - 1),
                    _ => (0, n - 1),
                }
            };
            let (r0, r1) = range(dr);
            let (c0, c1) = range(dc);
            let row = r0 + rng.below((r1 - r0 + 1) as usize) as i32;
            let col = c0 + rng.below((c1 - c0 + 1) as usize) as i32;

            let path: Vec<usize> = (0..len)
                .map(|i| ((row + dr * i) * n + (col + dc * i)) as usize)
                .collect();
            let fits = path
                .iter()
                .zip(&word.letters)
                .all(|(idx, letter)| match &cells[*idx] {
                    None => true,
                    Some(existing) => existing == letter,
                });
            // a word lying entirely on other words' letters would be found twice
            let adds_a_cell = path.iter().any(|idx| cells[*idx].is_none());
            if fits && adds_a_cell {
                for (idx, letter) in path.iter().zip(&word.letters) {
                    cells[*idx] = Some(letter.clone());
                }
                placements.push(Placement {
                    word_id: word.id,
                    row: row as u8,
                    col: col as u8,
                    dir,
                });
                placed = true;
                break;
            }
        }
        if !placed {
            return None;
        }
    }
    // placements in list order
    placements.sort_by_key(|p| words.iter().position(|w| w.id == p.word_id));
    Some((cells, placements))
}
