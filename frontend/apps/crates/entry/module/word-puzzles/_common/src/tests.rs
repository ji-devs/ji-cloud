//! Unit tests for the generators, selection, scoring and alphabets (§11 of the handoff).

use crate::{
    alphabet::{filler_letters, keyboard_rows, letter_tiles, normalize_key},
    crossword::{self, Board},
    scoring::{is_better, points, score, stars},
    selection::{match_word, snap, snap_directions, Selection},
    strings::{format_time, player_strings},
    word_search::{self, auto_size, was_enlarged, GridWord},
};
use shared::domain::module::body::word_puzzles::{
    grid_letters, same_letter, CrosswordLayout, Direction, Directions, GridSize, Origin, WordItem,
    WordLanguage, WordSearchLayout,
};
use std::collections::HashMap;
use uuid::Uuid;

fn items(texts: &[&str]) -> Vec<WordItem> {
    texts
        .iter()
        .enumerate()
        .map(|(i, t)| WordItem::new(Uuid::from_u128(i as u128 + 1), *t, Origin::Teacher))
        .collect()
}

const EIGHT: [&str; 8] = [
    "Maccabee", "Dreidel", "Menorah", "Shamash", "Latkes", "Candle", "Gelt", "Oil",
];
const FIVE: [&str; 5] = ["Maccabee", "Candle", "Dreidel", "Latkes", "Gelt"];

/// Every placement spells its word, inside the grid, in an allowed direction.
fn assert_word_search_valid(
    layout: &WordSearchLayout,
    words: &[WordItem],
    language: WordLanguage,
    directions: &Directions,
) {
    assert!(layout.matches(words, language), "layout matches the words");
    for placement in &layout.placements {
        assert!(
            directions.allows(placement.dir),
            "{:?} is not allowed",
            placement.dir
        );
    }
    let filler = filler_letters(language);
    for cell in &layout.cells {
        let c = cell.chars().next().unwrap();
        // every cell is a word letter or a filler letter
        assert!(
            filler.contains(&c)
                || words
                    .iter()
                    .any(|w| grid_letters(&w.text, language).contains(cell)),
            "unexpected letter {cell}"
        );
    }
}

// 1. The word search generator places every word (8 words, 10 × 10, all directions) for 100
//    seeds, and only in enabled directions.
#[test]
fn word_search_places_every_word_for_100_seeds() {
    let words = items(&EIGHT);
    let grid_words = GridWord::from_items(&words, WordLanguage::English);
    let all = Directions {
        across: true,
        down: true,
        diagonal: true,
        backwards: true,
    };
    for seed in 0..100 {
        let layout = word_search::generate(
            &grid_words,
            GridSize::Fixed(10),
            &all,
            WordLanguage::English,
            seed,
        )
        .expect("a layout");
        assert_eq!(layout.size, 10, "seed {seed} fits 10×10");
        assert_eq!(layout.placements.len(), 8);
        assert_word_search_valid(&layout, &words, WordLanguage::English, &all);
    }
}

#[test]
fn word_search_uses_only_enabled_directions() {
    let words = items(&EIGHT);
    let grid_words = GridWord::from_items(&words, WordLanguage::English);
    let cases = [
        Directions {
            across: true,
            down: false,
            diagonal: false,
            backwards: false,
        },
        Directions {
            across: false,
            down: true,
            diagonal: false,
            backwards: true,
        },
        Directions {
            across: false,
            down: false,
            diagonal: true,
            backwards: false,
        },
    ];
    for directions in cases {
        for seed in 0..100 {
            let layout = word_search::generate(
                &grid_words,
                GridSize::Fixed(10),
                &directions,
                WordLanguage::English,
                seed,
            )
            .expect("a layout");
            assert_word_search_valid(&layout, &words, WordLanguage::English, &directions);
        }
    }
}

