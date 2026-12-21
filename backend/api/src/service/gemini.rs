//! The Gemini image API ("Nano Banana"), used by "Edit a copy with AI" (admin images) for every
//! edit that keeps the picture: change a colour, add or remove something, restyle it.
//!
//! One call is a `POST` to
//! `https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` with the
//! picture as `fileData.fileUri`: a URL (public, or presigned for an hour) that Google fetches
//! itself, so our image never passes through the API on the way in. Google fetches up to 15 MB
//! that way. The result comes back as base64 in the answer (`inlineData`): PNG when the
//! background is transparent, JPEG otherwise (re-encoded here as PNG, the format every version
//! is stored in).
//!
//! The key goes in the `x-goog-api-key` header and nowhere else. Error bodies are never returned
//! (they can echo the request): only the status and Google's one-word error status are kept, and
//! the message is logged with any URL in it removed.
//!
//! The call sits behind [`GeminiApi`] so the session logic is tested with a fake; tests never
//! call the real API.

use ji_core::settings::RuntimeSettings;
use serde::Deserialize;
use serde_json::{json, Value};
use std::{sync::LazyLock, time::Duration};

use crate::service::generated_image::GeneratedImage;

/// The API root
pub const BASE_URL: &str = "https://generativelanguage.googleapis.com/v1beta/models";

/// How long one call may take (a 4K edit with thinking can take a minute or two)
pub const TIMEOUT: Duration = Duration::from_secs(180);

/// The aspect ratios the Nano Banana models take (`imageConfig.aspectRatio`)
pub const ASPECT_RATIOS: &[&str] = &[
    "1:1", "1:4", "1:8", "2:3", "3:2", "3:4", "4:1", "4:3", "4:5", "5:4", "8:1", "9:16", "16:9",
    "21:9",
];

/// One HTTP client for every call, so connections are reused.
static CLIENT: LazyLock<Option<reqwest::Client>> =
    LazyLock::new(|| reqwest::Client::builder().timeout(TIMEOUT).build().ok());

/// The most Gemini fetches from a URL (Google's limit is 15 MB; this leaves a margin for MB vs
/// MiB). A bigger picture is refused with 400 "Content from the provided URL exceeded the size
/// limit".
pub const MAX_URL_BYTES: u64 = 14_500_000;

/// The output size (`imageConfig.imageSize`): 1K is 1024 px on the long side of a square, 2K
/// 2048, 4K 4096.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ImageSize {
    /// About 1024 px
    K1,
    /// About 2048 px
    K2,
    /// About 4096 px. Never chosen: Jigzi shows pictures at most 1920×1080, and a 4K PNG with
    /// transparency is over [`MAX_URL_BYTES`], so it couldn't be edited again.
    K4,
}

impl ImageSize {
    /// The size to ask for when the new version will be `width`×`height` (it's fitted to exactly
    /// that afterwards): 1K up to 1400 px on the long side, otherwise 2K (never more: Jigzi shows
    /// pictures at most 1920×1080).
    ///
    /// Go by that target, never by what Gemini drew last: a 1K or 2K result is up to 1376 or
    /// 2752 px long (at 16:9 or 9:16), so sizing each edit from the last result would climb a size
    /// each time, until a version is too big for Gemini to fetch.
    #[must_use]
    pub const fn for_target(width: u32, height: u32) -> Self {
        let long = if width > height { width } else { height };
        if long <= 1400 {
            Self::K1
        } else {
            Self::K2
        }
    }

    /// The API's value (upper case: "1k" is rejected)
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::K1 => "1K",
            Self::K2 => "2K",
            Self::K4 => "4K",
        }
    }

    /// The output tokens one image of this size is billed as
    #[must_use]
    pub const fn image_tokens(self) -> u64 {
        match self {
            Self::K1 => 1_120,
            Self::K2 => 1_680,
            Self::K4 => 3_780,
        }
    }
}

/// One edit: Gemini sees the picture and follows the instruction.
#[derive(Clone, Debug, PartialEq)]
pub struct GeminiEdit {
    /// What to change, in plain words (Gemini sees the picture, so this says only the change and
    /// what to keep)
    pub instruction: String,
    /// One of [`ASPECT_RATIOS`]: the nearest to the picture's own, so the frame doesn't change.
    /// `None` (the picture's size isn't known) leaves it to Gemini.
    pub aspect_ratio: Option<&'static str>,
    /// The output size
    pub image_size: ImageSize,
    /// Ask for a transparent background (a sticker): the result is a PNG with alpha
    pub transparent: bool,
}

