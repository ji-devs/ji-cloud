//! Custom Activities: folders of web files that people upload, which play inside a JIG.
//!
//! See `documentation/docs/architecture/how-it-runs/html-packages.md`.

use crate::{
    api::endpoints::PathPart,
    domain::{jig::JigId, module::ModuleId},
};
use chrono::{DateTime, Utc};
use macros::make_path_parts;
use serde::{Deserialize, Serialize};

wrap_uuid! {
    /// Wrapper type around [`Uuid`](uuid::Uuid), represents the ID of an uploaded package.
    pub struct HtmlPackageId
}

/// The page that a package starts with, at the top of its folder
pub const ENTRY_FILE: &str = "index.html";
/// Most files in one package
pub const MAX_FILES: usize = 500;
/// Largest file, in bytes. Fastly, which gives them out, can't hold more than 20 MB in one piece.
pub const MAX_FILE_BYTES: u64 = 10 * 1024 * 1024;
/// Largest package, in bytes
pub const MAX_PACKAGE_BYTES: u64 = 50 * 1024 * 1024;
/// Most code and text in one package, in bytes: all of it is read by the check
pub const MAX_TEXT_BYTES: u64 = 3 * 1024 * 1024;
/// The name of a folder's zip, wherever the folder is. No file in a folder can have it.
pub const ZIP_FILE: &str = "package.zip";
/// Longest path of a file, in bytes
pub const MAX_PATH_BYTES: usize = 200;
/// Longest name of a package, in characters
pub const MAX_NAME_CHARS: usize = 100;
/// Longest Safety Prompt, in characters
pub const MAX_PROMPT_CHARS: usize = 20_000;
/// Most uploads a day that admins can set as the limit; for more there is "no limit"
pub const MAX_UPLOAD_LIMIT: u32 = 100_000;
/// Most dollars a day that admins can set as a limit
pub const MAX_DOLLAR_LIMIT: u32 = 10_000;

/// What the check does with a file.
#[derive(Copy, Clone, Debug, PartialEq, Eq)]
pub enum FileClass {
    /// Code or text: read in full
    Text,
    /// A picture: looked at
    Image,
    /// Sound: can't be listened to
    Audio,
    /// Anything else that is allowed (fonts, 3D models, WebAssembly): can't be read
    Data,
}

/// The allowed file types: extension, content type and class. Anything else is refused.
pub const FILE_TYPES: &[(&str, &str, FileClass)] = &[
    ("html", "text/html; charset=utf-8", FileClass::Text),
    ("htm", "text/html; charset=utf-8", FileClass::Text),
    ("js", "text/javascript; charset=utf-8", FileClass::Text),
    ("mjs", "text/javascript; charset=utf-8", FileClass::Text),
    ("css", "text/css; charset=utf-8", FileClass::Text),
    ("json", "application/json; charset=utf-8", FileClass::Text),
    ("gltf", "model/gltf+json", FileClass::Text),
    ("txt", "text/plain; charset=utf-8", FileClass::Text),
    ("md", "text/plain; charset=utf-8", FileClass::Text),
    ("csv", "text/csv; charset=utf-8", FileClass::Text),
    ("xml", "text/xml; charset=utf-8", FileClass::Text),
    ("svg", "image/svg+xml", FileClass::Text),
    ("glsl", "text/plain; charset=utf-8", FileClass::Text),
    ("vert", "text/plain; charset=utf-8", FileClass::Text),
    ("frag", "text/plain; charset=utf-8", FileClass::Text),
    ("wgsl", "text/plain; charset=utf-8", FileClass::Text),
    ("atlas", "text/plain; charset=utf-8", FileClass::Text),
    ("fnt", "text/plain; charset=utf-8", FileClass::Text),
    ("obj", "text/plain; charset=utf-8", FileClass::Text),
    ("mtl", "text/plain; charset=utf-8", FileClass::Text),
    ("webmanifest", "application/manifest+json", FileClass::Text),
    ("png", "image/png", FileClass::Image),
    ("jpg", "image/jpeg", FileClass::Image),
    ("jpeg", "image/jpeg", FileClass::Image),
    ("gif", "image/gif", FileClass::Image),
    ("webp", "image/webp", FileClass::Image),
    ("avif", "image/avif", FileClass::Image),
    ("ico", "image/x-icon", FileClass::Image),
    ("mp3", "audio/mpeg", FileClass::Audio),
    ("ogg", "audio/ogg", FileClass::Audio),
    ("wav", "audio/wav", FileClass::Audio),
    ("m4a", "audio/mp4", FileClass::Audio),
    ("aac", "audio/aac", FileClass::Audio),
    ("woff", "font/woff", FileClass::Data),
    ("woff2", "font/woff2", FileClass::Data),
    ("ttf", "font/ttf", FileClass::Data),
    ("otf", "font/otf", FileClass::Data),
    ("wasm", "application/wasm", FileClass::Data),
    ("glb", "model/gltf-binary", FileClass::Data),
    ("bin", "application/octet-stream", FileClass::Data),
    ("data", "application/octet-stream", FileClass::Data),
    ("pck", "application/octet-stream", FileClass::Data),
    ("ktx2", "image/ktx2", FileClass::Data),
    ("hdr", "application/octet-stream", FileClass::Data),
];

