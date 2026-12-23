//! Turns the text of a teacher's word list into clean words or pairs of words.

use std::collections::HashSet;

/// Decodes the encodings that text editors and spreadsheets save as. Returns `None` if the file
/// isn't text. `legacy_decode` handles files which aren't unicode (e.g. old Hebrew Windows files).
pub fn decode(bytes: &[u8], legacy_decode: impl Fn(&[u8]) -> Option<String>) -> Option<String> {
    let utf16 = |bytes: &[u8], read: fn([u8; 2]) -> u16| {
        let units: Vec<u16> = bytes
            .chunks_exact(2)
            .map(|pair| read([pair[0], pair[1]]))
            .collect();
        String::from_utf16(&units).ok()
    };

    let text = match bytes {
        [0xFF, 0xFE, rest @ ..] => utf16(rest, u16::from_le_bytes),
        [0xFE, 0xFF, rest @ ..] => utf16(rest, u16::from_be_bytes),
        _ => match std::str::from_utf8(bytes) {
            Ok(text) => Some(text.to_string()),
            // Word, Excel, images, etc. contain NUL bytes, text doesn't
            Err(_) if bytes.contains(&0) => None,
            Err(_) => legacy_decode(bytes),
        },
    }?;

    (!text.contains('\0')).then_some(text)
}

/// Extracts the words: one per line or per comma/semicolon/tab separated item, cleaned up and
/// without exact duplicates.
pub fn parse_words(text: &str) -> Vec<String> {
    let mut seen = HashSet::new();

    split_rows(text, &[',', ';', '\t'])
        .iter()
        .flatten()
        .map(|item| clean_word(item))
        .filter(|word| !word.is_empty() && seen.insert(word.clone()))
        .collect()
}

#[derive(Debug, Default, PartialEq, Eq)]
pub struct Pairs {
    /// One side is empty if the line had a single item
    pub pairs: Vec<(String, String)>,
    /// Whether there were lines with more than two items, of which only the first two are used
    pub had_extra: bool,
}

/// Extracts one pair per line, cleaned up and without exact duplicates.
///
/// Tabs always separate the two sides. Other separators (`,`, `;`, ` - ` and `=`) are also part of
/// normal sentences, so they're only used if `tabs_only` isn't set.
pub fn parse_pairs(text: &str, tabs_only: bool) -> Pairs {
    let separator = if tabs_only || text.contains('\t') {
        '\t'
    } else if text.contains(',') {
        ','
    } else {
        ';'
    };

    let mut seen = HashSet::new();
    let mut result = Pairs::default();

    for mut row in split_rows(text, &[separator]) {
        if let ([item], false) = (row.as_slice(), tabs_only) {
            let sides = [" - ", " – ", " — ", "="]
                .iter()
                // A bullet isn't a separator
                .find_map(|separator| item.trim_start().split_once(separator))
                .filter(|(left, _)| !left.trim().is_empty());

            if let Some((left, right)) = sides {
                row = vec![left.to_string(), right.to_string()];
            }
        }

        let is_filled = |item: &String| !clean_spaces(item).is_empty();

        // A column with row numbers
        if row.iter().filter(|item| is_filled(item)).count() > 2
            && clean_spaces(&row[0]).chars().all(|c| c.is_ascii_digit())
        {
            row.remove(0);
        }

        let mut items = row.iter();
        let left = items
            .next()
            .map_or_else(String::new, |item| clean_word(item));
        let right = items
            .next()
            .map_or_else(String::new, |item| clean_spaces(item));
        result.had_extra |= items.any(is_filled);

        let pair = (left, right);
        if pair != Default::default() && seen.insert(pair.clone()) {
            result.pairs.push(pair);
        }
    }

    result
}

