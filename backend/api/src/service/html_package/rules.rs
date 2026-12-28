//! The fixed rules: what a package may never contain, whatever the Safety Prompt says. Those for the
//! source of an activity are about what can be checked and about secrets, because it never runs here.
//!
//! Every problem is a sentence for the person who uploaded the folder.

use std::{collections::HashSet, sync::LazyLock};

use regex::Regex;
use shared::domain::html_package::{
    file_type, FileClass, HtmlPackageFile, ENTRY_FILE, MAX_PATH_BYTES,
};
use shared::domain::limits::LimitName;

use crate::db::{html_package::PackageKind, limits::Limits};

/// Most problems told at once
const MAX_PROBLEMS: usize = 5;

/// WebRTC is the one way out that no browser rule closes everywhere, so its name alone is refused.
const WEBRTC: &[u8] = b"RTCPeerConnection";

fn contains(bytes: &[u8], word: &[u8]) -> bool {
    bytes.windows(word.len()).any(|part| part == word)
}

const MB: u64 = 1024 * 1024;

/// How much a package can hold, which admins set.
#[derive(Clone, Copy, Debug)]
pub struct Room {
    /// Most files
    pub files: usize,
    /// Largest file
    pub file_mb: u64,
    /// All files together
    pub package_mb: u64,
    /// The code and text in it
    pub text_mb: u64,
}

impl Room {
    /// The most bytes in one file
    pub const fn file_bytes(&self) -> u64 {
        self.file_mb * MB
    }

    /// The most bytes in all files together
    pub const fn package_bytes(&self) -> u64 {
        self.package_mb * MB
    }

    const fn text_bytes(&self) -> u64 {
        self.text_mb * MB
    }

    fn too_much_text(&self) -> String {
        format!(
            "There is too much code and text to check. The most is {} MB.",
            self.text_mb
        )
    }
}

/// By the limits that nobody changed
impl Default for Room {
    fn default() -> Self {
        Self::from(&Limits::default())
    }
}

impl From<&Limits> for Room {
    fn from(limits: &Limits) -> Self {
        let mb = |name| u64::from(limits.most(name));
        Self {
            files: limits.count(LimitName::PackageFiles),
            file_mb: mb(LimitName::PackageFileMb),
            package_mb: mb(LimitName::PackageMb),
            text_mb: mb(LimitName::PackageTextMb),
        }
    }
}

/// A source can have files such as `.gitignore`, which no activity has a use for.
fn is_safe_path(path: &str, kind: PackageKind) -> bool {
    let is_hidden = |part: &str| match kind {
        PackageKind::Activity => part.starts_with('.'),
        PackageKind::Source => part.trim_matches('.').is_empty(),
    };
    path.len() <= MAX_PATH_BYTES
        && !path.chars().any(|c| {
            c.is_control() || matches!(c, '\\' | '%' | '?' | '#' | '"' | '<' | '>' | '\u{fffd}')
        })
        && path
            .split('/')
            .all(|part| !part.is_empty() && !is_hidden(part) && part.trim() == part)
}

/// Types that a source can't have, whatever is in the file, and why.
const REFUSED_IN_SOURCE: &[(&[&str], &str)] = &[
    (
        &[
            "zip", "7z", "rar", "tar", "gz", "tgz", "bz2", "xz", "zst", "jar", "iso", "dmg",
        ],
        "is a packed file, which can't be looked into. Put in what is inside it instead.",
    ),
    (
        &[
            "exe", "msi", "dll", "so", "dylib", "com", "scr", "app", "apk", "ipa", "deb", "rpm",
            "class", "pyc", "node",
        ],
        "is a program. A source can't have those.",
    ),
    (
        &["mp4", "mov", "webm", "avi", "mkv", "m4v"],
        "is a video, which can't be checked. Leave it out.",
    ),
    (
        &[
            "doc", "docx", "pdf", "rtf", "odt", "pages", "ppt", "pptx", "key", "xls", "xlsx",
        ],
        "is a document that can't be read here. Save its text as a .txt or .md file.",
    ),
];