#[test]
fn word_search_is_deterministic_and_seeds_differ() {
    let words = items(&EIGHT);
    let grid_words = GridWord::from_items(&words, WordLanguage::English);
    let d = Directions::default();
    let a = word_search::generate(&grid_words, GridSize::Auto, &d, WordLanguage::English, 42);
    let b = word_search::generate(&grid_words, GridSize::Auto, &d, WordLanguage::English, 42);
    let c = word_search::generate(&grid_words, GridSize::Auto, &d, WordLanguage::English, 43);
    assert_eq!(a, b);
    assert_ne!(a.unwrap().cells, c.unwrap().cells);
}

#[test]
fn word_search_auto_size_and_enlarging() {
    let words = items(&EIGHT);
    let grid_words = GridWord::from_items(&words, WordLanguage::English);
    // 48 letters: max(8, 8 + 2, ceil(√105.6) = 11) = 11
    assert_eq!(auto_size(&grid_words), 11);
    let short = GridWord::from_items(&items(&["cat", "dog", "owl", "bee"]), WordLanguage::English);
    assert_eq!(auto_size(&short), 8);
    // a 10-letter word can't fit 8×8: moves up to 12 (longest + 2 isn't needed for fixed)
    let long = items(&["Chanukiyah", "Sufganiyot", "Maccabees", "Celebrate"]);
    let layout = word_search::generate(
        &GridWord::from_items(&long, WordLanguage::English),
        GridSize::Fixed(8),
        &Directions::default(),
        WordLanguage::English,
        3,
    )
    .unwrap();
    assert!(layout.size >= 10);
    assert!(was_enlarged(&layout));
    assert!(layout.matches(&long, WordLanguage::English));
}

// 2. The crossword generator places ≥ 4 of the 5 sample words for every one of 100 seeds;
//    entries never touch side by side except at real crossings.
fn assert_crossword_valid(layout: &CrosswordLayout, words: &[WordItem], language: WordLanguage) {
    let solution = layout.solution(words, language).expect("entries agree");
    assert!(layout.matches(words, language));
    let (rows, cols) = (layout.rows as usize, layout.cols as usize);
    // which entry covers each square, per direction
    let mut across_at: HashMap<usize, usize> = HashMap::new();
    let mut down_at: HashMap<usize, usize> = HashMap::new();
    for (i, entry) in layout.entries.iter().enumerate() {
        let word = words.iter().find(|w| w.id == entry.word_id).unwrap();
        let len = grid_letters(&word.text, language).len();
        for (r, c) in CrosswordLayout::path(entry, len) {
            let map = if entry.across {
                &mut across_at
            } else {
                &mut down_at
            };
            assert!(map.insert(r * cols + c, i).is_none(), "two entries overlap");
        }
    }
    for r in 0..rows {
        for c in 0..cols {
            let here = r * cols + c;
            if solution[here].is_none() {
                continue;
            }
            // side by side horizontally: must be one across word
            if c + 1 < cols && solution[here + 1].is_some() {
                assert!(
                    across_at.get(&here).is_some()
                        && across_at.get(&here) == across_at.get(&(here + 1)),
                    "squares ({r},{c}) and ({r},{}) touch without an across word",
                    c + 1
                );
            }
            // one above the other: must be one down word
            if r + 1 < rows && solution[here + cols].is_some() {
                assert!(
                    down_at.get(&here).is_some()
                        && down_at.get(&here) == down_at.get(&(here + cols)),
                    "squares ({r},{c}) and ({},{c}) touch without a down word",
                    r + 1
                );
            }
        }
    }
    // numbering in reading order, starting at 1
    let mut last = (0usize, 0usize, 0u8);
    for entry in &layout.entries {
        let pos = (entry.row as usize, entry.col as usize);
        assert!(entry.number >= 1);
        if (pos.0, pos.1) != (last.0, last.1) {
            assert!(entry.number > last.2 || last.2 == 0);
        }
        last = (pos.0, pos.1, entry.number);
    }
}

