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

use std::io::{Cursor, Read};

use shared::domain::html_package::{HtmlPackageFile, MAX_FILES, MAX_FILE_BYTES, MAX_PACKAGE_BYTES};
use zip::{
    read::{Config, ZipReadOptions},
    unstable::read::ZipIterable,
    CompressionMethod,
};

use super::rules;

/// Folders are in the list too, and so is what macOS adds
const MAX_ENTRIES: usize = 4 * MAX_FILES;

/// Files that computers add by themselves
fn is_clutter(path: &str) -> bool {
    path.starts_with("__MACOSX/")
        || matches!(
            path.rsplit('/').next(),
            Some(".DS_Store" | "Thumbs.db" | "desktop.ini")
        )
}

fn problem<T>(text: impl Into<String>) -> Result<T, Vec<String>> {
    Err(vec![text.into()])
}

/// The files in the zip, or what is wrong with it.
pub fn unpack(zip: &[u8]) -> Result<Vec<(String, Vec<u8>)>, Vec<String>> {
    let broken = |err| {
        log::info!("a zip can't be read: {err}");
        vec!["The zip can't be read. Make it again as a normal zip file.".to_owned()]
    };
    let mut archive = ZipIterable::try_new(Cursor::new(zip), Config::default())
        .map_err(broken)?
        .enforce_header_consistency(true);
    if archive.len() > MAX_ENTRIES {
        return problem(format!(
            "The zip has {} files and folders in it. The most is {MAX_FILES} files.",
            archive.len()
        ));
    }

    let mut files = Vec::new();
    let mut room = MAX_PACKAGE_BYTES;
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
        if entry.is_dir() || is_clutter(&path) {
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
        let most = room.min(MAX_FILE_BYTES);
        let mut bytes = Vec::new();
        if let Err(err) = entry.by_ref().take(most + 1).read_to_end(&mut bytes) {
            log::info!("a file in a zip is damaged: {err}");
            return problem(format!(
                "“{path}” in the zip is damaged. Make the zip again."
            ));
        }
        if bytes.len() as u64 > most {
            return problem(if most == MAX_FILE_BYTES {
                format!(
                    "“{path}” is too large. The most for one file is {} MB.",
                    MAX_FILE_BYTES >> 20
                )
            } else {
                format!(
                    "The files are too large together. The most is {} MB.",
                    MAX_PACKAGE_BYTES >> 20
                )
            });
        }
        room -= bytes.len() as u64;
        files.push((path, bytes));
    }

    let problems = rules::check_list(&list(&files));
    if problems.is_empty() {
        Ok(files)
    } else {
        Err(problems)
    }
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
    use std::io::Write;

    use zip::{write::SimpleFileOptions, ZipWriter};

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
        unpack(zip).unwrap_err().join("\n")
    }

    #[test]
    fn a_folder_comes_out() {
        let packed = zip(&[
            ("index.html", b"<p>hi"),
            ("__MACOSX/._index.html", b"x"),
            ("img/.DS_Store", b"x"),
            ("img/a.png", &[1, 2, 3]),
        ]);
        let files = unpack(&packed).unwrap();
        assert_eq!(
            files,
            [
                ("index.html".to_owned(), b"<p>hi".to_vec()),
                ("img/a.png".to_owned(), vec![1, 2, 3])
            ]
        );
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
        let zeros = vec![0; MAX_FILE_BYTES as usize + 1];
        let packed = zip(&[("index.html", b"x"), ("a.wasm", &zeros)]);
        assert!(packed.len() < 100_000, "it is small until it is unpacked");
        assert!(problem_of(&packed).contains("one file"));

        let most = &zeros[1..];
        let packed = zip(&[
            ("index.html", b"x"),
            ("a.wasm", most),
            ("b.wasm", most),
            ("c.wasm", most),
        ]);
        assert!(problem_of(&packed).contains("together"));

        let paths: Vec<String> = (0..=MAX_FILES).map(|i| format!("{i}.js")).collect();
        let files: Vec<(&str, &[u8])> =
            paths.iter().map(|path| (path.as_str(), &b""[..])).collect();
        assert!(problem_of(&zip(&files)).contains("501 files"));
        let paths: Vec<String> = (0..=MAX_ENTRIES).map(|i| format!("{i}/")).collect();
        let files: Vec<(&str, &[u8])> =
            paths.iter().map(|path| (path.as_str(), &b""[..])).collect();
        assert!(problem_of(&zip(&files)).contains("files and folders"));
    }

    /// The size that a zip gives for a file is only what it says.
    #[test]
    fn a_size_that_lies_does_not_help() {
        let zeros = vec![0; MAX_FILE_BYTES as usize + 1];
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
        assert!(unpack(&packed).is_err());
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
            assert!(unpack(&packed[..end]).is_err());
        }
        // Whatever is broken in it, it gives an answer.
        for at in 0..packed.len() {
            let mut broken = packed.clone();
            broken[at] ^= 0xff;
            let _ = unpack(&broken);
        }
    }
}