impl GeminiEdit {
    /// The request body, with the picture as a URL Google fetches
    #[must_use]
    pub fn body(&self, image_url: &str) -> Value {
        let mut image_config = json!({ "imageSize": self.image_size.as_str() });
        if let Some(ratio) = self.aspect_ratio {
            image_config["aspectRatio"] = json!(ratio);
        }
        if self.transparent {
            image_config["background"] = json!("TRANSPARENT");
        }
        json!({
            "contents": [{
                "role": "user",
                "parts": [
                    { "fileData": { "mimeType": "image/png", "fileUri": image_url } },
                    { "text": self.instruction },
                ]
            }],
            "generationConfig": {
                "responseModalities": ["TEXT", "IMAGE"],
                "imageConfig": image_config,
            }
        })
    }
}

/// What a model charges, in micro-dollars per token (= dollars per million tokens).
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct GeminiPrices {
    /// Input (text and pictures)
    pub input: f64,
    /// Text and thinking output
    pub text_output: f64,
    /// Image output
    pub image_output: f64,
}

/// Nano Banana 3's standard (paid tier) prices, from its model page (checked 2026-12-21).
pub const NANO_BANANA_3_PRICES: GeminiPrices = GeminiPrices {
    input: 1.5,
    text_output: 7.5,
    image_output: 30.0,
};

/// A model's prices. Only Nano Banana 3's are known, so every model is costed at them: when
/// `GEMINI_IMAGE_MODEL` names a model priced differently, add a `match` on `model` here.
#[must_use]
pub const fn prices(_model: &str) -> GeminiPrices {
    NANO_BANANA_3_PRICES
}

/// The tokens one call was billed for, from `usageMetadata`.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct GeminiUsage {
    /// Input tokens (the instruction and the picture)
    pub input: u64,
    /// Text and thinking output tokens
    pub text_output: u64,
    /// Image output tokens
    pub image_output: u64,
}

impl GeminiUsage {
    /// The cost in micro-dollars, rounded up
    #[must_use]
    #[allow(clippy::cast_precision_loss)] // token counts are far below 2^52
    pub fn cost_micro_usd(&self, prices: GeminiPrices) -> i64 {
        let cost = self.input as f64 * prices.input
            + self.text_output as f64 * prices.text_output
            + self.image_output as f64 * prices.image_output;
        cost.ceil() as i64
    }
}

impl GeminiEdit {
    /// The listed price in micro-dollars: the output image at its size, plus an allowance for the
    /// input (a picture is 1,120 tokens) and thinking. Used for calls dropped by cancel or the
    /// deadline, and as the provisional cost while a call is in flight; the answer's
    /// `usageMetadata` wins.
    #[must_use]
    pub fn price_micro_usd(&self, prices: GeminiPrices) -> i64 {
        GeminiUsage {
            input: 1_500,
            text_output: 1_000,
            image_output: self.image_size.image_tokens(),
        }
        .cost_micro_usd(prices)
    }
}

/// What one call came to.
#[derive(Clone, Debug)]
pub struct GeminiOutput {
    /// The picture, as PNG; `None` when Gemini answered without one (see `finish_reason`)
    pub image: Option<GeneratedImage>,
    /// Why the answer ended when it isn't `STOP`, e.g. `IMAGE_SAFETY`, or the prompt's block
    /// reason
    pub finish_reason: Option<String>,
    /// Any text Gemini sent with it
    pub text: Option<String>,
    /// What it was billed, when the answer says
    pub usage: Option<GeminiUsage>,
}

impl GeminiOutput {
    /// The cost in micro-dollars: the billed tokens, or the listed price
    #[must_use]
    pub fn cost_micro_usd(&self, edit: &GeminiEdit, prices: GeminiPrices) -> i64 {
        self.usage.map_or_else(
            || edit.price_micro_usd(prices),
            |usage| usage.cost_micro_usd(prices),
        )
    }
}

/// Why a call failed. Our own words, the status and Google's one-word status only.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum GeminiError {
    /// 401 or 403: the key is wrong, or not allowed this model
    Unauthorized(u16),
    /// 429: over the rate limit or quota
    Limited,
    /// 400 `FAILED_PRECONDITION`: the project can't use the model (usually: billing isn't on;
    /// Nano Banana 3 has no free tier)
    NotEnabled,
    /// 402: the billing account's Gemini prepaid credits are used up (every key on it stops
    /// until credits are bought in AI Studio)
    NoCredits,
    /// Another 4xx: the request needs changing (often: Google couldn't fetch the picture, or it's
    /// over 15 MB). The second field is Google's status word, e.g. `INVALID_ARGUMENT`.
    Rejected(u16, String),
    /// 5xx: their side
    Unavailable(u16),
    /// No answer in time
    Timeout,
    /// Couldn't connect
    NoAnswer(String),
    /// An answer we couldn't read
    Unusable(&'static str),
}

