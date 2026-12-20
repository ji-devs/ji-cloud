//! Hebrew text normalization for search.
//!
//! Search engines match whole words, but Hebrew text is often written with niqqud (vowel
//! points) and cantillation marks, and many words carry one-letter prefixes (ו ה ב ל מ ש כ)
//! attached to the word itself. These helpers produce extra searchable forms of the Hebrew words
//! in a text, so that "שָׁלוֹם" can be found with "שלום" and "והספר" with "ספר".

use std::collections::HashSet;

/// Hebrew prefix letters that can be attached to the start of a word.
const PREFIX_LETTERS: [char; 7] = ['ו', 'ה', 'ב', 'ל', 'מ', 'ש', 'כ'];

/// Shortest stem (in letters) that a prefix-stripped variant may have.
const MIN_STEM_LETTERS: usize = 3;

/// Most prefix letters stripped from the start of a word.
const MAX_PREFIX_LETTERS: usize = 3;

/// Hebrew punctuation in the marks block that separates words.
fn is_word_separator_mark(c: char) -> bool {
    matches!(
        c,
        '\u{05BE}' // maqaf
            | '\u{05C0}' // paseq
            | '\u{05C3}' // sof pasuq
    )
}

/// A Hebrew mark (niqqud, cantillation, etc.) that `strip_niqqud` removes.
fn is_removable_mark(c: char) -> bool {
    (('\u{0591}'..='\u{05C7}').contains(&c) && !is_word_separator_mark(c))
        // judeo-spanish varika, the only mark in the presentation forms block
        || c == '\u{FB1E}'
}

/// A Hebrew letter in the main block (א–ת).
fn is_hebrew_base_letter(c: char) -> bool {
    ('\u{05D0}'..='\u{05EA}').contains(&c)
}

/// The plain letter(s) of a Hebrew presentation form (U+FB1D–U+FB4F): the letter without its
/// points, wide or alternative form. None for anything else.
fn presentation_form_letters(c: char) -> Option<&'static str> {
    let letters = match c {
        '\u{FB1D}' => "י",
        '\u{FB1F}' => "יי",
        '\u{FB20}' => "ע",
        '\u{FB21}' => "א",
        '\u{FB22}' => "ד",
        '\u{FB23}' => "ה",
        '\u{FB24}' => "כ",
        '\u{FB25}' => "ל",
        '\u{FB26}' => "ם",
        '\u{FB27}' => "ר",
        '\u{FB28}' => "ת",
        '\u{FB2A}'..='\u{FB2D}' => "ש",
        '\u{FB2E}'..='\u{FB30}' => "א",
        '\u{FB31}' => "ב",
        '\u{FB32}' => "ג",
        '\u{FB33}' => "ד",
        '\u{FB34}' => "ה",
        '\u{FB35}' => "ו",
        '\u{FB36}' => "ז",
        '\u{FB38}' => "ט",
        '\u{FB39}' => "י",
        '\u{FB3A}' => "ך",
        '\u{FB3B}' => "כ",
        '\u{FB3C}' => "ל",
        '\u{FB3E}' => "מ",
        '\u{FB40}' => "נ",
        '\u{FB41}' => "ס",
        '\u{FB43}' => "ף",
        '\u{FB44}' => "פ",
        '\u{FB46}' => "צ",
        '\u{FB47}' => "ק",
        '\u{FB48}' => "ר",
        '\u{FB49}' => "ש",
        '\u{FB4A}' => "ת",
        '\u{FB4B}' => "ו",
        '\u{FB4C}' => "ב",
        '\u{FB4D}' => "כ",
        '\u{FB4E}' => "פ",
        '\u{FB4F}' => "אל",
        _ => return None,
    };
    Some(letters)
}

/// A Hebrew letter, including the presentation forms block (letters with points).
fn is_hebrew_letter(c: char) -> bool {
    is_hebrew_base_letter(c) || presentation_form_letters(c).is_some()
}

/// A character that is part of a Hebrew word when tokenizing.
fn is_hebrew_word_char(c: char) -> bool {
    is_hebrew_letter(c) || is_removable_mark(c)
}

/// Remove Hebrew marks U+0591–U+05C7 (niqqud and cantillation), keeping letters U+05D0–U+05EA.
/// Maqaf U+05BE, paseq U+05C0 and sof pasuq U+05C3 become a space (they separate words).
///
/// Presentation forms (U+FB1D–U+FB4F, e.g. U+FB2A "שׁ" as used by the editor's default text)
/// become their plain letters, so they match text typed with combining marks.
pub fn strip_niqqud(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    for c in text.chars() {
        if is_word_separator_mark(c) {
            out.push(' ');
        } else if is_removable_mark(c) {
            // dropped
        } else if let Some(letters) = presentation_form_letters(c) {
            out.push_str(letters);
        } else {
            out.push(c);
        }
    }
    out
}

/// True if the text contains a Hebrew letter (U+05D0–U+05EA, or a U+FB1D–U+FB4F presentation
/// form).
pub fn contains_hebrew_letters(text: &str) -> bool {
    text.chars().any(is_hebrew_letter)
}

