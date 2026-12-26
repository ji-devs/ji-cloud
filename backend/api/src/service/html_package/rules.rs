//! The fixed rules: what a package may never contain, whatever the Safety Prompt says.
//!
//! Every problem is a sentence for the person who uploaded the folder.

use std::{collections::HashSet, sync::LazyLock};

use regex::Regex;
use shared::domain::html_package::{
    file_type, FileClass, HtmlPackageFile, ENTRY_FILE, MAX_FILES, MAX_FILE_BYTES,
    MAX_PACKAGE_BYTES, MAX_PATH_BYTES, MAX_TEXT_BYTES,
};

/// Most problems told at once
const MAX_PROBLEMS: usize = 5;

/// WebRTC is the one way out that no browser rule closes everywhere, so its name alone is refused.
const WEBRTC: &[u8] = b"RTCPeerConnection";

fn contains(bytes: &[u8], word: &[u8]) -> bool {
    bytes.windows(word.len()).any(|part| part == word)
}

const MB: u64 = 1024 * 1024;

fn is_safe_path(path: &str) -> bool {
    path.len() <= MAX_PATH_BYTES
        && !path.chars().any(|c| {
            c.is_control() || matches!(c, '\\' | '%' | '?' | '#' | '"' | '<' | '>' | '\u{fffd}')
        })
        && path
            .split('/')
            .all(|part| !part.is_empty() && !part.starts_with('.') && part.trim() == part)
}

/// What the list of files already shows.
pub fn check_list(files: &[HtmlPackageFile]) -> Vec<String> {
    let mut problems = Vec::new();
    if files.len() > MAX_FILES {
        return vec![format!(
            "The folder has {} files. The most is {MAX_FILES}.",
            files.len()
        )];
    }
    if !files.iter().any(|file| file.path == ENTRY_FILE) {
        problems.push(format!(
            "The folder needs a page called {ENTRY_FILE} at the top, not inside another folder. That's where the activity starts."
        ));
    }
    let mut seen = HashSet::new();
    let mut text = 0;
    for HtmlPackageFile { path, size } in files {
        if !is_safe_path(path) {
            problems.push(format!(
                "The name “{path}” can't be used. Use shorter names, without characters such as % ? # or a dot at the start."
            ));
            continue;
        }
        if !seen.insert(path) {
            problems.push(format!("The file “{path}” is in the list twice."));
        }
        match file_type(path) {
            None => problems.push(format!("“{path}” is a type of file that isn't allowed.")),
            Some((_, FileClass::Text)) => text += size,
            Some(_) => {}
        }
        if *size > MAX_FILE_BYTES {
            problems.push(format!(
                "“{path}” is too large. The most for one file is {} MB.",
                MAX_FILE_BYTES / MB
            ));
        }
    }
    if files.iter().map(|file| file.size).sum::<u64>() > MAX_PACKAGE_BYTES {
        problems.push(format!(
            "The folder is too large. The most is {} MB.",
            MAX_PACKAGE_BYTES / MB
        ));
    }
    if text > MAX_TEXT_BYTES {
        problems.push(too_much_text());
    }
    problems.truncate(MAX_PROBLEMS);
    problems
}

fn too_much_text() -> String {
    format!(
        "There is too much code and text to check. The most is {} MB.",
        MAX_TEXT_BYTES / MB
    )
}

