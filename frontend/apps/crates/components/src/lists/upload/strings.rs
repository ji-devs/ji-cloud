pub const STR_UPLOAD: &str = "Upload my list";
pub const STR_WRONG_TYPE: &str =
    "We can't read this file. Save your list as .txt or .csv and try again.";
pub const STR_TOO_LARGE: &str = "This file is too big to be a word list.";
pub const STR_NO_WORDS: &str = "We couldn't find any new words in this file.";
pub const STR_EXTRA_ITEMS: &str = "We used the first 2 words of each line.";

/// `kind` is what a row holds: "word" or "pair"
pub fn left_out(left_out: usize, max: usize, kind: &str) -> String {
    let left_out = if left_out == 1 {
        format!("1 {kind} was")
    } else {
        format!("{left_out} {kind}s were")
    };
    format!("Only {max} {kind}s fit. {left_out} left out.")
}

pub fn shortened(count: usize) -> String {
    let words = if count == 1 { "word was" } else { "words were" };
    format!("{count} long {words} shortened.")
}

pub fn incomplete(count: usize) -> String {
    let lines = if count == 1 {
        "line needs"
    } else {
        "lines need"
    };
    format!("{count} {lines} a second word.")
}