/// True if the text contains an Arabic letter (in the U+0600–U+06FF, U+0750–U+077F or
/// U+08A0–U+08FF blocks). Digits, punctuation and vowel marks don't count.
pub fn contains_arabic_letters(text: &str) -> bool {
    text.chars().any(|c| {
        let in_block = ('\u{0600}'..='\u{06FF}').contains(&c)
            || ('\u{0750}'..='\u{077F}').contains(&c)
            || ('\u{08A0}'..='\u{08FF}').contains(&c);
        let is_mark = ('\u{064B}'..='\u{065F}').contains(&c)
            || c == '\u{0670}'
            || ('\u{06D6}'..='\u{06ED}').contains(&c)
            || ('\u{08CA}'..='\u{08FF}').contains(&c);
        in_block && !is_mark && c.is_alphabetic()
    })
}

/// Hebrew word tokens of `text`, as written (marks included). Tokens without a letter are
/// dropped.
fn hebrew_words(text: &str) -> impl Iterator<Item = &str> {
    text.split(|c: char| !is_hebrew_word_char(c))
        .filter(|word| word.chars().any(is_hebrew_letter))
}

/// Search variants for the Hebrew words in `text`, deduplicated, in first-seen order.
///
/// For each Hebrew word this gives:
/// - its niqqud-free form, if that differs from the word as written;
/// - the niqqud-free form with 1, 2 or 3 leading prefix letters (ו ה ב ל מ ש כ) removed, as
///   long as every removed letter is a prefix letter and at least 3 letters remain.
///
/// A variant that is identical to a word already written in `text` is left out, since that
/// word is already searchable. Words are split on anything that isn't a Hebrew letter or mark,
/// so punctuation, spaces, Latin letters, digits, maqaf, geresh and quotes all separate words.
pub fn hebrew_variants(text: &str) -> Vec<String> {
    let originals: HashSet<&str> = hebrew_words(text).collect();

    let mut seen: HashSet<String> = HashSet::new();
    let mut variants = Vec::new();
    let mut push = |variant: String| {
        if !originals.contains(variant.as_str()) && seen.insert(variant.clone()) {
            variants.push(variant);
        }
    };

    for word in hebrew_words(text) {
        let plain = strip_niqqud(word);
        if plain != word {
            push(plain.clone());
        }

        let letters: Vec<char> = plain.chars().collect();
        for removed in 1..=MAX_PREFIX_LETTERS {
            if removed > letters.len()
                || !PREFIX_LETTERS.contains(&letters[removed - 1])
                || letters.len() - removed < MIN_STEM_LETTERS
            {
                break;
            }
            push(letters[removed..].iter().collect());
        }
    }

    variants
}