/// Splits the text into lines, and the lines into items
fn split_rows(text: &str, separators: &[char]) -> Vec<Vec<String>> {
    let is_newline = |c: char| matches!(c, '\n' | '\r' | '\u{2028}' | '\u{2029}');
    let is_end = |c: char| is_newline(c) || separators.contains(&c);

    let mut rows = vec![Vec::new()];
    let mut rest = text;

    loop {
        let trimmed = rest.trim_start_matches([' ', '\u{FEFF}']);

        // Spreadsheets put quotes around items that contain a comma or a quote. A quote anywhere
        // else is part of the word, as in the Hebrew צה"ל.
        let quoted = trimmed
            .strip_prefix('"')
            .and_then(take_quoted)
            .filter(|(_, after)| after.is_empty() || after.starts_with(is_end));

        let (item, after) = quoted.unwrap_or_else(|| {
            let (item, after) = rest.split_at(rest.find(is_end).unwrap_or(rest.len()));
            (item.to_string(), after)
        });

        if let Some(row) = rows.last_mut() {
            row.push(item);
        }

        let mut chars = after.chars();
        match chars.next() {
            Some(end) => {
                if is_newline(end) {
                    rows.push(Vec::new());
                }
                rest = chars.as_str();
            }
            None => return rows,
        }
    }
}

/// Reads up to the closing quote, where `""` is an escaped quote. Returns the item and what
/// follows it.
fn take_quoted(text: &str) -> Option<(String, &str)> {
    let mut item = String::new();
    let mut rest = text;

    loop {
        let idx = rest.find('"')?;
        item.push_str(&rest[..idx]);
        rest = &rest[idx + 1..];

        match rest.strip_prefix('"') {
            Some(after) => {
                item.push('"');
                rest = after;
            }
            None => return Some((item, rest.trim_start_matches(' '))),
        }
    }
}

/// Also removes the bullet or number that the item starts with
fn clean_word(item: &str) -> String {
    clean_spaces(strip_list_marker(&clean_spaces(item)))
}

