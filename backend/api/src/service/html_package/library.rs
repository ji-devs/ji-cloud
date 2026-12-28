//! Pictures of Jigzi's library in a Custom Activity.
//!
//! An activity names such a picture by its path, `jigzi/Global/<id>.png` (or `User`, for one of its
//! author's own), and doesn't bring the file. The check puts it there, from Jigzi's own storage,
//! before anything looks at the package. So the picture is checked and plays like every other
//! file, nothing is loaded from outside the folder, and it stays as it was when the package passed.

use std::{collections::BTreeSet, sync::LazyLock};

use regex::bytes::Regex;
use shared::{
    domain::{html_package::HtmlPackageFile, image::ImageFileKind},
    media::{media_key, FileKind, MediaLibrary, PngImageFile},
};
use uuid::Uuid;

use super::rules::{self, Room};
use crate::db::html_package::PackageKind;

/// The folder that the pictures are in
const FOLDER: &str = "jigzi";
/// Most pictures named in one problem
const MAX_NAMED: usize = 5;

/// A picture as activities name it. What is in front of it can be put there by code, so only this
/// part has to be written out. JSON may write a slash as `\/`.
static PICTURE: LazyLock<Option<Regex>> = LazyLock::new(|| {
    Regex::new(
        r"\b(Global|User)\\?/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(png|gif)\b",
    )
    .ok()
});

/// A picture of the library.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub struct Picture {
    /// Of the author's own pictures, and not of Jigzi's
    pub is_own: bool,
    pub id: Uuid,
    pub is_gif: bool,
}

impl Picture {
    fn name(self) -> String {
        let Self { is_own, id, is_gif } = self;
        let library = if is_own { "User" } else { "Global" };
        format!("{library}/{id}.{}", if is_gif { "gif" } else { "png" })
    }

    /// Where the activity finds it
    pub fn path(self) -> String {
        format!("{FOLDER}/{}", self.name())
    }

    /// Where the media bucket has it
    pub fn key(self) -> String {
        let library = if self.is_own {
            MediaLibrary::User
        } else {
            MediaLibrary::Global
        };
        let file = if self.is_gif {
            FileKind::AnimationGif
        } else {
            FileKind::ImagePng(PngImageFile::Resized)
        };
        media_key(library, self.id, file)
    }

    pub fn new(is_own: bool, id: Uuid, kind: ImageFileKind) -> Self {
        let is_gif = kind == ImageFileKind::Gif;
        Self { is_own, id, is_gif }
    }
}

/// The pictures that the files name and don't have, in a fixed order.
pub fn missing(files: &[(String, Vec<u8>)]) -> Vec<Picture> {
    let Some(regex) = PICTURE.as_ref() else {
        return Vec::new();
    };
    let named: BTreeSet<Picture> = files
        .iter()
        .filter(|(path, _)| rules::is_text(path))
        .flat_map(|(_, bytes)| regex.captures_iter(bytes))
        .filter_map(|found| {
            Some(Picture {
                is_own: &found[1] == b"User",
                id: std::str::from_utf8(&found[2]).ok()?.parse().ok()?,
                is_gif: &found[3] == b"gif",
            })
        })
        .collect();
    named
        .into_iter()
        .filter(|picture| {
            let path = picture.path();
            !files.iter().any(|(brought, _)| *brought == path)
        })
        .collect()
}

/// Why these pictures can't be used, for the person who made the package.
pub fn not_found(pictures: &[Picture]) -> Vec<String> {
    pictures
        .iter()
        .take(MAX_NAMED)
        .map(|picture| {
            format!(
                "The picture “{}” isn't in Jigzi's library, or isn't yours. Use its name exactly as Jigzi gave it, or put the file itself in the folder.",
                picture.name()
            )
        })
        .collect()
}

/// Why so many can't be put in.
pub fn too_many(pictures: usize, most: usize) -> String {
    format!("The code names {pictures} pictures from Jigzi. With them, the folder has more than {most} files, which is the most.")
}

/// The list of files with these pictures, or why it is too much.
pub fn with_pictures(
    files: &[HtmlPackageFile],
    pictures: &[(Picture, u64)],
    room: &Room,
) -> Result<Vec<HtmlPackageFile>, Vec<String>> {
    let mut all = files.to_vec();
    all.extend(pictures.iter().map(|(picture, size)| HtmlPackageFile {
        path: picture.path(),
        size: *size,
    }));
    let problems = rules::check_list(&all, PackageKind::Activity, room);
    if problems.is_empty() {
        Ok(all)
    } else {
        Err(problems)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const ONE: &str = "0b0de1f0-0000-4000-8000-000000000001";
    const TWO: &str = "0b0de1f0-0000-4000-8000-000000000002";

    fn found(files: &[(&str, String)]) -> Vec<String> {
        let files: Vec<_> = files
            .iter()
            .map(|(path, text)| ((*path).to_owned(), text.clone().into_bytes()))
            .collect();
        missing(&files).into_iter().map(Picture::path).collect()
    }

    #[test]
    fn pictures_are_found_wherever_they_are_written() {
        for text in [
            format!(r#"<img src="jigzi/Global/{ONE}.png">"#),
            format!("url(../jigzi/Global/{ONE}.png)"),
            format!(r#"["Global\/{ONE}.png"]"#),
            format!("Global/{ONE}.png Global/{ONE}.png"),
        ] {
            assert_eq!(
                found(&[("index.html", text)]),
                [format!("jigzi/Global/{ONE}.png")]
            );
        }
        let both = format!("User/{TWO}.gif, Global/{ONE}.png");
        assert_eq!(
            found(&[("js/a.js", both)]),
            [
                format!("jigzi/Global/{ONE}.png"),
                format!("jigzi/User/{TWO}.gif")
            ]
        );
    }

    #[test]
    fn nothing_else_is() {
        for text in [
            format!("Web/{ONE}.png"),
            format!("Global/{ONE}.jpg"),
            format!("Global/{ONE}"),
            "Global/../../x.png".to_owned(),
        ] {
            assert_eq!(found(&[("a.js", text)]), Vec::<String>::new());
        }
        // Not in a file that isn't text, and not one that the folder brought itself
        let text = format!("Global/{ONE}.png");
        assert!(found(&[("a.png", text.clone())]).is_empty());
        let path = format!("jigzi/Global/{ONE}.png");
        assert!(found(&[("a.js", text), (&path, String::new())]).is_empty());
    }
}