impl GeminiError {
    /// Plain words for the admin (and the assistant)
    #[must_use]
    pub fn describe(&self) -> String {
        match self {
            Self::Unauthorized(status) => {
                format!("Gemini refused the API key (status {status})")
            }
            Self::Limited => "Gemini is rate limiting us; try again in a minute".to_owned(),
            Self::NotEnabled => {
                "Gemini isn't enabled for this key's project (is billing on?)".to_owned()
            }
            Self::NoCredits => {
                "The Gemini account is out of prepaid credits (buy more in AI Studio → Billing)"
                    .to_owned()
            }
            Self::Rejected(status, word) => format!(
                "Gemini rejected the request (status {status}{}). It fetches the picture by URL, up to 15 MB",
                if word.is_empty() { String::new() } else { format!(", {word}") }
            ),
            Self::Unavailable(status) => format!("Gemini is unavailable (status {status})"),
            Self::Timeout => "Gemini took too long to answer".to_owned(),
            Self::NoAnswer(_) => "Gemini couldn't be reached".to_owned(),
            Self::Unusable(why) => format!("Gemini's answer was unusable ({why})"),
        }
    }

    /// Whether Gemini may have charged for the call anyway
    #[must_use]
    pub const fn may_have_charged(&self) -> bool {
        matches!(self, Self::Timeout | Self::NoAnswer(_) | Self::Unusable(_))
    }
}

impl std::fmt::Display for GeminiError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(&self.describe())
    }
}

/// The Gemini image API.
#[allow(async_fn_in_trait)]
pub trait GeminiApi {
    /// The model, e.g. `gemini-nano-banana-3`
    fn model(&self) -> &str;

    /// Edit the picture at `image_url` (Google fetches it).
    async fn edit(&self, edit: &GeminiEdit, image_url: &str) -> Result<GeminiOutput, GeminiError>;
}

/// The Gemini API client.
pub struct Gemini {
    client: reqwest::Client,
    api_key: String,
    model: String,
}

impl Gemini {
    /// A client, or `None` when no API key is configured.
    #[must_use]
    pub fn new(api_key: Option<&str>, model: &str) -> Option<Self> {
        let api_key = api_key.map(str::trim).filter(|key| !key.is_empty())?;
        let client = CLIENT.as_ref()?.clone();
        Some(Self {
            client,
            api_key: api_key.to_owned(),
            model: model.trim().to_owned(),
        })
    }

    /// A client from the runtime settings (`GEMINI_API_KEY`, `GEMINI_IMAGE_MODEL`).
    #[must_use]
    pub fn from_settings(settings: &RuntimeSettings) -> Option<Self> {
        Self::new(
            settings.gemini_api_key.as_deref(),
            &settings.gemini_image_model,
        )
    }
}

impl GeminiApi for Gemini {
    fn model(&self) -> &str {
        &self.model
    }

    async fn edit(&self, edit: &GeminiEdit, image_url: &str) -> Result<GeminiOutput, GeminiError> {
        let response = self
            .client
            .post(format!("{BASE_URL}/{}:generateContent", self.model))
            .header("x-goog-api-key", &self.api_key)
            .json(&edit.body(image_url))
            .send()
            .await
            .map_err(map_reqwest_error)?;
        let status = response.status().as_u16();
        let text = response.text().await.map_err(map_reqwest_error)?;
        if !(200..300).contains(&status) {
            log::warn!(
                "Gemini {} returned status {status}: {}",
                self.model,
                error_message_for_log(&text)
            );
            return Err(read_error(status, &text));
        }
        // decoding base64 and re-encoding a JPEG as PNG is CPU work
        tokio::task::spawn_blocking(move || read_response(&text))
            .await
            .map_err(|_| GeminiError::Unusable("couldn't read it"))?
    }
}

/// reqwest errors carry the URL but never the headers or body; drop the URL too.
fn map_reqwest_error(err: reqwest::Error) -> GeminiError {
    if err.is_timeout() {
        GeminiError::Timeout
    } else {
        GeminiError::NoAnswer(err.without_url().to_string())
    }
}