#[test]
fn crossword_places_four_of_five_for_100_seeds() {
    let words = items(&FIVE);
    let grid_words = GridWord::from_items(&words, WordLanguage::English);
    for seed in 0..100 {
        let layout = crossword::generate(&grid_words, seed);
        assert!(
            layout.entries.len() >= 4,
            "seed {seed}: only {} placed",
            layout.entries.len()
        );
        assert_crossword_valid(&layout, &words, WordLanguage::English);
    }
}

#[test]
fn crossword_eight_words_and_unplaced() {
    let words = items(&EIGHT);
    let grid_words = GridWord::from_items(&words, WordLanguage::English);
    for seed in 0..20 {
        let layout = crossword::generate(&grid_words, seed);
        assert_eq!(layout.entries.len() + layout.unplaced.len(), 8);
        assert_crossword_valid(&layout, &words, WordLanguage::English);
    }
    // words with no shared letters can't all cross
    let apart = items(&["cat", "dog", "fish", "bunny"]);
    let layout = crossword::generate(&GridWord::from_items(&apart, WordLanguage::English), 1);
    assert!(!layout.unplaced.is_empty());
    assert_crossword_valid(&layout, &apart, WordLanguage::English);
}

#[test]
fn crossword_board_checking() {
    let words = items(&FIVE);
    let layout = crossword::generate(&GridWord::from_items(&words, WordLanguage::English), 5);
    let board = Board::new(&layout, &words, WordLanguage::English).unwrap();
    let mut typed: Vec<Option<String>> = vec![None; board.solution.len()];
    assert!(!board.is_full(&typed));
    for (i, s) in board.solution.iter().enumerate() {
        typed[i] = s.clone();
    }
    assert!(board.is_full(&typed));
    assert!(board.wrong_cells(&typed).is_empty());
    assert!((0..board.entries.len()).all(|e| board.entry_is_right(e, &typed)));
    let first = board.entries[0].cells[0];
    typed[first] = Some("Z".into());
    assert_eq!(board.wrong_cells(&typed), vec![first]);
    assert_eq!(board.first_open_cell(0, &typed), Some(first));
    // lowercase typing counts
    typed[first] = board.solution[first].as_ref().map(|s| s.to_lowercase());
    assert!(board.entry_is_right(0, &typed));
}

// 3. Hebrew: grid forms strip niqqud; final-form equivalence when checking; the layout mirrors
//    correctly.
#[test]
fn hebrew_grid_forms_and_final_forms() {
    assert_eq!(
        grid_letters("סְבִיבוֹן", WordLanguage::Hebrew),
        vec!["ס", "ב", "י", "ב", "ו", "ן"]
    );
    // the final nun stays as written in the grid, and matches a typed regular nun
    let words = items(&["סְבִיבוֹן", "חֲנֻכִּיָּה", "לְבִיבוֹת", "נֵרוֹת", "שַׁמָּשׁ"]);
    let layout = crossword::generate(&GridWord::from_items(&words, WordLanguage::Hebrew), 9);
    let board = Board::new(&layout, &words, WordLanguage::Hebrew).unwrap();
    let nun = board
        .solution
        .iter()
        .position(|s| s.as_deref() == Some("ן"))
        .expect("a final nun in the grid");
    assert!(board.is_right(nun, Some("נ")));
    assert!(board.is_right(nun, Some("ן")));
    assert!(!board.is_right(nun, Some("כ")));
    assert!(same_letter("ך", "כ") && same_letter("ץ", "צ"));
    // filler never uses final forms
    for c in filler_letters(WordLanguage::Hebrew) {
        assert!(!['ך', 'ם', 'ן', 'ף', 'ץ'].contains(c));
    }
}

