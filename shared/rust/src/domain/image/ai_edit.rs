//! Types for "Edit a copy with AI" (admin): a session edits a **copy** of a library image by
//! chatting with an assistant, which dispatches each change to an image service (Gemini to edit
//! the picture, Recraft to generate a brand-new one). The source image is never changed; "Save
//! as new image" creates a new image.

use super::ImageId;
use crate::api::endpoints::PathPart;
use chrono::{DateTime, Utc};
use macros::make_path_parts;
use serde::{Deserialize, Serialize};

wrap_uuid! {
    /// Wrapper type around [`Uuid`](uuid::Uuid), represents the ID of an AI-edit session.
    pub struct ImageAiSessionId
}

wrap_uuid! {
    /// Wrapper type around [`Uuid`](uuid::Uuid), represents the ID of a variation in an AI-edit
    /// session.
    pub struct ImageAiVariationId
}

wrap_uuid! {
    /// Wrapper type around [`Uuid`](uuid::Uuid), represents the ID of one assistant turn (a run)
    /// in an AI-edit session.
    pub struct ImageAiRunId
}

/// Longest message the admin can send, in characters
pub const MAX_MESSAGE_CHARS: usize = 2000;

/// Largest decoded mask PNG, in bytes
pub const MAX_MASK_BYTES: usize = 5 * 1024 * 1024;

/// Longest name for a saved image, in characters
pub const MAX_SAVE_NAME_CHARS: usize = 255;

/// A session's status.
#[derive(Serialize, Deserialize, Copy, Clone, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[cfg_attr(feature = "backend", derive(sqlx::Type))]
#[repr(i16)]
pub enum ImageAiSessionStatus {
    /// Open for editing
    Active = 0,
    /// Discarded: its files are deleted, its rows kept as a record
    Discarded = 1,
}

/// An assistant turn's status.
#[derive(Serialize, Deserialize, Copy, Clone, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[cfg_attr(feature = "backend", derive(sqlx::Type))]
#[repr(i16)]
pub enum ImageAiRunStatus {
    /// The turn is in progress
    Running = 0,
    /// The turn finished
    Done = 1,
    /// The turn failed (see `error`)
    Failed = 2,
    /// The admin cancelled the turn
    Cancelled = 3,
}

impl ImageAiRunStatus {
    /// Whether the turn has ended
    #[must_use]
    pub const fn is_finished(self) -> bool {
        !matches!(self, Self::Running)
    }
}

/// An AI-edit session, with its live variations and every run.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct ImageAiSession {
    /// The session's ID
    pub id: ImageAiSessionId,
    /// The image the copy was made from (`None` if that image was since deleted)
    pub source_image_id: Option<ImageId>,
    /// Active or discarded
    pub status: ImageAiSessionStatus,
    /// The variation the assistant works from by default
    pub current_variation_id: Option<ImageAiVariationId>,
    /// What the session has cost so far, in micro-dollars
    pub spend_micro_usd: i64,
    /// The variations that weren't removed, Source first, then by number
    pub variations: Vec<ImageAiVariation>,
    /// Every run, oldest first
    pub runs: Vec<ImageAiRun>,
    /// When the session was started
    pub created_at: DateTime<Utc>,
    /// When the session last changed
    pub updated_at: DateTime<Utc>,
}

/// One image in a session: the Source copy, or a result.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct ImageAiVariation {
    /// The variation's ID
    pub id: ImageAiVariationId,
    /// 0 for Source, then 1, 2, … in the session; never reused
    pub n: i32,
    /// "Source", "v1", "v2", …
    pub label: String,
    /// Whether this is the locked copy of the source image
    pub is_source: bool,
    /// The variation it was made from
    pub parent_variation_id: Option<ImageAiVariationId>,
    /// Width in pixels
    pub width: i32,
    /// Height in pixels
    pub height: i32,
    /// Whether at least one pixel is not fully opaque
    pub has_alpha: bool,
    /// A URL to show the PNG, valid for about an hour
    pub url: String,
    /// A URL that downloads the PNG as a file, valid for about an hour
    pub download_url: String,
    /// The run that made it (`None` for Source)
    pub created_by_run_id: Option<ImageAiRunId>,
    /// The image it was saved as, if it was saved
    pub saved_as_image_id: Option<ImageId>,
}

