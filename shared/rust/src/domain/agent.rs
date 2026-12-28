//! What an AI app may do in the account of the person who let it in. These are the only routes that
//! open for it.
//!
//! See `documentation/docs/architecture/how-it-runs/mcp.md`.

use chrono::{DateTime, Utc};
use macros::make_path_parts;
use serde::{Deserialize, Serialize};

use crate::{
    api::endpoints::PathPart,
    domain::{
        additional_resource::{AdditionalResource, ResourceContent},
        asset::PrivacyLevel,
        category::CategoryId,
        html_package::{HtmlPackageFile, HtmlPackageId, HtmlPackageResponse, HtmlPackageSource},
        image::{
            generate::{ImageGenerationShape, ImageGenerationStyle},
            ImageId,
        },
        jig::{AudioBackground, AudioEffects, JigId, JigPlayerSettings},
        meta::{AffiliationId, AgeRangeId, ResourceTypeId},
        module::{
            body::{Image, ThemeId},
            ModuleBody, ModuleId, ModuleKind, StableModuleId,
        },
    },
};

/// JIGs on one page of the list
pub const AGENT_JIGS_PER_PAGE: u32 = 20;
/// Most activities in a JIG that an AI app adds to
pub const AGENT_MAX_MODULES: usize = 50;
/// Most files and links for the teacher in a JIG that an AI app changes
pub const AGENT_MAX_RESOURCES: usize = 30;
/// Pictures made for a user in a day, after which AI apps can have no more made. Those that the
/// person made in the editor count too.
pub const AGENT_IMAGES_PER_DAY: i64 = 40;
/// New pictures of a user in a day, wherever they came from, after which AI apps can upload no more
pub const AGENT_UPLOADS_PER_DAY: i64 = 200;
/// Sound files that AI apps can upload for a user in a day
pub const AGENT_AUDIO_PER_DAY: i64 = 200;

make_path_parts!(AgentJigListPath => "/v1/agent/jig");
make_path_parts!(AgentJigPath => "/v1/agent/jig/{}" => JigId);

/// Which of the user's own JIGs to list.
#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AgentJigListQuery {
    /// Part of the name
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub q: Option<String>,
    /// The page, from 0
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub page: Option<u32>,
}

/// One of the user's JIGs.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AgentJigSummary {
    /// Its id
    pub id: JigId,
    /// The name of its draft
    pub display_name: String,
    /// How many activities the draft has, the cover included
    pub module_count: u32,
    /// Whether it was ever published
    pub is_published: bool,
    /// When the draft last changed
    pub last_edited: DateTime<Utc>,
}

/// One page of the user's JIGs, last edited first.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AgentJigListResponse {
    /// The JIGs
    pub jigs: Vec<AgentJigSummary>,
    /// How many there are in all
    pub total: u32,
}

/// The draft of a JIG with its activities.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AgentJig {
    /// Its id
    pub id: JigId,
    /// Its name
    pub display_name: String,
    /// Its description
    pub description: String,
    /// Its language, such as `en` or `he`
    pub language: String,
    /// The theme that new activities start with
    pub theme: ThemeId,
    /// Ages it is for
    pub age_ranges: Vec<AgeRangeId>,
    /// Affiliations it is for
    pub affiliations: Vec<AffiliationId>,
    /// Its subjects
    pub categories: Vec<CategoryId>,
    /// How it plays
    pub player_settings: JigPlayerSettings,
    /// The music that plays in the background, on the cover too. `None` for no music.
    pub background_music: Option<AudioBackground>,
    /// The sounds after a right and a wrong answer. An empty list stands for the usual ones.
    pub audio_effects: AudioEffects,
    /// Who can find it once it is published
    pub privacy_level: PrivacyLevel,
    /// Files and links for the teacher, next to the activities
    pub additional_resources: Vec<AdditionalResource>,
    /// When it was first published; `None` if it never was
    pub published_at: Option<DateTime<Utc>>,
    /// Whether it is an Assess & Review JIG, whose questions come from its question bank
    pub is_assess_review: bool,
    /// The activities in their order. The first is the cover.
    pub modules: Vec<AgentModule>,
    /// Where the person can edit it
    pub edit_url: String,
    /// Where the person can publish it
    pub publish_url: String,
    /// Plays the draft. Anyone who has this address can.
    pub preview_url: String,
}