#[test]
fn hebrew_layout_is_logical_and_mirrors() {
    // A Hebrew word placed Across reads from logical column 0 upwards. Renderers mirror: the
    // screen column of logical column c is size - 1 - c, so the first letter is on the right.
    let words = items(&["שלום", "ספר", "כתב", "מים"]);
    let directions = Directions {
        across: true,
        down: false,
        diagonal: false,
        backwards: false,
    };
    let layout = word_search::generate(
        &GridWord::from_items(&words, WordLanguage::Hebrew),
        GridSize::Fixed(8),
        &directions,
        WordLanguage::Hebrew,
        11,
    )
    .unwrap();
    assert!(layout.matches(&words, WordLanguage::Hebrew));
    let size = layout.size as i32;
    for p in &layout.placements {
        assert_eq!(p.dir, Direction::Across);
        let screen_first = size - 1 - p.col as i32;
        let screen_second = size - 1 - (p.col as i32 + 1);
        // read right to left on screen
        assert!(screen_second < screen_first);
    }
    // a drag on screen from right to left (mirrored back to logical) selects the word
    let shalom = &layout.placements[0];
    let start = (shalom.row as i32, shalom.col as i32);
    let end = (shalom.row as i32, shalom.col as i32 + 3);
    let selection = snap(start, end, &snap_directions(&directions), size);
    assert_eq!(selection.len, 4);
    assert_eq!(
        match_word(&selection, &layout, &words, &[], WordLanguage::Hebrew),
        Some(words[0].id)
    );
}

// 4. Scoring: 8/8 with 1 hint = 95; 5/5 with 2 hints = 90; floor at 0; stars thresholds.
#[test]
fn scoring() {
    assert_eq!(score(8, 8, 1), 95);
    assert_eq!(score(5, 5, 2), 90);
    assert_eq!(score(8, 8, 0), 100);
    assert_eq!(score(1, 8, 5), 0);
    assert_eq!(score(0, 8, 0), 0);
    assert_eq!(score(2, 3, 0), 67);
    assert_eq!(score(3, 0, 0), 0);
    assert_eq!(stars(100), 3);
    assert_eq!(stars(90), 3);
    assert_eq!(stars(89), 2);
    assert_eq!(stars(70), 2);
    assert_eq!(stars(69), 1);
    assert_eq!(stars(0), 1);
    assert_eq!(points(95, 8), 15);
    assert_eq!(points(100, 5), 10);
    assert!(is_better(80, 2, None));
    assert!(is_better(81, 2, Some((80, 0))));
    assert!(is_better(80, 0, Some((80, 1))));
    assert!(!is_better(80, 1, Some((80, 1))));
}

// 5. Shared validation (tested in shared) — the editor's view of it: duplicates, too-short,
//    too-long and mixed scripts are rejected.
#[test]
fn validation_rejects_bad_words() {
    use shared::domain::module::body::word_puzzles::{word_errors, Mode, WordError};
    let errors = word_errors(
        ["Gelt", "gelt", "Oi", "Sufganiyotxx", "Latkesס"],
        WordLanguage::English,
        Mode::WordSearch,
    );
    assert_eq!(
        errors,
        vec![
            None,
            Some(WordError::Duplicate),
            Some(WordError::TooShort { min: 3 }),
            Some(WordError::TooLong { max: 10 }),
            Some(WordError::MixedScripts),
        ]
    );
}

#[test]
fn selection_snaps_to_enabled_directions() {
    let across_down = Directions {
        across: true,
        down: true,
        diagonal: false,
        backwards: false,
    };
    let dirs = snap_directions(&across_down);
    // a mostly-horizontal drag snaps across
    let s = snap((2, 2), (3, 6), &dirs, 10);
    assert_eq!(s.dir, Some(Direction::Across));
    assert_eq!(s.len, 5);
    // a drag to the left snaps to across, backwards (to drag a word from its end)
    let s = snap((2, 6), (2, 2), &dirs, 10);
    assert_eq!(s.dir, Some(Direction::AcrossBack));
    // a diagonal drag with diagonals off picks across or down
    let s = snap((0, 0), (4, 5), &dirs, 10);
    assert!(matches!(s.dir, Some(Direction::Across | Direction::Down)));
    // with diagonals on it snaps diagonal
    let all = snap_directions(&Directions::default());
    let s = snap((0, 0), (4, 5), &all, 10);
    assert_eq!(s.dir, Some(Direction::DiagonalDown));
    assert!(s.len == 5 || s.len == 6);
    // clamped to the grid
    let s = snap((0, 8), (0, 20), &all, 10);
    assert_eq!(s.end(), (0, 9));
    assert_eq!(Selection::start(1, 1).cells(), vec![(1, 1)]);
}