/// One assistant turn: what the admin asked, what ran, and what it cost.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct ImageAiRun {
    /// The run's ID
    pub id: ImageAiRunId,
    /// What the admin wrote
    pub message: String,
    /// Whether a painted area was sent with the message
    pub had_mask: bool,
    /// The variation the turn started from
    pub base_variation_id: Option<ImageAiVariationId>,
    /// Running, done, failed or cancelled
    pub status: ImageAiRunStatus,
    /// What the turn is doing now, e.g. "Editing the picture…"
    pub status_text: Option<String>,
    /// The assistant's reply
    pub assistant_text: Option<String>,
    /// Why the turn failed, in plain words
    pub error: Option<String>,
    /// The image-service calls (Gemini, Recraft) made in this turn, in order
    #[serde(alias = "recraft_calls")]
    pub service_calls: Vec<ImageAiServiceCall>,
    /// The image services' part of the cost, in micro-dollars
    #[serde(alias = "recraft_cost_micro_usd")]
    pub service_cost_micro_usd: i64,
    /// The whole cost (the image services and the assistant), in micro-dollars
    pub cost_micro_usd: i64,
    /// The variations this turn made, in order
    pub result_variation_ids: Vec<ImageAiVariationId>,
    /// When the turn started
    pub created_at: DateTime<Utc>,
    /// When the turn ended
    pub finished_at: Option<DateTime<Utc>>,
}

/// One image-service call, as shown under the assistant's reply.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct ImageAiServiceCall {
    /// The service: "gemini" or "recraft"
    #[serde(default = "recraft")]
    pub service: String,
    /// The operation, e.g. "edit" (Gemini), "generate" or "remove_background" (Recraft)
    pub operation: String,
    /// One line for people, e.g. "Gemini gemini-nano-banana-3: edit from v1 · 2K · 1 result ·
    /// $0.05"
    pub summary: String,
    /// What it cost, in micro-dollars
    pub cost_micro_usd: i64,
    /// The prompt or instruction the assistant gave the service, for an operation that takes
    /// one (shown under "Details", not in the chat itself)
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub prompt: Option<String>,
}

fn recraft() -> String {
    "recraft".to_owned()
}

/// Formats micro-dollars as dollars, e.g. "$0.13". Amounts that aren't whole cents show three
/// decimals, e.g. "$0.035" or "$0.002".
#[must_use]
pub fn format_usd(micro_usd: i64) -> String {
    let dollars = micro_usd as f64 / 1_000_000.0;
    if micro_usd % 10_000 == 0 {
        format!("${dollars:.2}")
    } else {
        format!("${dollars:.3}")
    }
}

/// The label of variation number `n`: "Source" for 0, otherwise "v{n}".
#[must_use]
pub fn variation_label(n: i32) -> String {
    if n == 0 {
        "Source".to_owned()
    } else {
        format!("v{n}")
    }
}

make_path_parts!(ImageAiSessionListPath => "/v1/image/ai-edit/sessions");

/// Query for listing the AI copies of one image.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct ImageAiSessionListQuery {
    /// The source image
    pub source_image_id: ImageId,
}

/// The AI copies of one image: active sessions, and saved images made from it.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct ImageAiSessionListResponse {
    /// Active sessions started from the image, newest first
    pub sessions: Vec<ImageAiSessionSummary>,
    /// Images saved from sessions on the image, newest first
    pub derived_images: Vec<ImageAiDerivedImage>,
}

/// A session in [`ImageAiSessionListResponse`].
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct ImageAiSessionSummary {
    /// The session's ID
    pub id: ImageAiSessionId,
    /// When it was started
    pub created_at: DateTime<Utc>,
    /// When it last changed
    pub updated_at: DateTime<Utc>,
    /// Live variations, Source included
    pub variation_count: i64,
}