#[derive(Deserialize, Default)]
#[serde(default)]
struct ErrorBody {
    error: ErrorDetail,
}

#[derive(Deserialize, Default)]
#[serde(default)]
struct ErrorDetail {
    message: String,
    status: String,
}

/// An error answer: the status and Google's one-word status (e.g. `INVALID_ARGUMENT`).
#[must_use]
pub fn read_error(status: u16, body: &str) -> GeminiError {
    let word: String = serde_json::from_str::<ErrorBody>(body)
        .map(|b| b.error.status)
        .unwrap_or_default()
        .chars()
        .filter(|c| c.is_ascii_uppercase() || *c == '_')
        .take(40)
        .collect();
    match status {
        401 | 403 => GeminiError::Unauthorized(status),
        402 => GeminiError::NoCredits,
        429 => GeminiError::Limited,
        400 if word == "FAILED_PRECONDITION" => GeminiError::NotEnabled,
        500..=599 => GeminiError::Unavailable(status),
        _ => GeminiError::Rejected(status, word),
    }
}

/// Google's error message, for the log only: at most 300 characters, with every URL (a
/// presigned one carries a signature) replaced.
#[must_use]
pub fn error_message_for_log(body: &str) -> String {
    let message = serde_json::from_str::<ErrorBody>(body)
        .map(|b| b.error.message)
        .unwrap_or_default();
    message
        .split_whitespace()
        .map(|word| if word.contains("://") { "<url>" } else { word })
        .collect::<Vec<_>>()
        .join(" ")
        .chars()
        .take(300)
        .collect()
}

