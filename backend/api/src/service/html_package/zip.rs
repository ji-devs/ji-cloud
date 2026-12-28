//! Taking a folder out of a zip, without trusting anything the zip says about itself.
//!
//! - Nothing is written to a disk: the files stay in memory until they go to the storage, and
//!   their names pass the same rules as those of an uploaded folder.
//! - A small zip can hold an enormous file ("zip bomb"). What counts is what comes out, and
//!   unpacking stops at the byte that is too many. A zip inside the zip isn't opened: `.zip`
//!   isn't a type that a folder may have.
//! - The list of files is read one by one, and its length is known first, so that a list of
//!   millions costs nothing.
//!
//! Every problem is a sentence for the person who made the zip.

use std::io::{Cursor, Read, Write};

use shared::domain::html_package::{HtmlPackageFile, ENTRY_FILE};
use zip::{
    read::{Config, ZipReadOptions},
    unstable::read::ZipIterable,
    write::SimpleFileOptions,
    CompressionMethod, ZipWriter,
};

use super::rules::{self, Room};
use crate::db::html_package::PackageKind;

/// Folders are in the list too, and so is what macOS adds
const ENTRIES_PER_FILE: usize = 4;
/// With the [`TOOL_FOLDERS`] of a source, which are passed over without unpacking them
const MAX_ENTRIES_WITH_TOOLS: usize = 50_000;

/// Folders of a project that a tool fills by itself, and that would only be in the way in a source
const TOOL_FOLDERS: &[&str] = &["node_modules", ".git"];

/// Files that computers and tools add by themselves
fn is_clutter(path: &str, kind: PackageKind) -> bool {
    path.starts_with("__MACOSX/")
        || (kind == PackageKind::Source && path.split('/').any(|part| TOOL_FOLDERS.contains(&part)))
        || matches!(
            path.rsplit('/').next(),
            Some(".DS_Store" | "Thumbs.db" | "desktop.ini")
        )
}

fn problem<T>(text: impl Into<String>) -> Result<T, Vec<String>> {
    Err(vec![text.into()])
}

/// The files in the zip, or what is wrong with it.
pub fn unpack(
    zip: &[u8],
    kind: PackageKind,
    room: &Room,
) -> Result<Vec<(String, Vec<u8>)>, Vec<String>> {
    let broken = |err| {
        log::info!("a zip can't be read: {err}");
        vec!["The zip can't be read. Make it again as a normal zip file.".to_owned()]
    };
    let mut archive = ZipIterable::try_new(Cursor::new(zip), Config::default())
        .map_err(broken)?
        .enforce_header_consistency(true);
    let most_files = room.files;
    let most_that_count = ENTRIES_PER_FILE * most_files;
    let most_entries = match kind {
        PackageKind::Activity => most_that_count,
        PackageKind::Source => MAX_ENTRIES_WITH_TOOLS,
    };
    if archive.len() > most_entries {
        let hint = match kind {
            PackageKind::Activity => "",
            PackageKind::Source => " Leave out folders that a tool fills, such as node_modules.",
        };
        return problem(format!(
            "The zip has {} files and folders in it, which is too many. The most is {most_files} files.{hint}",
            archive.len()
        ));
    }

    let mut files = Vec::new();
    let mut count = 0;
    let mut left = room.package_bytes();
    let mut entries = archive
        .files_with_cloned_reader(ZipReadOptions::new())
        .map_err(broken)?;
    while let Some(entry) = entries.next() {
        let mut entry = entry.map_err(|err| {
            log::info!("a file in a zip can't be read: {err}");
            vec![
                "A file in the zip can't be read. Make a normal zip, without a password."
                    .to_owned(),
            ]
        })?;
        let Ok(path) = std::str::from_utf8(entry.name_raw()).map(str::to_owned) else {
            return problem("A file's name in the zip can't be read. Use plain letters.");
        };
        if is_clutter(&path, kind) {
            continue;
        }
        count += 1;
        if count > most_that_count {
            return problem(format!(
                "The zip has too many files in it. The most is {most_files} files."
            ));
        }
        if entry.is_dir() {
            continue;
        }
        if entry.is_symlink() {
            return problem(format!(
                "“{path}” is a link to another file. Put the file itself in the zip."
            ));
        }
        if entry.encrypted() {
            return problem("The zip has a password. Make it without one.");
        }
        if !matches!(
            entry.compression(),
            CompressionMethod::Stored | CompressionMethod::Deflated
        ) {
            return problem(format!(
                "“{path}” is packed in an unusual way. Make a normal zip (“deflate”)."
            ));
        }
        let most = left.min(room.file_bytes());
        let mut bytes = Vec::new();
        if let Err(err) = entry.by_ref().take(most + 1).read_to_end(&mut bytes) {
            log::info!("a file in a zip is damaged: {err}");
            return problem(format!(
                "“{path}” in the zip is damaged. Make the zip again."
            ));
        }
        if bytes.len() as u64 > most {
            return problem(if most == room.file_bytes() {
                format!(
                    "“{path}” is too large. The most for one file is {} MB.",
                    room.file_mb
                )
            } else {
                format!(
                    "The files are too large together. The most is {} MB.",
                    room.package_mb
                )
            });
        }
        left -= bytes.len() as u64;
        files.push((path, bytes));
    }

    if kind == PackageKind::Activity {
        leave_outer_folder(&mut files);
    }
    let problems = rules::check_list(&list(&files), kind, room);
    if problems.is_empty() {
        Ok(files)
    } else {
        Err(problems)
    }
}