/// An activity.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AgentModule {
    /// Its id
    pub id: ModuleId,
    /// Its id in the links of texts and pictures. The published JIG and copies have the same one.
    pub stable_id: StableModuleId,
    /// What kind it is
    pub kind: ModuleKind,
    /// Its content; `None` if it can't be read
    pub body: Option<ModuleBody>,
    /// Whether it is ready to play
    pub is_complete: bool,
    /// Changes with the content. A change has to name the version it started from.
    pub version: String,
    /// Plays only this activity of the draft. Anyone who has this address can.
    pub preview_url: String,
}

/// Request to change a JIG's details. What is left out stays as it is.
#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AgentJigUpdateRequest {
    /// The name
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub display_name: Option<String>,
    /// The description
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub description: Option<String>,
    /// The language
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub language: Option<String>,
    /// The theme that new activities start with
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub theme: Option<ThemeId>,
    /// Ages it is for
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub age_ranges: Option<Vec<AgeRangeId>>,
    /// Affiliations it is for
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub affiliations: Option<Vec<AffiliationId>>,
    /// Its subjects
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub categories: Option<Vec<CategoryId>>,
    /// How it plays
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub player_settings: Option<JigPlayerSettings>,
    /// The music that plays in the background. `null` for no music.
    #[serde(
        default,
        deserialize_with = "super::deserialize_optional_field",
        skip_serializing_if = "Option::is_none"
    )]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub background_music: Option<Option<AudioBackground>>,
    /// The sounds after a right and a wrong answer. An empty list stands for the usual ones.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub audio_effects: Option<AudioEffects>,
    /// Who can find it once it is published
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub privacy_level: Option<PrivacyLevel>,
    /// All the files and links for the teacher, in place of those that are there
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub additional_resources: Option<Vec<AgentResource>>,
}

/// A file or a link for the teacher.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AgentResource {
    /// Its name
    pub display_name: String,
    /// What it is, such as a lesson plan
    pub resource_type_id: ResourceTypeId,
    /// The file or the link
    #[serde(flatten)]
    pub resource_content: ResourceContent,
}

make_path_parts!(AgentModuleCreatePath => "/v1/agent/jig/{}/module" => JigId);
make_path_parts!(AgentModulePath => "/v1/agent/jig/{}/module/{}" => JigId, ModuleId);

/// Request to add an activity.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AgentModuleCreateRequest {
    /// Its content
    pub body: ModuleBody,
    /// Where to put it; at the end if left out. 0 is the cover's place.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub index: Option<u16>,
}

/// Request to change or move an activity.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AgentModuleUpdateRequest {
    /// The version that this change started from
    pub version: String,
    /// The new content, of the same kind
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub body: Option<ModuleBody>,
    /// The new place
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub index: Option<u16>,
}

/// Request to remove an activity.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AgentModuleDeleteRequest {
    /// The version that the app last saw
    pub version: String,
}

make_path_parts!(AgentImageSearchPath => "/v1/agent/image");
make_path_parts!(AgentOwnImagesPath => "/v1/agent/image/own");
make_path_parts!(AgentImageUploadPath => "/v1/agent/image/upload");
make_path_parts!(AgentImageGeneratePath => "/v1/agent/image/generate");

/// What to look for in the picture library.
#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AgentImageSearchQuery {
    /// The words
    pub q: String,
    /// The page, from 0
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub page: Option<u32>,
}

/// Which of the user's own pictures to list.
#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AgentOwnImagesQuery {
    /// Words of the file's name, or of what an AI was asked to draw
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub q: Option<String>,
    /// The id of the last picture of the answer before, to go on after it
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub after: Option<ImageId>,
}

/// Some of the user's own pictures, newest first.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AgentOwnImagesResponse {
    /// The pictures
    pub images: Vec<AgentImage>,
    /// Whether there are more after the last one
    pub has_more: bool,
    /// The page where the person adds pictures, and sees where each is used
    pub page_url: String,
}

/// Request to upload a picture to the user's own.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AgentImageUploadRequest {
    /// Whether it is to fill the whole stage. It is stretched to the stage's shape.
    pub background: bool,
    /// What to call it, such as the file's name
    pub name: String,
}

/// What the address that takes a picture has in it.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AgentImageUploadQuery {
    /// Which app it is for, and what it may upload. Encrypted
    pub ticket: String,
}