#[test]
fn selection_matches_words_both_ways() {
    let words = items(&EIGHT);
    let layout = word_search::generate(
        &GridWord::from_items(&words, WordLanguage::English),
        GridSize::Auto,
        &Directions::default(),
        WordLanguage::English,
        1,
    )
    .unwrap();
    let dirs = snap_directions(&Directions::default());
    let size = layout.size as i32;
    for (i, p) in layout.placements.iter().enumerate() {
        let len = grid_letters(&words[i].text, WordLanguage::English).len() as i32;
        let (dr, dc) = p.dir.delta();
        let start = (p.row as i32, p.col as i32);
        let end = (start.0 + dr * (len - 1), start.1 + dc * (len - 1));
        let forward = snap(start, end, &dirs, size);
        assert_eq!(
            match_word(&forward, &layout, &words, &[], WordLanguage::English),
            Some(p.word_id)
        );
        let backward = snap(end, start, &dirs, size);
        assert_eq!(
            match_word(&backward, &layout, &words, &[], WordLanguage::English),
            Some(p.word_id)
        );
        // found words don't match again
        assert_eq!(
            match_word(
                &forward,
                &layout,
                &words,
                &[p.word_id],
                WordLanguage::English
            ),
            None
        );
    }
}

#[test]
fn keyboards_tiles_and_strings() {
    let hebrew = keyboard_rows(WordLanguage::Hebrew);
    assert_eq!(hebrew[0], vec!["ק", "ר", "א", "ט", "ו", "ן", "ם", "פ"]);
    assert_eq!(hebrew.iter().map(Vec::len).sum::<usize>(), 27);
    assert_eq!(
        keyboard_rows(WordLanguage::English)
            .iter()
            .map(Vec::len)
            .sum::<usize>(),
        26
    );
    assert_eq!(normalize_key("a", WordLanguage::English), Some("A".into()));
    assert_eq!(normalize_key("ש", WordLanguage::English), None);
    assert_eq!(normalize_key("ש", WordLanguage::Hebrew), Some("ש".into()));
    assert_eq!(normalize_key("Shift", WordLanguage::English), None);

    let letters = grid_letters("Candle", WordLanguage::English);
    let tiles = letter_tiles(&letters, WordLanguage::English, 4);
    assert_eq!(tiles.len(), 8);
    let mut sorted = tiles.clone();
    sorted.sort();
    for l in &letters {
        let pos = sorted.iter().position(|t| t == l).unwrap();
        sorted.remove(pos);
    }
    assert_eq!(sorted.len(), 2);
    assert!(sorted.iter().all(|d| !letters.contains(d)));

    assert_eq!(player_strings(WordLanguage::English).n_of_m(4, 8), "4 of 8");
    assert_eq!(player_strings(WordLanguage::Hebrew).n_of_m(4, 8), "4 / 8");
    assert_eq!(
        player_strings(WordLanguage::Hebrew).words_to_find,
        "מָה לְחַפֵּשׂ?"
    );
    assert_eq!(format_time(161), "2:41");
}

#[test]
fn sample_content_is_complete() {
    use shared::domain::module::body::word_puzzles::Mode;
    for language in [WordLanguage::English, WordLanguage::Hebrew] {
        for mode in [Mode::WordSearch, Mode::Crossword] {
            let content = crate::debug::sample_content(mode, language);
            assert!(content.is_complete(), "{mode:?} {language:?}");
        }
    }
}