/// Zipping a folder often puts the folder itself in the zip, with everything inside. Then the
/// activity is what is in it.
fn leave_outer_folder(files: &mut [(String, Vec<u8>)]) {
    let Some((outer, _)) = files.first().and_then(|(path, _)| path.split_once('/')) else {
        return;
    };
    let outer = format!("{outer}/");
    let entry = format!("{outer}{ENTRY_FILE}");
    if files.iter().all(|(path, _)| path.starts_with(&outer))
        && files.iter().any(|(path, _)| *path == entry)
    {
        for (path, _) in files {
            path.drain(..outer.len());
        }
    }
}

/// Make a zip of the files.
pub fn pack(files: &[(String, Vec<u8>)]) -> anyhow::Result<Vec<u8>> {
    let mut zip = ZipWriter::new(Cursor::new(Vec::new()));
    for (path, bytes) in files {
        zip.start_file(path, SimpleFileOptions::default())?;
        zip.write_all(bytes)?;
    }
    Ok(zip.finish()?.into_inner())
}

/// Paths and sizes, as the database keeps them.
pub fn list(files: &[(String, Vec<u8>)]) -> Vec<HtmlPackageFile> {
    files
        .iter()
        .map(|(path, bytes)| HtmlPackageFile {
            path: path.clone(),
            size: bytes.len() as u64,
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn zip(files: &[(&str, &[u8])]) -> Vec<u8> {
        let mut zip = ZipWriter::new(Cursor::new(Vec::new()));
        for (path, bytes) in files {
            zip.start_file(*path, SimpleFileOptions::default()).unwrap();
            zip.write_all(bytes).unwrap();
        }
        zip.finish().unwrap().into_inner()
    }

    fn problem_of(zip: &[u8]) -> String {
        unpack(zip, PackageKind::Activity, &Room::default())
            .unwrap_err()
            .join("\n")
    }

    #[test]
    fn a_folder_comes_out() {
        let packed = zip(&[
            ("index.html", b"<p>hi"),
            ("__MACOSX/._index.html", b"x"),
            ("img/.DS_Store", b"x"),
            ("img/a.png", &[1, 2, 3]),
        ]);
        let files = unpack(&packed, PackageKind::Activity, &Room::default()).unwrap();
        assert_eq!(
            files,
            [
                ("index.html".to_owned(), b"<p>hi".to_vec()),
                ("img/a.png".to_owned(), vec![1, 2, 3])
            ]
        );
    }

    #[test]
    fn the_folder_around_everything_is_left() {
        let names = |files: &[(&str, &[u8])]| -> Vec<String> {
            let files = unpack(&zip(files), PackageKind::Activity, &Room::default()).unwrap();
            files.into_iter().map(|(path, _)| path).collect()
        };
        assert_eq!(
            names(&[("maze/index.html", b"x"), ("maze/js/a.js", b"x")]),
            ["index.html", "js/a.js"]
        );
        assert_eq!(
            names(&[("index.html", b"x"), ("maze/index.html", b"x")]),
            ["index.html", "maze/index.html"]
        );
        let two = zip(&[("a/index.html", b"x"), ("b/index.html", b"x")]);
        assert!(problem_of(&two).contains("at the top"));
    }

    #[test]
    fn a_source_is_taken_as_it_is() {
        let packed = zip(&[
            ("maze/PROMPT.md", b"Make a maze"),
            ("maze/.gitignore", b"node_modules"),
            ("maze/node_modules/x/index.js", b"x"),
            ("maze/.git/config", b"x"),
        ]);
        let files = unpack(&packed, PackageKind::Source, &Room::default()).unwrap();
        let names: Vec<_> = files.iter().map(|(path, _)| path.as_str()).collect();
        assert_eq!(names, ["maze/PROMPT.md", "maze/.gitignore"]);
        let again = unpack(
            &pack(&files).unwrap(),
            PackageKind::Source,
            &Room::default(),
        )
        .unwrap();
        assert_eq!(again, files);
    }

    #[test]
    fn what_tools_put_in_a_source_does_not_count() {
        let many = |folder: &str| {
            let names: Vec<_> = (0..=ENTRIES_PER_FILE * Room::default().files)
                .map(|i| format!("{folder}/{i}.js"))
                .collect();
            let mut files: Vec<(&str, &[u8])> = names.iter().map(|it| (&**it, &b"x"[..])).collect();
            files.push(("PROMPT.md", b"Make a maze"));
            unpack(&zip(&files), PackageKind::Source, &Room::default())
        };
        assert_eq!(many("node_modules").unwrap().len(), 1);
        assert!(many("dist").unwrap_err()[0].contains("too many files"));
    }

    #[test]
    fn names_that_lead_out_of_the_folder_are_refused() {
        for path in [
            "../a.js",
            "/a.js",
            "a/../../b.js",
            "a\\..\\b.js",
            "C:\\a.js",
        ] {
            let said = problem_of(&zip(&[("index.html", b"x"), (path, b"x")]));
            assert!(said.contains("can't be used"), "{path}: {said}");
        }
    }

    #[test]
    fn a_zip_in_the_zip_is_not_opened() {
        let inner = zip(&[("a.js", b"x")]);
        let said = problem_of(&zip(&[("index.html", b"x"), ("more.zip", &inner)]));
        assert!(said.contains("isn't allowed"), "{said}");
    }

    #[test]
    fn unpacking_stops_at_the_limits() {
        let zeros = vec![0; Room::default().file_bytes() as usize + 1];
        let packed = zip(&[("index.html", b"x"), ("a.wasm", &zeros)]);
        assert!(packed.len() < 100_000, "it is small until it is unpacked");
        assert!(problem_of(&packed).contains("one file"));

        let most = &zeros[1..];
        let packed = zip(&[
            ("index.html", b"x"),
            ("a.wasm", most),
            ("b.wasm", most),
            ("c.wasm", most),
            ("d.wasm", most),
            ("e.wasm", most),
        ]);
        assert!(problem_of(&packed).contains("together"));

        let paths: Vec<String> = (0..=Room::default().files)
            .map(|i| format!("{i}.js"))
            .collect();
        let files: Vec<(&str, &[u8])> =
            paths.iter().map(|path| (path.as_str(), &b""[..])).collect();
        assert!(problem_of(&zip(&files)).contains("501 files"));
        let paths: Vec<String> = (0..=ENTRIES_PER_FILE * Room::default().files)
            .map(|i| format!("{i}/"))
            .collect();
        let files: Vec<(&str, &[u8])> =
            paths.iter().map(|path| (path.as_str(), &b""[..])).collect();
        assert!(problem_of(&zip(&files)).contains("files and folders"));
    }

    /// The size that a zip gives for a file is only what it says.
    #[test]
    fn a_size_that_lies_does_not_help() {
        let zeros = vec![0; Room::default().file_bytes() as usize + 1];
        let mut packed = zip(&[("index.html", b"x"), ("a.wasm", &zeros)]);
        let real = (zeros.len() as u32).to_le_bytes();
        let mut changed = 0;
        for at in 0..packed.len() - 4 {
            if packed[at..at + 4] == real {
                packed[at..at + 4].copy_from_slice(&10_u32.to_le_bytes());
                changed += 1;
            }
        }
        assert_eq!(changed, 2, "in the list and in front of the file");
        assert!(unpack(&packed, PackageKind::Activity, &Room::default()).is_err());
    }

    #[test]
    fn links_passwords_and_doubles_are_refused() {
        let mut linked = ZipWriter::new(Cursor::new(Vec::new()));
        linked
            .add_symlink("a.js", "/etc/passwd", SimpleFileOptions::default())
            .unwrap();
        assert!(problem_of(&linked.finish().unwrap().into_inner()).contains("link"));

        let mut locked = zip(&[("index.html", b"x")]);
        let list = locked
            .windows(4)
            .position(|at| at == b"PK\x01\x02")
            .unwrap();
        locked[6] |= 1;
        locked[list + 8] |= 1;
        assert!(problem_of(&locked).contains("password"));

        let mut double = zip(&[("index.html", b"x"), ("indez.html", b"y")]);
        while let Some(at) = double.windows(10).position(|at| at == b"indez.html") {
            double[at + 4] = b'x';
        }
        assert!(problem_of(&double).contains("twice"));
    }

    #[test]
    fn what_is_not_a_zip() {
        for bytes in [&b""[..], b"PK", b"<p>hello", &[0; 5000]] {
            assert!(problem_of(bytes).contains("can't be read"));
        }
        let packed = zip(&[("index.html", b"hello hello hello")]);
        for end in 0..packed.len() {
            assert!(unpack(&packed[..end], PackageKind::Activity, &Room::default()).is_err());
        }
        // Whatever is broken in it, it gives an answer.
        for at in 0..packed.len() {
            let mut broken = packed.clone();
            broken[at] ^= 0xff;
            let _ = unpack(&broken, PackageKind::Activity, &Room::default());
        }
    }
}