fn clean_spaces(item: &str) -> String {
    // Invisible characters, mostly text direction marks that come along with Hebrew
    let visible: String = item
        .chars()
        .filter(|c| {
            !matches!(c,
                '\u{200B}' | '\u{200E}' | '\u{200F}' | '\u{202A}'..='\u{202E}'
                | '\u{2060}' | '\u{2066}'..='\u{2069}' | '\u{FEFF}' | '\u{00AD}')
        })
        .map(|c| if c.is_control() { ' ' } else { c })
        .collect();

    visible.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// Removes a leading bullet or number, e.g. `• `, `- `, `1. `, `(2) ` or `א. `
fn strip_list_marker(word: &str) -> &str {
    const BULLETS: [char; 12] = [
        '•', '◦', '▪', '▫', '●', '○', '■', '□', '‣', '·', '☐', '\u{F0B7}',
    ];

    let word = word.trim_start_matches(|c: char| BULLETS.contains(&c) || c.is_whitespace());

    // These can also be part of a word, so they're only a bullet when followed by a space
    if let Some(rest) = word.strip_prefix(['-', '*', '–', '—']) {
        if rest.is_empty() || rest.starts_with(char::is_whitespace) {
            return rest.trim_start();
        }
    }

    let unopened = word.strip_prefix('(').unwrap_or(word);
    let Some(idx) = unopened.find(['.', ')']) else {
        return word;
    };
    let (label, rest) = (&unopened[..idx], &unopened[idx + 1..]);
    let is_dot = unopened[idx..].starts_with('.');
    let spaced = rest.is_empty() || rest.starts_with(char::is_whitespace);

    let is_number = (1..=3).contains(&label.len())
        && label.chars().all(|c| c.is_ascii_digit())
        // Keep decimals such as 3.5
        && !rest.starts_with(|c: char| c.is_ascii_digit());

    let mut chars = label.chars();
    let is_letter = spaced
        && match (chars.next(), chars.next()) {
            (Some('א'..='ת'), None) => true,
            // Not with a dot, that's an initial
            (Some(c), None) => c.is_ascii_alphabetic() && !is_dot,
            _ => false,
        };

    if is_number || is_letter {
        rest.trim_start()
    } else {
        word
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn no_legacy(_: &[u8]) -> Option<String> {
        None
    }

    #[test]
    fn splits_and_trims() {
        assert_eq!(
            parse_words("  sun \r\n\r\nmoon,star ; good   morning\tsky\n"),
            ["sun", "moon", "star", "good morning", "sky"]
        );
        assert!(parse_words(" \n , \n").is_empty());
    }

    #[test]
    fn keeps_hebrew_and_nikud() {
        assert_eq!(
            parse_words("\u{FEFF}\u{200F}שֶׁמֶשׁ\u{200F}\n\u{202B} יָרֵחַ \u{202C}\nבוקר\u{00A0} טוב"),
            ["שֶׁמֶשׁ", "יָרֵחַ", "בוקר טוב"]
        );
    }

    #[test]
    fn removes_list_markers() {
        assert_eq!(
            parse_words(
                "1. sun\n2) moon\n(3) star\n• sky\n- sea\n* sand\nא. ים\nב) חול\na) hat\n4.כלב"
            ),
            ["sun", "moon", "star", "sky", "sea", "sand", "ים", "חול", "hat", "כלב"]
        );
    }

    #[test]
    fn keeps_words_that_look_like_markers() {
        let words = [
            "3.5",
            "10",
            "-ing",
            "J. Smith",
            "Mr. Cohen",
            "ice-cream",
            "ה'",
            "(noun) dog",
        ];
        assert_eq!(parse_words(&words.join("\n")), words);
    }

    #[test]
    fn removes_duplicates_in_order() {
        assert_eq!(parse_words("sun\nmoon\nsun \nSun"), ["sun", "moon", "Sun"]);
    }

    #[test]
    fn handles_quotes() {
        assert_eq!(
            parse_words("\"red, white\",\"צה\"\"ל\"\nצה\"ל\nחז\"ל,\"hi\" there\n\"open"),
            ["red, white", "צה\"ל", "חז\"ל", "\"hi\" there", "\"open"]
        );
    }

    fn pairs(text: &str, tabs_only: bool) -> Vec<(String, String)> {
        parse_pairs(text, tabs_only).pairs
    }

    fn expected(pairs: &[(&str, &str)]) -> Vec<(String, String)> {
        pairs
            .iter()
            .map(|(left, right)| (left.to_string(), right.to_string()))
            .collect()
    }

    #[test]
    fn parses_pairs() {
        let words = expected(&[("apple", "תפוח"), ("good morning", "בוקר טוב")]);

        for text in [
            "\u{FEFF}apple, תפוח\r\n\r\ngood  morning,בוקר טוב \r\n",
            "apple;תפוח\ngood morning;בוקר טוב\napple;תפוח",
            "apple\tתפוח\ngood morning\tבוקר טוב",
            "1. apple - תפוח\n2. good morning – בוקר טוב",
            "- apple - תפוח\n- good morning = בוקר טוב",
            "1,apple,תפוח,\n2,good morning,בוקר טוב,",
            "\"apple\",\"תפוח\"\ngood morning,\"בוקר\nטוב\"",
        ] {
            let parsed = parse_pairs(text, false);
            assert_eq!(parsed.pairs, words, "{text}");
            assert!(!parsed.had_extra, "{text}");
        }
    }

    #[test]
    fn keeps_incomplete_pairs() {
        assert_eq!(
            pairs("apple\nsun,\n,moon\n,\nbear,ב", false),
            expected(&[("apple", ""), ("sun", ""), ("", "moon"), ("bear", "ב")])
        );
    }

    #[test]
    fn reports_extra_items() {
        let parsed = parse_pairs("big,large,huge\nsmall,tiny", false);
        assert_eq!(
            parsed.pairs,
            expected(&[("big", "large"), ("small", "tiny")])
        );
        assert!(parsed.had_extra);
    }

    #[test]
    fn keeps_sentences_when_tabs_only() {
        assert_eq!(
            pairs("Big, round - and hot?\tSun\nNo answer, yet", true),
            expected(&[("Big, round - and hot?", "Sun"), ("No answer, yet", "")])
        );
    }

    #[test]
    fn decodes_files() {
        assert_eq!(decode("שמש".as_bytes(), no_legacy).unwrap(), "שמש");

        let mut utf16 = vec![0xFF, 0xFE];
        utf16.extend("שמש".encode_utf16().flat_map(u16::to_le_bytes));
        assert_eq!(decode(&utf16, no_legacy).unwrap(), "שמש");

        assert_eq!(
            decode(&[0xF9, 0xEE, 0xF9], |_| Some("legacy".into())).unwrap(),
            "legacy"
        );
        assert!(decode(b"PK\x03\x04\0\0\xFF", |_| Some("legacy".into())).is_none());
        assert!(decode(b"PK\0", no_legacy).is_none());
    }
}