/// The content type and class of a file, from its extension; `None` for a type that isn't allowed.
#[must_use]
pub fn file_type(path: &str) -> Option<(&'static str, FileClass)> {
    let name = path.rsplit('/').next()?;
    let (stem, extension) = name.rsplit_once('.')?;
    if stem.is_empty() {
        return None;
    }
    let extension = extension.to_ascii_lowercase();
    FILE_TYPES
        .iter()
        .find(|(known, ..)| *known == extension)
        .map(|(_, content_type, class)| (*content_type, *class))
}

/// Where a package is in its life.
#[derive(Serialize, Deserialize, Copy, Clone, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[cfg_attr(feature = "backend", derive(sqlx::Type))]
#[serde(rename_all = "camelCase")]
#[repr(i16)]
pub enum HtmlPackageStatus {
    /// Its files are being uploaded
    Uploading = 0,
    /// The check is waiting or running
    Checking = 1,
    /// It passed, and can be played
    Approved = 2,
    /// It didn't pass
    Rejected = 3,
    /// The check couldn't be finished, which says nothing about the package
    Failed = 4,
    /// It passed, and an admin switched it off
    Disabled = 5,
}

/// One file of a package that is about to be uploaded.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct HtmlPackageFile {
    /// Where it is in the folder, such as `images/cat.png`
    pub path: String,
    /// Its size in bytes
    pub size: u64,
}

make_path_parts!(HtmlPackageCreatePath => "/v1/html-package");

/// Request to upload a folder.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct HtmlPackageCreateRequest {
    /// The folder's name
    pub name: String,
    /// Every file in it. Empty for a zip, whose files the check takes out.
    pub files: Vec<HtmlPackageFile>,
    /// The size of the zip in bytes, if the folder comes as one
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub zip_size: Option<u64>,
}

/// Where to put one file.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct HtmlPackageUpload {
    /// The file, as in the request
    pub path: String,
    /// An address that takes this file with a `PUT` request, for a short time
    pub url: String,
}

/// Where to put the files.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct HtmlPackageCreateResponse {
    /// The new package
    pub id: HtmlPackageId,
    /// One address for each file, in the order of the request. For a zip, one: [`ZIP_FILE`].
    pub uploads: Vec<HtmlPackageUpload>,
}

make_path_parts!(HtmlPackageGetPath => "/v1/html-package/{}" => HtmlPackageId);
make_path_parts!(HtmlPackageCheckPath => "/v1/html-package/{}/check" => HtmlPackageId);

/// A package, for the person who uploaded it.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct HtmlPackageResponse {
    /// Its id
    pub id: HtmlPackageId,
    /// The folder's name
    pub name: String,
    /// Where it is in its life
    pub status: HtmlPackageStatus,
    /// Why it didn't pass, in plain words. Empty for any other status.
    pub reasons: Vec<String>,
}

make_path_parts!(HtmlPackageSourcePath => "/v1/jig/{}/module/{}/source" => JigId, ModuleId);
make_path_parts!(HtmlPackageSourceCheckPath => "/v1/jig/{}/module/{}/source/check" => JigId, ModuleId);
make_path_parts!(HtmlPackageSourceDownloadPath => "/v1/jig/{}/module/{}/source/download" => JigId, ModuleId);
make_path_parts!(HtmlPackageSourceCopyPath => "/v1/jig/{}/module/{}/source/copy" => JigId, ModuleId);

/// What a Custom Activity was made from: code, prompts, guidelines, anything. It never plays, and
/// only who can edit the JIG can get it.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct HtmlPackageSource {
    /// Its id
    pub id: HtmlPackageId,
    /// The folder's name
    pub name: String,
    /// How many files it has
    pub file_count: u32,
    /// Its size in bytes
    pub total_bytes: u64,
    /// When it was uploaded
    pub created_at: DateTime<Utc>,
    /// The activity was uploaded after it, so it may not be what the activity was made from
    pub is_older: bool,
    /// An admin switched it off, so it can't be downloaded
    pub is_disabled: bool,
}