/// Read a successful answer: the last image part that isn't a thought (interim "thought"
/// images come first), any text, the finish or block reason and the billed tokens.
#[allow(clippy::too_many_lines)] // mostly the answer's shape
pub fn read_response(body: &str) -> Result<GeminiOutput, GeminiError> {
    #[derive(Deserialize, Default)]
    #[serde(default, rename_all = "camelCase")]
    struct Answer {
        candidates: Vec<Candidate>,
        prompt_feedback: Option<PromptFeedback>,
        usage_metadata: Option<Usage>,
    }
    #[derive(Deserialize, Default)]
    #[serde(default, rename_all = "camelCase")]
    struct Candidate {
        content: Option<Content>,
        finish_reason: Option<String>,
    }
    #[derive(Deserialize, Default)]
    #[serde(default)]
    struct Content {
        parts: Vec<Part>,
    }
    #[derive(Deserialize, Default)]
    #[serde(default, rename_all = "camelCase")]
    struct Part {
        text: Option<String>,
        inline_data: Option<InlineData>,
        thought: bool,
    }
    #[derive(Deserialize, Default)]
    #[serde(default, rename_all = "camelCase")]
    struct InlineData {
        mime_type: String,
        data: String,
    }
    #[derive(Deserialize, Default)]
    #[serde(default, rename_all = "camelCase")]
    struct PromptFeedback {
        block_reason: Option<String>,
    }
    #[derive(Deserialize, Default)]
    #[serde(default, rename_all = "camelCase")]
    struct Usage {
        prompt_token_count: u64,
        candidates_token_count: u64,
        thoughts_token_count: u64,
        candidates_tokens_details: Vec<ModalityCount>,
    }
    #[derive(Deserialize, Default)]
    #[serde(default, rename_all = "camelCase")]
    struct ModalityCount {
        modality: String,
        token_count: u64,
    }

    let answer: Answer =
        serde_json::from_str(body).map_err(|_| GeminiError::Unusable("not its usual JSON"))?;

    let usage = answer.usage_metadata.map(|u| {
        let image: u64 = u
            .candidates_tokens_details
            .iter()
            .filter(|d| d.modality == "IMAGE")
            .map(|d| d.token_count)
            .sum();
        // without a breakdown, every output token is costed as image (the dearer rate)
        let image = if u.candidates_tokens_details.is_empty() {
            u.candidates_token_count
        } else {
            image
        };
        GeminiUsage {
            input: u.prompt_token_count,
            text_output: u.candidates_token_count.saturating_sub(image) + u.thoughts_token_count,
            image_output: image,
        }
    });

    let candidate = answer.candidates.into_iter().next().unwrap_or_default();
    let parts = candidate.content.unwrap_or_default().parts;
    let text = parts
        .iter()
        .filter(|p| !p.thought)
        .filter_map(|p| p.text.as_deref())
        .collect::<Vec<_>>()
        .join("\n");
    let picture = parts
        .into_iter()
        .rev()
        .filter(|p| !p.thought)
        .filter_map(|p| p.inline_data)
        .find(|d| d.mime_type.starts_with("image/"));
    let image = match picture {
        Some(data) => {
            let bytes = base64::decode(data.data.trim())
                .map_err(|_| GeminiError::Unusable("not base64"))?;
            Some(GeneratedImage::from_any(bytes).ok_or(GeminiError::Unusable("not a picture"))?)
        }
        None => None,
    };
    let finish_reason = answer
        .prompt_feedback
        .and_then(|f| f.block_reason)
        .or(candidate.finish_reason)
        .filter(|reason| reason != "STOP");
    Ok(GeminiOutput {
        image,
        finish_reason,
        text: (!text.trim().is_empty()).then(|| text.trim().to_owned()),
        usage,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::service::generated_image::encode_rgba;

    fn edit() -> GeminiEdit {
        GeminiEdit {
            instruction: "make the iris green".into(),
            aspect_ratio: Some("3:2"),
            image_size: ImageSize::K1,
            transparent: false,
        }
    }

    #[test]
    fn request_body() {
        let body = edit().body("https://uploads.example/media/global/x/original.png");
        let parts = &body["contents"][0]["parts"];
        assert_eq!(
            parts[0]["fileData"]["fileUri"],
            "https://uploads.example/media/global/x/original.png"
        );
        assert_eq!(parts[0]["fileData"]["mimeType"], "image/png");
        assert_eq!(parts[1]["text"], "make the iris green");
        // the picture goes by URL only: no inline bytes
        assert!(parts[0].get("inlineData").is_none());
        let config = &body["generationConfig"];
        assert_eq!(config["responseModalities"], json!(["TEXT", "IMAGE"]));
        assert_eq!(config["imageConfig"]["aspectRatio"], "3:2");
        assert_eq!(config["imageConfig"]["imageSize"], "1K");
        assert!(config["imageConfig"].get("background").is_none());
        let unknown_size = GeminiEdit {
            aspect_ratio: None,
            ..edit()
        }
        .body("https://a");
        assert!(unknown_size["generationConfig"]["imageConfig"]
            .get("aspectRatio")
            .is_none());
        let transparent = GeminiEdit {
            transparent: true,
            ..edit()
        }
        .body("https://a");
        assert_eq!(
            transparent["generationConfig"]["imageConfig"]["background"],
            "TRANSPARENT"
        );
    }

    #[test]
    fn sizes() {
        assert_eq!(ImageSize::for_target(0, 0), ImageSize::K1);
        assert_eq!(ImageSize::for_target(384, 256), ImageSize::K1);
        // a 1K result at 9:16 (seen live): still 1K
        assert_eq!(ImageSize::for_target(756, 1344), ImageSize::K1);
        assert_eq!(ImageSize::for_target(1500, 2000), ImageSize::K2);
        // never 4K
        assert_eq!(ImageSize::for_target(3060, 5440), ImageSize::K2);
    }

    #[test]
    fn reads_the_final_picture_and_usage() {
        let png = encode_rgba(image::RgbaImage::from_pixel(
            6,
            4,
            image::Rgba([1, 2, 3, 255]),
        ))
        .unwrap()
        .png;
        let body = json!({
            "candidates": [{
                "content": { "parts": [
                    { "thought": true, "inlineData": { "mimeType": "image/png", "data": "@@not-even-base64" } },
                    { "text": "Here you go." },
                    { "inlineData": { "mimeType": "image/png", "data": base64::encode(&png) }, "thoughtSignature": "x" }
                ]},
                "finishReason": "STOP"
            }],
            "usageMetadata": {
                "promptTokenCount": 1300,
                "candidatesTokenCount": 1130,
                "thoughtsTokenCount": 400,
                "candidatesTokensDetails": [
                    { "modality": "IMAGE", "tokenCount": 1120 },
                    { "modality": "TEXT", "tokenCount": 10 }
                ]
            }
        })
        .to_string();
        let out = read_response(&body).unwrap();
        let image = out.image.as_ref().unwrap();
        assert_eq!(image.png, png);
        assert_eq!((image.width, image.height), (6, 4));
        assert_eq!(out.text.as_deref(), Some("Here you go."));
        assert_eq!(out.finish_reason, None);
        assert_eq!(
            out.usage,
            Some(GeminiUsage {
                input: 1300,
                text_output: 410,
                image_output: 1120
            })
        );
        // 1300 x 1.5 + 410 x 7.5 + 1120 x 30 = 1950 + 3075 + 33600
        assert_eq!(out.cost_micro_usd(&edit(), NANO_BANANA_3_PRICES), 38_625);
    }

    #[test]
    fn jpeg_results_are_stored_as_png() {
        let mut jpeg = Vec::new();
        image::DynamicImage::ImageRgb8(image::RgbImage::new(8, 6))
            .write_to(&mut jpeg, image::ImageOutputFormat::Jpeg(90))
            .unwrap();
        let body = json!({ "candidates": [{ "content": { "parts": [
            { "inlineData": { "mimeType": "image/jpeg", "data": base64::encode(&jpeg) } }
        ]}}]})
        .to_string();
        let image = read_response(&body).unwrap().image.unwrap();
        assert!(crate::service::generated_image::png_info(&image.png).is_some());
        assert_eq!((image.width, image.height), (8, 6));
    }

    #[test]
    fn no_picture_says_why() {
        let body = json!({
            "candidates": [{ "content": { "parts": [{ "text": "I can't do that." }] }, "finishReason": "IMAGE_SAFETY" }],
            "usageMetadata": { "promptTokenCount": 1200 }
        })
        .to_string();
        let out = read_response(&body).unwrap();
        assert!(out.image.is_none());
        assert_eq!(out.finish_reason.as_deref(), Some("IMAGE_SAFETY"));
        assert_eq!(out.cost_micro_usd(&edit(), NANO_BANANA_3_PRICES), 1_800);
        let body = json!({ "promptFeedback": { "blockReason": "PROHIBITED_CONTENT" } }).to_string();
        let out = read_response(&body).unwrap();
        assert_eq!(out.finish_reason.as_deref(), Some("PROHIBITED_CONTENT"));
        // no usage: the listed price
        assert_eq!(
            out.cost_micro_usd(&edit(), NANO_BANANA_3_PRICES),
            edit().price_micro_usd(NANO_BANANA_3_PRICES)
        );
    }

    #[test]
    fn errors_keep_only_the_status() {
        let body = |status: &str, message: &str| {
            json!({ "error": { "code": 400, "status": status, "message": message } }).to_string()
        };
        assert_eq!(
            read_error(
                400,
                &body(
                    "INVALID_ARGUMENT",
                    "Cannot fetch https://x.test/a?sig=SECRET"
                )
            ),
            GeminiError::Rejected(400, "INVALID_ARGUMENT".into())
        );
        assert_eq!(
            read_error(400, &body("FAILED_PRECONDITION", "billing")),
            GeminiError::NotEnabled
        );
        assert_eq!(read_error(403, "x"), GeminiError::Unauthorized(403));
        // the answer for an empty prepaid balance (seen live, 2026-12-21)
        assert_eq!(
            read_error(
                402,
                &json!({ "error": { "code": 402, "status": "RESOURCE_EXHAUSTED", "message": "Your prepayment credits are depleted." } }).to_string()
            ),
            GeminiError::NoCredits
        );
        assert_eq!(read_error(429, ""), GeminiError::Limited);
        assert_eq!(read_error(503, ""), GeminiError::Unavailable(503));
        assert_eq!(
            read_error(404, "<html>"),
            GeminiError::Rejected(404, String::new())
        );
        let logged = error_message_for_log(&body(
            "INVALID_ARGUMENT",
            "Cannot fetch https://x.test/a?sig=SECRET right now",
        ));
        assert_eq!(logged, "Cannot fetch <url> right now");
        assert!(!GeminiError::Rejected(400, "INVALID_ARGUMENT".into())
            .describe()
            .contains("SECRET"));
        assert!(matches!(
            read_response("not json"),
            Err(GeminiError::Unusable(_))
        ));
    }

    #[test]
    fn listed_price() {
        // 1500 x 1.5 + 1000 x 7.5 + 1120 x 30
        assert_eq!(edit().price_micro_usd(NANO_BANANA_3_PRICES), 43_350);
    }

    #[test]
    fn no_key_means_not_configured() {
        assert!(Gemini::new(None, "gemini-nano-banana-3").is_none());
        assert!(Gemini::new(Some(" "), "gemini-nano-banana-3").is_none());
        assert_eq!(
            Gemini::new(Some("key"), " gemini-nano-banana-3 ")
                .unwrap()
                .model(),
            "gemini-nano-banana-3"
        );
    }
}
