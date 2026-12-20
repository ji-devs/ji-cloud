//! Word colours, assigned in list order and cycling.

/// The palette
pub const WORD_COLORS: [&str; 8] = [
    "#2565d5", "#db2777", "#1f9d55", "#7c3aed", "#c2410c", "#0e7490", "#8a4b2a", "#b45309",
];

/// The colour of the word at `index` in the list
pub fn word_color(index: usize) -> &'static str {
    WORD_COLORS[index % WORD_COLORS.len()]
}