/// The source of an activity, and the upload that may replace it.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct HtmlPackageSourceResponse {
    /// The source, which passed its check
    pub source: Option<HtmlPackageSource>,
    /// The latest upload, until it passes or is given up
    pub upload: Option<HtmlPackageResponse>,
}

/// Request to take the source away.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct HtmlPackageSourceDeleteRequest {
    /// Only gives up this upload, if it is still there, and keeps the source from before
    pub upload: Option<HtmlPackageId>,
}

/// Where to get the source.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct HtmlPackageSourceDownloadResponse {
    /// An address that gives its zip, for a few minutes
    pub url: String,
}

/// Request to give a copy of an activity the source of the original.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct HtmlPackageSourceCopyRequest {
    /// The original, in the draft of its JIG
    pub from_module_id: ModuleId,
}

make_path_parts!(AdminHtmlPackageListPath => "/v1/admin/html-package");

/// Which packages to list.
#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AdminHtmlPackageListQuery {
    /// Only packages with this status
    #[serde(default)]
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub status: Option<HtmlPackageStatus>,
    /// The page, from 0
    #[serde(default)]
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub page: Option<u32>,
}

/// A package, for admins.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AdminHtmlPackage {
    /// Its id
    pub id: HtmlPackageId,
    /// The folder's name
    pub name: String,
    /// Whether it is the source of an activity, not an activity
    #[serde(default)]
    pub is_source: bool,
    /// Where it is in its life
    pub status: HtmlPackageStatus,
    /// Why it didn't pass, as its uploader sees it
    pub reasons: Vec<String>,
    /// What the check says the activity is
    pub summary: String,
    /// What the check noticed on the way, passed or not
    pub findings: Vec<String>,
    /// How many files it has
    pub file_count: u32,
    /// Its size in bytes
    pub total_bytes: u64,
    /// What its checks cost so far, in millionths of a dollar
    pub cost_micro_usd: i64,
    /// The name of who uploaded it; `None` once their account is gone
    pub author_name: Option<String>,
    /// When it was uploaded
    pub created_at: DateTime<Utc>,
}

/// One page of packages, newest first.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AdminHtmlPackageListResponse {
    /// The packages
    pub packages: Vec<AdminHtmlPackage>,
    /// How many pages there are
    pub pages: u32,
}

make_path_parts!(AdminHtmlPackageUpdatePath => "/v1/admin/html-package/{}" => HtmlPackageId);
make_path_parts!(AdminHtmlPackageRecheckPath => "/v1/admin/html-package/{}/recheck" => HtmlPackageId);

/// Request to switch a package off or on.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AdminHtmlPackageUpdateRequest {
    /// Whether it is off
    pub disabled: bool,
}

make_path_parts!(AdminHtmlPackagePromptPath => "/v1/admin/html-package-prompt");

/// One saved Safety Prompt.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct HtmlPackagePromptVersion {
    /// The text
    pub text: String,
    /// When it was saved
    pub created_at: DateTime<Utc>,
    /// The name of who saved it; `None` once their account is gone
    pub author_name: Option<String>,
}

/// The Safety Prompt and its history.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct HtmlPackagePromptResponse {
    /// What the check uses now
    pub text: String,
    /// The one that comes with the site, to go back to
    pub default_text: String,
    /// The saved ones, newest first
    pub versions: Vec<HtmlPackagePromptVersion>,
}

/// Request to change the Safety Prompt.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct HtmlPackagePromptUpdateRequest {
    /// The new text
    pub text: String,
}

make_path_parts!(AdminHtmlPackageLimitsPath => "/v1/admin/html-package-limits");

/// How much people can upload in a day. Admins have no limits.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct HtmlPackageLimits {
    /// Uploads by one user, of activities and of sources each; `None` for no limit
    pub max_uploads: Option<u32>,
    /// What the checks of one user's uploads may cost, in dollars
    pub max_user_dollars: u32,
    /// What the checks of everybody's uploads may cost, in dollars
    pub max_total_dollars: u32,
}

/// The limits, and what was used of them.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct HtmlPackageLimitsResponse {
    /// The limits
    pub limits: HtmlPackageLimits,
    /// What the checks of everybody's uploads of the last day cost, in millionths of a dollar
    pub recent_cost_micro_usd: i64,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn file_types() {
        assert_eq!(file_type("a/B.PNG").unwrap().1, FileClass::Image);
        assert_eq!(file_type("index.html").unwrap().1, FileClass::Text);
        for refused in ["a.mp4", "a", ".js", "a/.html", "a.js/b", "a.zip", "a."] {
            assert!(file_type(refused).is_none(), "{refused}");
        }
    }
}