/// Where to put the picture.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AgentImageUploadResponse {
    /// An address that takes files with a `PUT` request each, for an hour, and answers with the new
    /// [`AgentImage`]. It needs no token.
    pub upload_url: String,
}

/// A picture that can be used in an activity.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AgentImage {
    /// The picture, as activities save it
    pub image: Image,
    /// Its name or description
    pub name: String,
    /// A small copy, to look at
    pub thumbnail_url: String,
}

make_path_parts!(AgentAudioUploadPath => "/v1/agent/audio/upload");

/// What the address that takes a sound file has in it.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AgentAudioUploadQuery {
    /// Which app it is for. Encrypted
    pub ticket: String,
}

/// Where to put the sound file.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AgentAudioUploadResponse {
    /// An address that takes MP3 files with a `PUT` request each, for an hour, and answers with the
    /// new [`AgentAudio`]. It needs no token.
    pub upload_url: String,
}

/// A sound file that can be used in an activity.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AgentAudio {
    /// Its name in the tools of the MCP server, such as `User/<id>.mp3`
    pub recording: String,
    /// Where it can be heard and downloaded
    pub url: String,
}

/// Pictures that were found.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AgentImageSearchResponse {
    /// The pictures
    pub images: Vec<AgentImage>,
    /// How many pages there are
    pub pages: u32,
}

/// Request to have a picture made.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AgentImageGenerateRequest {
    /// What to draw
    pub prompt: String,
    /// How to draw it
    pub style: ImageGenerationStyle,
    /// Its shape
    pub shape: ImageGenerationShape,
    /// Without a background
    #[serde(default)]
    pub transparent: bool,
}

make_path_parts!(AgentHtmlPackageCreatePath => "/v1/agent/html-package");
make_path_parts!(AgentHtmlPackageTextPath => "/v1/agent/html-package/text");
make_path_parts!(AgentHtmlPackageGetPath => "/v1/agent/html-package/{}" => HtmlPackageId);
make_path_parts!(AgentHtmlPackageCheckPath => "/v1/agent/html-package/{}/check" => HtmlPackageId);

/// Request to upload a Custom Activity as one zip.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AgentHtmlPackageCreateRequest {
    /// The activity's name
    pub name: String,
    /// The zip's size in bytes
    pub zip_size: u64,
}

/// Where to put the zip.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AgentHtmlPackageCreateResponse {
    /// The new package
    pub id: HtmlPackageId,
    /// An address that takes the zip with a `PUT` request, for an hour
    pub upload_url: String,
}

/// Request to make a Custom Activity from text, for apps that can't upload files.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AgentHtmlPackageTextRequest {
    /// The activity's name
    pub name: String,
    /// Its files, all of them text
    pub files: Vec<AgentHtmlPackageTextFile>,
}

/// One text file.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AgentHtmlPackageTextFile {
    /// Where it is in the folder, such as `index.html`
    pub path: String,
    /// What it says
    pub text: String,
}

make_path_parts!(AgentSourcePath => "/v1/agent/jig/{}/module/{}/source" => JigId, ModuleId);
make_path_parts!(AgentSourceTextPath => "/v1/agent/jig/{}/module/{}/source/text" => JigId, ModuleId);
make_path_parts!(AgentSourceCheckPath => "/v1/agent/jig/{}/module/{}/source/check" => JigId, ModuleId);
make_path_parts!(AgentSourceDownloadPath => "/v1/agent/jig/{}/module/{}/source/download" => JigId, ModuleId);
make_path_parts!(AgentSourceFilePath => "/v1/agent/jig/{}/module/{}/source/file" => JigId, ModuleId);

/// The source of a Custom Activity: what it was made from.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AgentSourceResponse {
    /// The source, which passed its check. `None` if the activity has none.
    pub source: Option<HtmlPackageSource>,
    /// The files of the source. Empty if an admin switched it off.
    pub files: Vec<HtmlPackageFile>,
    /// Whether the person uploaded the source themself. Another person's can be in a copied JIG.
    pub is_own: bool,
    /// The latest upload, until it passes or is given up
    pub upload: Option<HtmlPackageResponse>,
}

/// Which file of a source to read.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AgentSourceFileQuery {
    /// Where it is in the folder
    pub path: String,
}