/// A page's own tags that would load from the internet. The browser stops them too, but then the
/// activity is missing something and nobody knows why.
static OUTSIDE_IN_HTML: LazyLock<Option<Regex>> = LazyLock::new(|| {
    Regex::new(
        r#"(?is)<(?:script|img|iframe|frame|audio|video|source|track|embed|object|link)\b[^>]*?\s(?:src|href|data)\s*=\s*["']?\s*((?:https?:)?//[^\s"'>]+)"#,
    )
    .ok()
});
/// Links that load nothing by themselves
static HARMLESS_LINK: LazyLock<Option<Regex>> = LazyLock::new(|| {
    Regex::new(
        r#"(?is)^<link\b[^>]*?\srel\s*=\s*["']?(?:canonical|author|license|help|alternate|me)\b"#,
    )
    .ok()
});
static OUTSIDE_IN_CSS: LazyLock<Option<Regex>> = LazyLock::new(|| {
    Regex::new(r#"(?is)(?:@import\s+["']|\burl\(\s*["']?)\s*((?:https?:)?//[^\s"')]+)"#).ok()
});

fn outside_address(path: &str, text: &str) -> Option<String> {
    let extension = path.rsplit('.').next().unwrap_or("").to_ascii_lowercase();
    let is_html = matches!(extension.as_str(), "html" | "htm");
    if is_html {
        let harmless = |tag: &str| {
            HARMLESS_LINK
                .as_ref()
                .is_some_and(|harmless| harmless.is_match(tag))
        };
        let found = OUTSIDE_IN_HTML
            .as_ref()?
            .captures_iter(text)
            .find(|found| !harmless(&found[0]));
        if let Some(found) = found {
            return Some(found[1].to_owned());
        }
    }
    if is_html || extension == "css" {
        return OUTSIDE_IN_CSS
            .as_ref()?
            .captures(text)
            .map(|found| found[1].to_owned());
    }
    None
}

/// The files, sorted for the review.
#[derive(Debug, Default)]
pub struct Contents {
    /// Everything that can be read: path and text
    pub texts: Vec<(String, String)>,
    /// Paths of the pictures
    pub images: Vec<String>,
    /// Paths of what can neither be read nor seen
    pub unread: Vec<String>,
}

/// What the files themselves show, or else their contents.
pub fn check_contents(files: Vec<(String, Vec<u8>)>) -> Result<Contents, Vec<String>> {
    let mut problems = Vec::new();
    let mut contents = Contents::default();
    for (path, bytes) in files {
        if contains(&bytes, WEBRTC) {
            problems.push(format!(
                "“{path}” has code for live connections between computers (WebRTC), which isn't allowed. If it comes from a game engine, export the game again without it."
            ));
            continue;
        }
        let class = file_type(&path).map(|(_, class)| class);
        match class {
            Some(FileClass::Image) => contents.images.push(path),
            Some(FileClass::Text) => match String::from_utf8(bytes) {
                Ok(text) => {
                    if let Some(address) = outside_address(&path, &text) {
                        let address: String = address.chars().take(120).collect();
                        problems.push(format!(
                            "“{path}” loads {address} from the internet. Save that file in the folder and use it from there."
                        ));
                    }
                    contents.texts.push((path, text));
                }
                Err(_) => problems.push(format!("“{path}” can't be read as text.")),
            },
            // Text in disguise is read like any other
            Some(FileClass::Audio | FileClass::Data) => match String::from_utf8(bytes) {
                Ok(text) if !text.is_empty() => contents.texts.push((path, text)),
                _ => contents.unread.push(path),
            },
            None => problems.push(format!("“{path}” is a type of file that isn't allowed.")),
        }
    }
    let text: usize = contents.texts.iter().map(|(_, text)| text.len()).sum();
    if text as u64 > MAX_TEXT_BYTES {
        problems.push(too_much_text());
    }
    problems.truncate(MAX_PROBLEMS);
    if problems.is_empty() {
        Ok(contents)
    } else {
        Err(problems)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn list(paths: &[&str]) -> Vec<HtmlPackageFile> {
        paths
            .iter()
            .map(|path| HtmlPackageFile {
                path: (*path).to_owned(),
                size: 10,
            })
            .collect()
    }

    /// The package server and the test browser have the list of file types too.
    #[test]
    fn the_functions_know_the_same_file_types() {
        let theirs = include_str!("../../../../html-packages/file-types.json");
        let theirs: std::collections::BTreeMap<String, String> =
            serde_json::from_str(theirs).unwrap();
        let ours = shared::domain::html_package::FILE_TYPES
            .iter()
            .map(|(extension, content_type, _)| {
                ((*extension).to_owned(), (*content_type).to_owned())
            })
            .collect();
        assert_eq!(theirs, ours);
    }

    #[test]
    fn lists() {
        assert!(check_list(&list(&["index.html", "js/main.js", "תמונה 1.png"])).is_empty());
        for (paths, said) in [
            (&["game/index.html"][..], "at the top"),
            (&["index.html", "../a.js"], "can't be used"),
            (&["index.html", "/a.js"], "can't be used"),
            (&["index.html", "a//b.js"], "can't be used"),
            (&["index.html", ".git/a.js"], "can't be used"),
            (&["index.html", "a%2f.js"], "can't be used"),
            (&["index.html", "a.js", "a.js"], "twice"),
            (&["index.html", "film.mp4"], "isn't allowed"),
        ] {
            let problems = check_list(&list(paths));
            assert_eq!(problems.len(), 1, "{paths:?}: {problems:?}");
            assert!(problems[0].contains(said), "{problems:?}");
        }
    }

    #[test]
    fn sizes() {
        let mut files = list(&["index.html", "a.wasm", "b.wasm", "c.wasm", "code.js"]);
        files[1].size = MAX_FILE_BYTES;
        assert!(check_list(&files).is_empty());
        files[1].size += 1;
        assert!(check_list(&files)[0].contains("one file"));
        for file in &mut files[1..4] {
            file.size = MAX_FILE_BYTES;
        }
        assert!(check_list(&files)[0].contains("too large"));
        files[4].size = MAX_TEXT_BYTES;
        assert!(check_list(&files)[1].contains("too much code"));
        assert!(check_list(&list(&vec!["index.html"; MAX_FILES + 1]))[0].contains("501 files"));
    }

    fn contents(path: &str, text: &str) -> Result<Contents, Vec<String>> {
        check_contents(vec![(path.to_owned(), text.as_bytes().to_vec())])
    }

    #[test]
    fn webrtc_is_refused_in_any_file() {
        for path in ["a.js", "a.wasm", "a.png"] {
            let problems = contents(path, "new webkitRTCPeerConnection()").unwrap_err();
            assert!(problems[0].contains("WebRTC"));
        }
    }

    #[test]
    fn loading_from_the_internet_is_refused() {
        for (path, text) in [
            ("a.html", r#"<script src="https://cdn.test/x.js"></script>"#),
            ("a.html", "<img alt=x src=//cdn.test/x.png>"),
            (
                "a.html",
                r#"<link rel="stylesheet" href='http://fonts.test/css'>"#,
            ),
            (
                "a.html",
                "<style>body{background:url(https://a.test/b)}</style>",
            ),
            ("a.css", "@import 'https://a.test/b.css';"),
        ] {
            assert!(
                contents(path, text).unwrap_err()[0].contains("from the internet"),
                "{text}"
            );
        }
        for (path, text) in [
            ("a.html", r#"<script src="js/x.js"></script>"#),
            ("a.html", r#"<link rel="canonical" href="https://a.test/">"#),
            (
                "a.html",
                r#"<svg xmlns="http://www.w3.org/2000/svg"></svg><a href="https://a.test">x</a>"#,
            ),
            ("a.js", "// see https://a.test/licence"),
            ("a.css", "a{background:url(data:image/png;base64,AA//BB)}"),
        ] {
            assert!(contents(path, text).is_ok(), "{text}");
        }
    }

    #[test]
    fn files_are_sorted_by_what_can_be_done_with_them() {
        let found = check_contents(vec![
            ("index.html".to_owned(), b"<p>hi".to_vec()),
            ("a.png".to_owned(), vec![0x89, 0xff]),
            ("a.wasm".to_owned(), vec![0, 0x61, 0xff]),
            ("hidden.bin".to_owned(), b"alert(1)".to_vec()),
        ])
        .unwrap();
        let texts: Vec<_> = found.texts.iter().map(|(path, _)| path.as_str()).collect();
        assert_eq!(texts, ["index.html", "hidden.bin"]);
        assert_eq!(found.images, ["a.png"]);
        assert_eq!(found.unread, ["a.wasm"]);
        assert!(check_contents(vec![("a.js".to_owned(), vec![0xff])]).is_err());
    }
}