/// `hebrew_variants(text)` joined with single spaces ("" if none).
pub fn content_he_variants(text: &str) -> String {
    hebrew_variants(text).join(" ")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn strips_niqqud() {
        assert_eq!(strip_niqqud("שָׁלוֹם"), "שלום");
        assert_eq!(strip_niqqud("בְּרֵאשִׁית"), "בראשית");
        assert_eq!(strip_niqqud("שלום"), "שלום");
        assert_eq!(strip_niqqud("Hello שָׁלוֹם!"), "Hello שלום!");
        assert_eq!(strip_niqqud(""), "");
    }

    #[test]
    fn strips_presentation_forms() {
        // the editor's default text uses U+FB2A (shin with shin dot) and U+FB4B (vav with holam)
        assert_eq!(
            strip_niqqud("\u{FB2A}\u{05B8}\u{05DC}\u{FB4B}\u{05DD}"),
            "שלום"
        );
        assert_eq!(strip_niqqud("\u{FB31}\u{FB4F}"), "באל");
        // the alternative plus sign is a symbol, not a letter
        assert_eq!(strip_niqqud("\u{FB29}"), "\u{FB29}");
    }

    #[test]
    fn strips_cantillation() {
        // bereshit with a tipcha (U+0596) cantillation mark
        assert_eq!(strip_niqqud("בְּרֵאשִׁ֖ית"), "בראשית");
    }

    #[test]
    fn word_separating_marks_become_spaces() {
        assert_eq!(strip_niqqud("בֵּית\u{05BE}הַסֵּפֶר"), "בית הספר");
        assert_eq!(strip_niqqud("א\u{05C0}ב"), "א ב");
        assert_eq!(strip_niqqud("הָאָרֶץ\u{05C3}"), "הארץ ");
    }

    #[test]
    fn detects_hebrew_letters() {
        assert!(contains_hebrew_letters("hello שלום"));
        assert!(contains_hebrew_letters("\u{FB2A}")); // shin with shin dot
        assert!(!contains_hebrew_letters("\u{FB29}")); // alternative plus sign
        assert!(!contains_hebrew_letters("hello"));
        assert!(!contains_hebrew_letters("\u{05B8}\u{05C1}")); // marks only
        assert!(!contains_hebrew_letters(""));
    }

    #[test]
    fn detects_arabic_letters() {
        assert!(contains_arabic_letters("مرحبا"));
        assert!(contains_arabic_letters("hello سلام"));
        assert!(!contains_arabic_letters("hello"));
        assert!(!contains_arabic_letters("שלום"));
        assert!(!contains_arabic_letters("٠١٢٣")); // Arabic-Indic digits
        assert!(!contains_arabic_letters("،؟")); // Arabic comma and question mark
        assert!(!contains_arabic_letters("\u{064E}")); // fatha only
    }

    #[test]
    fn niqqud_free_form_is_a_variant() {
        assert_eq!(hebrew_variants("תּוֹרָה"), vec!["תורה"]);
        // ש is a prefix letter and "לום" has 3 letters, so the rule allows it
        assert_eq!(hebrew_variants("שָׁלוֹם"), vec!["שלום", "לום"]);
        assert_eq!(hebrew_variants("בְּרֵאשִׁית"), vec!["בראשית", "ראשית"]);
        assert_eq!(
            hebrew_variants("\u{FB2A}\u{05B8}\u{05DC}\u{FB4B}\u{05DD}"),
            vec!["שלום", "לום"]
        );
    }

    #[test]
    fn prefix_variants() {
        assert_eq!(hebrew_variants("והספר"), vec!["הספר", "ספר"]);
        assert_eq!(hebrew_variants("בספר"), vec!["ספר"]);
        assert_eq!(hebrew_variants("לספר"), vec!["ספר"]);
        assert_eq!(hebrew_variants("בשבת"), vec!["שבת"]);
    }

    #[test]
    fn prefix_variants_from_niqqud_free_form() {
        assert_eq!(hebrew_variants("וְהַסֵּפֶר"), vec!["והספר", "הספר", "ספר"]);
    }

    #[test]
    fn at_most_three_prefix_letters() {
        // ו ש ב ה are all prefix letters, but only up to three are stripped
        assert_eq!(hebrew_variants("ושבהספר"), vec!["שבהספר", "בהספר", "הספר"]);
    }

    #[test]
    fn stem_must_have_three_letters() {
        assert!(hebrew_variants("משה").is_empty());
        assert!(hebrew_variants("שבת").is_empty());
        assert!(hebrew_variants("בו").is_empty());
        assert!(hebrew_variants("ו").is_empty());
        assert_eq!(hebrew_variants("ומשה"), vec!["משה"]);
    }

    #[test]
    fn words_starting_with_real_letters() {
        // the rule can't tell a prefix from a root letter; that's expected
        assert_eq!(hebrew_variants("ברכות"), vec!["רכות"]);
        assert_eq!(hebrew_variants("הגדה"), vec!["גדה"]);
        // stops at the first letter that isn't a prefix letter
        assert!(hebrew_variants("תורה").is_empty());
        assert_eq!(hebrew_variants("בתורה"), vec!["תורה"]);
    }

    #[test]
    fn deduplicates_variants() {
        assert_eq!(hebrew_variants("בספר לספר מספר"), vec!["ספר"]);
        assert_eq!(hebrew_variants("תּוֹרָה תּוֹרָה"), vec!["תורה"]);
    }

    #[test]
    fn skips_variants_already_in_text() {
        assert_eq!(hebrew_variants("ספר בספר"), Vec::<String>::new());
        assert_eq!(hebrew_variants("תּוֹרָה תורה"), Vec::<String>::new());
        assert_eq!(hebrew_variants("והספר הספר"), vec!["ספר"]);
    }

    #[test]
    fn compares_with_words_as_written() {
        // "שלום" isn't written without niqqud here, so it must be a variant
        assert!(hebrew_variants("שָׁלוֹם עולם").contains(&"שלום".to_string()));
        // here it is already written as is
        assert!(!hebrew_variants("שלום שָׁלוֹם").contains(&"שלום".to_string()));
        assert!(!hebrew_variants("שָׁלוֹם שלום").contains(&"שלום".to_string()));
    }

    #[test]
    fn mixed_hebrew_and_english() {
        assert_eq!(
            hebrew_variants("Welcome to בית־הספר! Read the בספר, 3בשבת"),
            vec!["ספר", "שבת"]
        );
        assert_eq!(hebrew_variants("Only English words"), Vec::<String>::new());
    }

    #[test]
    fn maqaf_geresh_and_quotes_split_words() {
        assert_eq!(
            hebrew_variants("בֵּית\u{05BE}הַסֵּפֶר"),
            vec!["בית", "הספר", "ספר"]
        );
        assert_eq!(hebrew_variants("\"בספר\""), vec!["ספר"]);
        assert_eq!(hebrew_variants("צ׳בספר"), vec!["ספר"]);
        assert_eq!(hebrew_variants("צה״ל"), Vec::<String>::new());
    }

    #[test]
    fn empty_input() {
        assert!(hebrew_variants("").is_empty());
        assert_eq!(content_he_variants(""), "");
        assert_eq!(content_he_variants("hello"), "");
    }

    #[test]
    fn content_variants_are_space_joined() {
        assert_eq!(content_he_variants("והספר בשבת"), "הספר ספר שבת");
    }
}
