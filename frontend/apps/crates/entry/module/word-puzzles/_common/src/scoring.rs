//! Score = words found ÷ total words × 100, minus 5 per hint used, floor 0, rounded.
//! Stars: 3 at 90+, 2 at 70+, else 1.

/// Points taken off per hint
pub const HINT_PENALTY: f64 = 5.0;
/// Scores below this get "Nice try!"
pub const GOOD_SCORE: u8 = 70;

/// The score for an attempt, 0–100
pub fn score(found: usize, total: usize, hints: usize) -> u8 {
    if total == 0 {
        return 0;
    }
    let raw = found.min(total) as f64 / total as f64 * 100.0 - hints as f64 * HINT_PENALTY;
    raw.max(0.0).round().min(100.0) as u8
}

/// Stars for a score: 3 at 90+, 2 at 70+, else 1
pub fn stars(score: u8) -> u8 {
    match score {
        90..=u8::MAX => 3,
        70..=89 => 2,
        _ => 1,
    }
}

/// Points for the jig player: `round(score / 100 × words × 2)`, the 2-points-per-item scale
/// other scored modules use.
pub fn points(best_score: u8, words_total: usize) -> u32 {
    (best_score as f64 / 100.0 * words_total as f64 * 2.0).round() as u32
}

/// The best of two attempts: higher score, then fewer hints.
pub fn is_better(score: u8, hints: u8, best: Option<(u8, u8)>) -> bool {
    match best {
        None => true,
        Some((best_score, best_hints)) => {
            score > best_score || (score == best_score && hints < best_hints)
        }
    }
}