/// A saved image in [`ImageAiSessionListResponse`].
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct ImageAiDerivedImage {
    /// The new image's ID
    pub id: ImageId,
    /// Its name
    pub name: String,
    /// When it was created
    pub created_at: DateTime<Utc>,
    /// When it is published, if it is
    pub publish_at: Option<DateTime<Utc>>,
}

make_path_parts!(ImageAiSessionCreatePath => "/v1/image/{}/ai-edit/session" => ImageId);

make_path_parts!(ImageAiSessionGetPath => "/v1/image/{}/ai-edit/session/{}" => ImageId, ImageAiSessionId);

make_path_parts!(ImageAiSessionDeletePath => "/v1/image/{}/ai-edit/session/{}" => ImageId, ImageAiSessionId);

make_path_parts!(ImageAiMessagePath => "/v1/image/{}/ai-edit/session/{}/message" => ImageId, ImageAiSessionId);

/// One message to the assistant.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct ImageAiMessageRequest {
    /// What the admin wrote
    pub text: String,
    /// The painted area, as a base64 PNG: white (or any opaque paint) marks the area to change
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub mask_png_base64: Option<String>,
    /// The variation to start from; defaults to the session's current variation
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub base_variation_id: Option<ImageAiVariationId>,
}

/// The finished turn and the session after it.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct ImageAiMessageResponse {
    /// The turn, whatever its status
    pub run: ImageAiRun,
    /// The session after the turn
    pub session: ImageAiSession,
}

make_path_parts!(ImageAiRunGetPath => "/v1/image/{}/ai-edit/session/{}/run/{}" => ImageId, ImageAiSessionId, ImageAiRunId);

/// A run's progress, for polling.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct ImageAiRunStatusResponse {
    /// Running, done, failed or cancelled
    pub status: ImageAiRunStatus,
    /// What the turn is doing now
    pub status_text: Option<String>,
}

make_path_parts!(ImageAiRunCancelPath => "/v1/image/{}/ai-edit/session/{}/run/{}/cancel" => ImageId, ImageAiSessionId, ImageAiRunId);

make_path_parts!(ImageAiSetCurrentPath => "/v1/image/{}/ai-edit/session/{}/current" => ImageId, ImageAiSessionId);

/// Make a variation current.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct ImageAiSetCurrentRequest {
    /// The variation
    pub variation_id: ImageAiVariationId,
}

make_path_parts!(ImageAiVariationDeletePath => "/v1/image/{}/ai-edit/session/{}/variation/{}" => ImageId, ImageAiSessionId, ImageAiVariationId);

make_path_parts!(ImageAiSavePath => "/v1/image/{}/ai-edit/session/{}/save" => ImageId, ImageAiSessionId);

/// Save a variation as a new library image (unpublished).
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct ImageAiSaveRequest {
    /// The variation to save (not Source)
    pub variation_id: ImageAiVariationId,
    /// The new image's name
    pub name: String,
    /// Copy the source's description
    pub copy_description: bool,
    /// Copy the source's styles, age ranges and affiliations
    pub copy_styles_age_ranges: bool,
    /// Copy the source's categories
    pub copy_categories: bool,
    /// Copy the source's tags
    pub copy_tags: bool,
    /// Copy the source's premium flag
    pub copy_premium: bool,
}

/// The new image.
pub type ImageAiSaveResponse = super::super::CreateResponse<ImageId>;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn usd_formatting() {
        assert_eq!(format_usd(0), "$0.00");
        assert_eq!(format_usd(2_000), "$0.002");
        assert_eq!(format_usd(130_000), "$0.13");
        assert_eq!(format_usd(35_000), "$0.035");
        assert_eq!(format_usd(1_230_000), "$1.23");
    }

    #[test]
    fn calls_recorded_before_gemini_are_recraft() {
        let call: ImageAiServiceCall = serde_json::from_str(
            r#"{"operation": "image_to_image", "summary": "Recraft: image to image", "cost_micro_usd": 35000}"#,
        )
        .unwrap();
        assert_eq!(call.service, "recraft");
        assert!(call.prompt.is_none());
    }

    #[test]
    fn labels() {
        assert_eq!(variation_label(0), "Source");
        assert_eq!(variation_label(3), "v3");
    }
}