/// What usually holds passwords. An example of one doesn't.
fn is_env_file(path: &str) -> bool {
    let name = path.rsplit('/').next().unwrap_or("").to_ascii_lowercase();
    name == ".env"
        || (name.starts_with(".env.")
            && ![".example", ".sample", ".template"]
                .iter()
                .any(|end| name.ends_with(end)))
}

fn source_problem(path: &str) -> Option<String> {
    if is_env_file(path) {
        return Some(format!(
            "“{path}” usually holds passwords and keys. Leave it out."
        ));
    }
    let extension = path.rsplit_once('.')?.1.to_ascii_lowercase();
    REFUSED_IN_SOURCE
        .iter()
        .find(|(extensions, _)| extensions.contains(&extension.as_str()))
        .map(|(_, why)| format!("“{path}” {why}"))
}

/// Whether it is a file of code or text.
pub fn is_text(path: &str) -> bool {
    matches!(file_type(path), Some((_, FileClass::Text)))
}

/// What the list of files already shows.
pub fn check_list(files: &[HtmlPackageFile], kind: PackageKind, room: &Room) -> Vec<String> {
    let mut problems = Vec::new();
    if files.len() > room.files {
        return vec![format!(
            "The folder has {} files. The most is {}.",
            files.len(),
            room.files
        )];
    }
    if files.is_empty() {
        return vec!["The folder is empty.".to_owned()];
    }
    let is_source = kind == PackageKind::Source;
    if !is_source && !files.iter().any(|file| file.path == ENTRY_FILE) {
        problems.push(format!(
            "The folder needs a page called {ENTRY_FILE} at the top, not inside another folder. That's where the activity starts."
        ));
    }
    let mut seen = HashSet::new();
    let mut text = 0;
    for HtmlPackageFile { path, size } in files {
        if !is_safe_path(path, kind) {
            problems.push(format!(
                "The name “{path}” can't be used. Use shorter names, without characters such as % ? # or a dot at the start."
            ));
            continue;
        }
        if !seen.insert(path) {
            problems.push(format!("The file “{path}” is in the list twice."));
        }
        match file_type(path) {
            // Its contents say whether it is text
            None if is_source => problems.extend(source_problem(path)),
            None => problems.push(format!("“{path}” is a type of file that isn't allowed.")),
            Some((_, FileClass::Text)) => text += size,
            Some(_) => {}
        }
        if *size > room.file_bytes() {
            problems.push(format!(
                "“{path}” is too large. The most for one file is {} MB.",
                room.file_mb
            ));
        }
    }
    if files.iter().map(|file| file.size).sum::<u64>() > room.package_bytes() {
        problems.push(format!(
            "The folder is too large. The most is {} MB.",
            room.package_mb
        ));
    }
    if text > room.text_bytes() {
        problems.push(room.too_much_text());
    }
    problems.truncate(MAX_PROBLEMS);
    problems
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

/// Keys and passwords that have a form of their own.
static SECRET: LazyLock<Option<Regex>> = LazyLock::new(|| {
    Regex::new(
        r"(?x)
        -----BEGIN\ (?:[A-Z]+\ )*PRIVATE\ KEY-----
        | \b(?:AKIA|ASIA)[0-9A-Z]{16}\b
        | \bsk-(?:ant|proj|live)-[A-Za-z0-9_-]{20,}
        | \b[sr]k_live_[A-Za-z0-9]{16,}
        | \bgh[pousr]_[A-Za-z0-9]{36,}
        | \bgithub_pat_[A-Za-z0-9_]{36,}
        | \bglpat-[A-Za-z0-9_-]{20,}
        | \bxox[abprs]-[A-Za-z0-9-]{20,}
        | \bAIza[A-Za-z0-9_-]{35}",
    )
    .ok()
});

/// Text that people don't see and an AI reads: letters made for hiding, text that shows in another
/// order than it has, or long rows of letters without width.
fn has_hidden_text(text: &str) -> bool {
    const LONGEST_ROW: usize = 8;
    let mut row = 0;
    let mut before = ' ';
    for letter in text.chars() {
        match letter {
            // The flags of England, Scotland and Wales are written with these.
            '\u{e0000}'..='\u{e007f}' => {
                if !matches!(before, '\u{1f3f4}' | '\u{e0000}'..='\u{e007f}') {
                    return true;
                }
                row += 1;
            }
            '\u{202d}' | '\u{202e}' => return true,
            '\u{200b}'..='\u{200d}' | '\u{2060}'..='\u{2064}' | '\u{feff}' => row += 1,
            _ => row = 0,
        }
        if row >= LONGEST_ROW {
            return true;
        }
        before = letter;
    }
    false
}

/// How programs and packed files begin, whatever their name says. The last four are for macOS.
const REFUSED_STARTS: &[&[u8]] = &[
    b"MZ",
    b"\x7fELF",
    b"PK\x03\x04",
    b"\x1f\x8b",
    b"Rar!",
    b"7z\xbc\xaf",
    b"\xcf\xfa\xed\xfe",
    b"\xce\xfa\xed\xfe",
    b"\xca\xfe\xba\xbe",
    b"\xfe\xed\xfa",
];

/// What the files of a source show, or else their contents. Anything can be in it that can be read,
/// looked at, or is of a type that an activity can have too.
pub fn check_source(files: Vec<(String, Vec<u8>)>, room: &Room) -> Result<Contents, Vec<String>> {
    let mut problems = Vec::new();
    let mut contents = Contents::default();
    for (path, bytes) in files {
        // Text in disguise is read like any other
        let bytes = match String::from_utf8(bytes) {
            Ok(text) => {
                if SECRET.as_ref().is_none_or(|secret| secret.is_match(&text)) {
                    problems.push(format!(
                        "“{path}” seems to have a secret key or password in it. Take it out, and make a new key, as this one may have been seen."
                    ));
                } else if has_hidden_text(&text) {
                    problems.push(format!(
                        "“{path}” has hidden letters, which people don't see and an AI reads. Take them out."
                    ));
                }
                contents.texts.push((path, text));
                continue;
            }
            Err(err) => err.into_bytes(),
        };
        if REFUSED_STARTS.iter().any(|start| bytes.starts_with(start)) {
            problems.push(format!(
                "“{path}” is a program or a packed file, whatever its name says. Leave it out."
            ));
            continue;
        }
        match file_type(&path).map(|(_, class)| class) {
            Some(FileClass::Image) => contents.images.push(path),
            Some(FileClass::Audio | FileClass::Data) => contents.unread.push(path),
            Some(FileClass::Text) => {
                problems.push(format!("“{path}” can't be read as text. Save it as UTF-8."))
            }
            None => problems.push(format!(
                "“{path}” is a type of file that can't be checked. Leave it out."
            )),
        }
    }
    let text: usize = contents.texts.iter().map(|(_, text)| text.len()).sum();
    if text as u64 > room.text_bytes() {
        problems.push(room.too_much_text());
    }
    problems.truncate(MAX_PROBLEMS);
    if problems.is_empty() {
        Ok(contents)
    } else {
        Err(problems)
    }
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
pub fn check_contents(files: Vec<(String, Vec<u8>)>, room: &Room) -> Result<Contents, Vec<String>> {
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
    if text as u64 > room.text_bytes() {
        problems.push(room.too_much_text());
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
        assert!(check_list(
            &list(&["index.html", "js/main.js", "תמונה 1.png"]),
            PackageKind::Activity,
            &Room::default()
        )
        .is_empty());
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
            let problems = check_list(&list(paths), PackageKind::Activity, &Room::default());
            assert_eq!(problems.len(), 1, "{paths:?}: {problems:?}");
            assert!(problems[0].contains(said), "{problems:?}");
        }
    }

    #[test]
    fn sizes() {
        let mut files = list(&[
            "index.html",
            "a.wasm",
            "b.wasm",
            "c.wasm",
            "d.wasm",
            "e.wasm",
            "f.wasm",
            "code.js",
        ]);
        let room = Room::default();
        files[1].size = room.file_bytes();
        assert!(check_list(&files, PackageKind::Activity, &room).is_empty());
        files[1].size += 1;
        assert!(check_list(&files, PackageKind::Activity, &room)[0].contains("one file"));
        for file in &mut files[1..7] {
            file.size = room.file_bytes();
        }
        assert!(check_list(&files, PackageKind::Activity, &room)[0].contains("too large"));
        files[7].size = room.text_bytes();
        assert!(check_list(&files, PackageKind::Activity, &room)[1].contains("too much code"));
        assert!(check_list(
            &list(&vec!["index.html"; room.files + 1]),
            PackageKind::Activity,
            &room
        )[0]
        .contains("501 files"));
        // Admins can change all of it.
        let room = Room { files: 7, ..room };
        assert!(check_list(&files, PackageKind::Activity, &room)[0].contains("The most is 7."));
    }

    #[test]
    fn a_source_can_have_almost_anything() {
        let good = [
            "PROMPT.md",
            "LICENSE",
            ".claude/rules.md",
            "src/a.tsx",
            ".env.example",
        ];
        assert!(check_list(&list(&good), PackageKind::Source, &Room::default()).is_empty());
        for (path, said) in [
            ("a/../b", "can't be used"),
            ("./a", "can't be used"),
            ("a/.../b", "can't be used"),
            (".env", "passwords"),
            ("server/.env.local", "passwords"),
            ("old.zip", "packed file"),
            ("run.exe", "a program"),
            ("Guide.DOCX", "Save its text"),
        ] {
            let problems = check_list(&list(&[path]), PackageKind::Source, &Room::default());
            assert_eq!(problems.len(), 1, "{path}");
            assert!(problems[0].contains(said), "{problems:?}");
        }
        assert!(check_list(&[], PackageKind::Source, &Room::default())[0].contains("empty"));
    }

    #[test]
    fn a_source_is_read_or_refused() {
        let source = |path: &str, bytes: &[u8]| {
            check_source(vec![(path.to_owned(), bytes.to_vec())], &Room::default())
        };
        let rtc = b"import x from 'https://cdn.test/x.js'; new RTCPeerConnection()";
        assert_eq!(source("src/a.tsx", rtc).unwrap().texts.len(), 1);
        assert_eq!(source("a.png", b"read me").unwrap().texts.len(), 1);
        assert_eq!(source("a.png", &[0x89, 0xff]).unwrap().images, ["a.png"]);
        assert_eq!(source("a.wasm", &[0xff]).unwrap().unread, ["a.wasm"]);
        for (path, bytes, said) in [
            ("data", &[0xff][..], "can't be checked"),
            ("a.wasm", b"MZ\x90\xff", "a program"),
            ("a.md", &[0xff, 0xfe], "UTF-8"),
            ("a.md", b"-----BEGIN RSA PRIVATE KEY-----", "secret"),
            ("a.js", b"const k = 'AKIAABCDEFGHIJKLMNOP'", "secret"),
            ("a.md", "Hi\u{e0049}\u{e0067}".as_bytes(), "hidden"),
            ("a.md", "a\u{202e}b".as_bytes(), "hidden"),
            ("a.md", "\u{200b}\u{200c}".repeat(4).as_bytes(), "hidden"),
        ] {
            let problems = source(path, bytes).unwrap_err();
            assert!(problems[0].contains(said), "{problems:?}");
        }
        let normal = "שלום \u{200f}(\u{202b}א\u{202c}) 👨\u{200d}👩\u{200d}👧 \u{1f3f4}\u{e0067}\u{e0062}\u{e0065}\u{e006e}\u{e0067}\u{e007f}";
        assert!(source("a.md", normal.as_bytes()).is_ok());
    }

    fn contents(path: &str, text: &str) -> Result<Contents, Vec<String>> {
        check_contents(
            vec![(path.to_owned(), text.as_bytes().to_vec())],
            &Room::default(),
        )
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
        let found = check_contents(
            vec![
                ("index.html".to_owned(), b"<p>hi".to_vec()),
                ("a.png".to_owned(), vec![0x89, 0xff]),
                ("a.wasm".to_owned(), vec![0, 0x61, 0xff]),
                ("hidden.bin".to_owned(), b"alert(1)".to_vec()),
            ],
            &Room::default(),
        )
        .unwrap();
        let texts: Vec<_> = found.texts.iter().map(|(path, _)| path.as_str()).collect();
        assert_eq!(texts, ["index.html", "hidden.bin"]);
        assert_eq!(found.images, ["a.png"]);
        assert_eq!(found.unread, ["a.wasm"]);
        assert!(check_contents(vec![("a.js".to_owned(), vec![0xff])], &Room::default()).is_err());
    }
}
