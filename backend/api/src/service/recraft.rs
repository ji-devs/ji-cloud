//! The Recraft image API, used by "Edit a copy with AI" (admin images) to generate a brand-new
//! picture (text to image) when the admin wants the current one replaced outright. Edits that
//! keep the picture go to Gemini ([`crate::service::gemini`]).
//!
//! Every call is a JSON `POST` to `https://external.api.recraft.ai/v1/images/{endpoint}`. An
//! input picture is passed as a URL Recraft fetches itself (never through us); results come back
//! with `response_format: b64_json` and `image_format: png`, or as a Recraft-hosted URL to hand
//! straight to a next call. The key goes in the `Authorization` header and nowhere else. Error
//! bodies are never logged or returned (they can echo the request); only the status is kept.
//!
//! The call sits behind [`RecraftApi`] so the session logic is tested with a fake; tests never
//! call the real API. See `RECRAFT-NOTES` in the handoff for the live R&D behind these choices.

use ji_core::settings::RuntimeSettings;
use serde::Deserialize;
use shared::domain::image::generate::ImageGenerationModel;

use crate::service::generated_image::GeneratedImage;
use serde_json::{json, Value};
use std::{sync::LazyLock, time::Duration};

/// The API root
pub const BASE_URL: &str = "https://external.api.recraft.ai/v1/images";

/// How long one call may take
pub const TIMEOUT: Duration = Duration::from_secs(120);

/// The model for inpaint, outpaint and replaceBackground, which only support V3.
pub const MODEL: &str = "recraftv3";

/// The aspect ratios V4.1 generates (`size` as `w:h`), from the API reference.
pub const GENERATE_ASPECT_RATIOS: &[&str] = &[
    "1:1", "2:1", "1:2", "3:2", "2:3", "4:3", "3:4", "5:4", "4:5", "6:10", "14:10", "10:14",
    "16:9", "9:16",
];

/// The model for image to image. Tested on a library image (2026-12-21): at strength 0.3 V4.1
/// made the asked change and kept the rest almost identical, where V3 didn't make the change.
/// It charges 35 credits per result (`credits` in the answer; the pricing page lists $0.035 per
/// V4.1 image).
pub const IMAGE_TO_IMAGE_MODEL: &str = "recraftv4_1";

/// Most results one call may ask for
pub const MAX_N: u8 = 4;

/// One credit, in micro-dollars ($0.001)
pub const MICRO_USD_PER_CREDIT: i64 = 1_000;

/// One HTTP client for every call, so connections are reused.
static CLIENT: LazyLock<Option<reqwest::Client>> =
    LazyLock::new(|| reqwest::Client::builder().timeout(TIMEOUT).build().ok());

/// One Recraft operation and its parameters.
#[derive(Clone, Debug, PartialEq)]
pub enum RecraftOp {
    /// Draw a brand-new picture from the prompt alone (text to image): nothing of the current
    /// picture is kept.
    Generate {
        /// The whole picture to draw
        prompt: String,
        /// One of [`GENERATE_ASPECT_RATIOS`]
        aspect_ratio: String,
        /// The model that draws it (prompts up to 10,000 characters)
        model: ImageGenerationModel,
    },
    /// Redraw the whole picture following the prompt; `strength` 0 keeps it almost the same, 1
    /// changes it most. Drops transparency.
    ImageToImage {
        /// What the result should look like
        prompt: String,
        /// 0 to 1
        strength: f64,
        /// How many results
        n: u8,
    },
    /// Redraw the painted (white) area of the mask following the prompt.
    Inpaint {
        /// What to draw in the painted area
        prompt: String,
        /// How many results
        n: u8,
    },
    /// Remove whatever is in the painted area, filling it with the surroundings.
    EraseRegion,
    /// Keep the subject and draw a new background.
    ReplaceBackground {
        /// The new background
        prompt: String,
        /// How many results
        n: u8,
    },
    /// Make the background transparent.
    RemoveBackground,
    /// Extend the canvas by the given pixels on each side and fill it in.
    Outpaint {
        /// What the new area should contain
        prompt: String,
        /// How many results
        n: u8,
        /// Pixels to add on the left
        left: u32,
        /// Pixels to add on the right
        right: u32,
        /// Pixels to add at the top
        top: u32,
        /// Pixels to add at the bottom
        bottom: u32,
    },
    /// Sharpen and enlarge (4x linear).
    CrispUpscale,
    /// Enlarge and redraw details ($0.25 a call).
    CreativeUpscale,
}

impl RecraftOp {
    /// The operation's name, as stored in a run's `service_calls`
    #[must_use]
    pub const fn name(&self) -> &'static str {
        match self {
            Self::Generate { .. } => "generate",
            Self::ImageToImage { .. } => "image_to_image",
            Self::Inpaint { .. } => "inpaint",
            Self::EraseRegion => "erase_region",
            Self::ReplaceBackground { .. } => "replace_background",
            Self::RemoveBackground => "remove_background",
            Self::Outpaint { .. } => "outpaint",
            Self::CrispUpscale => "crisp_upscale",
            Self::CreativeUpscale => "creative_upscale",
        }
    }

    /// The words people read, e.g. "image to image"
    #[must_use]
    pub fn human_name(&self) -> String {
        self.name().replace('_', " ")
    }

    const fn endpoint(&self) -> &'static str {
        match self {
            Self::Generate { .. } => "generations",
            Self::ImageToImage { .. } => "imageToImage",
            Self::Inpaint { .. } => "inpaint",
            Self::EraseRegion => "eraseRegion",
            Self::ReplaceBackground { .. } => "replaceBackground",
            Self::RemoveBackground => "removeBackground",
            Self::Outpaint { .. } => "outpaint",
            Self::CrispUpscale => "crispUpscale",
            Self::CreativeUpscale => "creativeUpscale",
        }
    }

    /// Whether the operation starts from a picture (every one but generate)
    #[must_use]
    pub const fn takes_image(&self) -> bool {
        !matches!(self, Self::Generate { .. })
    }

    /// Whether the operation needs a mask (the painted area)
    #[must_use]
    pub const fn needs_mask(&self) -> bool {
        matches!(self, Self::Inpaint { .. } | Self::EraseRegion)
    }

    /// How many results it asks for
    #[must_use]
    pub const fn n(&self) -> u8 {
        match self {
            Self::ImageToImage { n, .. }
            | Self::Inpaint { n, .. }
            | Self::ReplaceBackground { n, .. }
            | Self::Outpaint { n, .. } => *n,
            _ => 1,
        }
    }

    /// The listed price in credits, from <https://www.recraft.ai/docs/api-reference/pricing>
    /// (checked live 2026-12-21: every response also says what it charged in `credits`, which
    /// wins). Used for calls dropped by cancel or the deadline, and as the provisional cost while
    /// a call is in flight.
    #[must_use]
    pub fn price_credits(&self) -> i64 {
        match self {
            Self::Generate { model, .. } => model.price_micro_usd() / MICRO_USD_PER_CREDIT,
            // V4.1 raster: $0.035 per image
            Self::ImageToImage { n, .. } => 35 * i64::from(*n),
            // V3 raster: $0.04 per image
            Self::Inpaint { n, .. }
            | Self::ReplaceBackground { n, .. }
            | Self::Outpaint { n, .. } => 40 * i64::from(*n),
            Self::EraseRegion => 2,
            Self::RemoveBackground => 10,
            Self::CrispUpscale => 4,
            Self::CreativeUpscale => 250,
        }
    }

    /// The listed price in micro-dollars
    #[must_use]
    pub fn price_micro_usd(&self) -> i64 {
        self.price_credits() * MICRO_USD_PER_CREDIT
    }

    /// The request body: the picture, if the operation takes one, is a URL that Recraft fetches
    /// itself (our image never passes through the API on the way in). `as_url` asks for the
    /// result as a Recraft-hosted URL (to hand straight to a next call) instead of base64.
    #[must_use]
    pub fn body(&self, image_url: Option<&str>, as_url: bool) -> Value {
        let mut body = json!({
            "response_format": if as_url { "url" } else { "b64_json" },
            "image_format": "png",
        });
        if let (Some(url), Value::Object(body)) = (image_url, &mut body) {
            body.insert("image_url".to_owned(), json!(url));
        }
        let fields = match self {
            Self::Generate {
                prompt,
                aspect_ratio,
                model,
            } => json!({
                "prompt": prompt, "n": 1, "model": model.id(), "size": aspect_ratio
            }),
            Self::ImageToImage {
                prompt,
                strength,
                n,
            } => json!({
                "prompt": prompt, "strength": strength, "n": n, "model": IMAGE_TO_IMAGE_MODEL
            }),
            Self::Inpaint { prompt, n } | Self::ReplaceBackground { prompt, n } => {
                json!({ "prompt": prompt, "n": n, "model": MODEL })
            }
            Self::Outpaint {
                prompt,
                n,
                left,
                right,
                top,
                bottom,
            } => json!({
                "prompt": prompt, "n": n, "model": MODEL,
                "expand_left": left, "expand_right": right,
                "expand_top": top, "expand_bottom": bottom,
            }),
            Self::EraseRegion
            | Self::RemoveBackground
            | Self::CrispUpscale
            | Self::CreativeUpscale => json!({}),
        };
        if let (Value::Object(body), Value::Object(fields)) = (&mut body, fields) {
            body.extend(fields);
        }
        body
    }
}

/// One result: the PNG itself, or a Recraft-hosted URL (when asked for, to chain calls).
#[derive(Clone, Debug)]
pub enum RecraftResult {
    /// The PNG, as sent
    Png(GeneratedImage),
    /// A Recraft-hosted URL, valid about 24 hours
    Url(String),
}

/// What one call came to.
#[derive(Clone, Debug)]
pub struct RecraftOutput {
    /// The results
    pub results: Vec<RecraftResult>,
    /// What it charged, when the answer says
    pub credits: Option<i64>,
}

impl RecraftOutput {
    /// The cost in micro-dollars: the charged credits, or the listed price
    #[must_use]
    pub fn cost_micro_usd(&self, op: &RecraftOp) -> i64 {
        self.credits
            .map_or_else(|| op.price_micro_usd(), |c| c * MICRO_USD_PER_CREDIT)
    }
}

/// Why a call failed. Our own words and the status only: never the body of the answer.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum RecraftError {
    /// 401 or 403: the key is wrong or not allowed this
    Unauthorized(u16),
    /// 429: too many requests just now
    Limited,
    /// The account has no credits left
    NoCredits,
    /// Another 4xx: the request needs changing (often: a picture Recraft won't take, e.g. under
    /// 256 px or over 16 MP)
    Rejected(u16),
    /// 5xx: their side
    Unavailable(u16),
    /// No answer in time
    Timeout,
    /// Couldn't connect
    NoAnswer(String),
    /// An answer with no usable picture in it
    Unusable(&'static str),
}

impl RecraftError {
    /// Plain words for the admin (and the assistant)
    #[must_use]
    pub fn describe(&self) -> String {
        match self {
            Self::Unauthorized(status) => {
                format!("Recraft refused the API key (status {status})")
            }
            Self::Limited => "Recraft is rate limiting us; try again in a minute".to_owned(),
            Self::NoCredits => "The Recraft account is out of credits".to_owned(),
            Self::Rejected(status) => format!(
                "Recraft rejected the request (status {status}). It takes pictures from 256 to 4096 px a side, up to 16 megapixels and 20 MB"
            ),
            Self::Unavailable(status) => format!("Recraft is unavailable (status {status})"),
            Self::Timeout => "Recraft took too long to answer".to_owned(),
            Self::NoAnswer(_) => "Recraft couldn't be reached".to_owned(),
            Self::Unusable(why) => format!("Recraft's answer was unusable ({why})"),
        }
    }

    /// Whether Recraft may have charged for the call anyway
    #[must_use]
    pub const fn may_have_charged(&self) -> bool {
        matches!(self, Self::Timeout | Self::NoAnswer(_) | Self::Unusable(_))
    }
}

impl std::fmt::Display for RecraftError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(&self.describe())
    }
}

/// The Recraft API.
#[allow(async_fn_in_trait)]
pub trait RecraftApi {
    /// Run one operation, on the picture at `image_url` (Recraft fetches it) for an operation
    /// that takes one. With `as_url`, the results come back as Recraft-hosted URLs instead of
    /// PNGs.
    async fn run(
        &self,
        op: &RecraftOp,
        image_url: Option<&str>,
        as_url: bool,
    ) -> Result<RecraftOutput, RecraftError>;

    /// Download a result from its Recraft-hosted URL.
    async fn download(&self, url: &str) -> Result<GeneratedImage, RecraftError>;
}

/// The Recraft API client.
pub struct Recraft {
    client: reqwest::Client,
    api_key: String,
}

impl Recraft {
    /// A client, or `None` when no API key is configured (the routes then return 501).
    #[must_use]
    pub fn new(api_key: Option<&str>) -> Option<Self> {
        let api_key = api_key.map(str::trim).filter(|key| !key.is_empty())?;
        let client = CLIENT.as_ref()?.clone();
        Some(Self {
            client,
            api_key: api_key.to_owned(),
        })
    }

    /// A client from the runtime settings (`RECRAFT_API_KEY`).
    #[must_use]
    pub fn from_settings(settings: &RuntimeSettings) -> Option<Self> {
        Self::new(settings.recraft_api_key.as_deref())
    }
}

impl RecraftApi for Recraft {
    async fn run(
        &self,
        op: &RecraftOp,
        image_url: Option<&str>,
        as_url: bool,
    ) -> Result<RecraftOutput, RecraftError> {
        let response = self
            .client
            .post(format!("{BASE_URL}/{}", op.endpoint()))
            .bearer_auth(&self.api_key)
            .json(&op.body(image_url, as_url))
            .send()
            .await
            .map_err(map_reqwest_error)?;
        let status = response.status().as_u16();
        let text = response.text().await.map_err(map_reqwest_error)?;
        if !(200..300).contains(&status) {
            log::warn!("Recraft {} returned status {status}", op.name());
        }
        read_response(status, &text)
    }

    async fn download(&self, url: &str) -> Result<GeneratedImage, RecraftError> {
        // no key: the URL is public
        let response = self
            .client
            .get(url)
            .send()
            .await
            .map_err(map_reqwest_error)?;
        let status = response.status().as_u16();
        if !(200..300).contains(&status) {
            log::warn!("downloading a Recraft picture returned status {status}");
            return Err(RecraftError::Unusable("the picture is gone"));
        }
        let bytes = response.bytes().await.map_err(map_reqwest_error)?.to_vec();
        tokio::task::spawn_blocking(move || GeneratedImage::from_any(bytes))
            .await
            .ok()
            .flatten()
            .ok_or(RecraftError::Unusable("not a picture"))
    }
}

/// reqwest errors carry the URL but never the headers or body; drop the URL too.
fn map_reqwest_error(err: reqwest::Error) -> RecraftError {
    if err.is_timeout() {
        RecraftError::Timeout
    } else {
        RecraftError::NoAnswer(err.without_url().to_string())
    }
}

/// Read the status and body of an answer: `data[]` (most operations) or `image` (erase,
/// remove background, upscales), each with `b64_json` (kept as the PNG it is) or `url`.
pub fn read_response(status: u16, body: &str) -> Result<RecraftOutput, RecraftError> {
    #[derive(Deserialize)]
    struct Answer {
        #[serde(default)]
        credits: Option<f64>,
        #[serde(default)]
        data: Vec<Image>,
        #[serde(default)]
        image: Option<Image>,
    }
    #[derive(Deserialize)]
    struct Image {
        #[serde(default)]
        b64_json: Option<String>,
        #[serde(default)]
        url: Option<String>,
    }
    if !(200..300).contains(&status) {
        // one fixed word tells an empty account apart; nothing else of the body is kept
        return Err(match status {
            _ if status == 402 || body.contains("not_enough_credits") => RecraftError::NoCredits,
            401 | 403 => RecraftError::Unauthorized(status),
            429 => RecraftError::Limited,
            500..=599 => RecraftError::Unavailable(status),
            _ => RecraftError::Rejected(status),
        });
    }
    let answer: Answer =
        serde_json::from_str(body).map_err(|_| RecraftError::Unusable("not its usual JSON"))?;
    let images: Vec<Image> = answer.data.into_iter().chain(answer.image).collect();
    if images.is_empty() {
        return Err(RecraftError::Unusable("no picture"));
    }
    let results = images
        .into_iter()
        .map(|image| match (image.b64_json, image.url) {
            (Some(b64), _) => {
                let png =
                    base64::decode(b64.trim()).map_err(|_| RecraftError::Unusable("not base64"))?;
                GeneratedImage::from_png(png)
                    .map(RecraftResult::Png)
                    .ok_or(RecraftError::Unusable("not a PNG"))
            }
            (None, Some(url)) if url.starts_with("https://") => Ok(RecraftResult::Url(url)),
            _ => Err(RecraftError::Unusable("no picture")),
        })
        .collect::<Result<Vec<_>, _>>()?;
    Ok(RecraftOutput {
        results,
        // a paid result is never thrown away over a fractional number
        credits: answer.credits.map(|c| c.ceil() as i64),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::service::generated_image::encode_rgba;

    fn tiny_png(alpha: u8) -> Vec<u8> {
        let image = image::RgbaImage::from_pixel(3, 2, image::Rgba([10, 20, 30, alpha]));
        encode_rgba(image).unwrap().png
    }

    fn rgb_png() -> Vec<u8> {
        let mut png = Vec::new();
        image::DynamicImage::ImageRgb8(image::RgbImage::new(5, 4))
            .write_to(&mut png, image::ImageOutputFormat::Png)
            .unwrap();
        png
    }

    #[test]
    fn keeps_b64_pngs_as_sent_and_urls() {
        let png = rgb_png();
        let body =
            json!({ "credits": 35, "data": [{ "b64_json": base64::encode(&png) }] }).to_string();
        let out = read_response(200, &body).unwrap();
        assert_eq!(out.credits, Some(35));
        match &out.results[0] {
            RecraftResult::Png(image) => {
                assert_eq!(image.png, png);
                assert_eq!((image.width, image.height, image.has_alpha), (5, 4, false));
            }
            RecraftResult::Url(_) => panic!("expected a PNG"),
        }
        let body = json!({ "credits": 10, "image": { "url": "https://img.recraft.ai/x.png" } })
            .to_string();
        let out = read_response(200, &body).unwrap();
        assert!(
            matches!(&out.results[0], RecraftResult::Url(u) if u == "https://img.recraft.ai/x.png")
        );
        assert_eq!(out.cost_micro_usd(&RecraftOp::RemoveBackground), 10_000);
        // credits missing: the listed price
        let body = json!({ "image": { "b64_json": base64::encode(tiny_png(0)) } }).to_string();
        let out = read_response(200, &body).unwrap();
        assert_eq!(out.cost_micro_usd(&RecraftOp::RemoveBackground), 10_000);
    }

    #[test]
    fn errors_keep_only_the_status() {
        assert!(matches!(
            read_response(400, r#"{"code":"not_enough_credits"}"#),
            Err(RecraftError::NoCredits)
        ));
        assert!(matches!(
            read_response(401, "secret echo"),
            Err(RecraftError::Unauthorized(401))
        ));
        assert!(matches!(read_response(429, ""), Err(RecraftError::Limited)));
        assert!(matches!(
            read_response(503, ""),
            Err(RecraftError::Unavailable(503))
        ));
        assert!(matches!(
            read_response(400, "x"),
            Err(RecraftError::Rejected(400))
        ));
        assert!(matches!(
            read_response(200, r#"{"data": []}"#),
            Err(RecraftError::Unusable("no picture"))
        ));
        assert!(matches!(
            read_response(200, r#"{"data": [{"b64_json": "@@"}]}"#),
            Err(RecraftError::Unusable("not base64"))
        ));
        assert!(matches!(
            read_response(200, r#"{"data": [{"b64_json": "aGVsbG8="}]}"#),
            Err(RecraftError::Unusable("not a PNG"))
        ));
        assert!(!RecraftError::Rejected(400).describe().contains("secret"));
    }

    #[test]
    fn request_bodies() {
        let body = RecraftOp::ImageToImage {
            prompt: "beach ball".into(),
            strength: 0.45,
            n: 1,
        }
        .body(
            Some("https://uploads.example/media/global/x/original.png"),
            false,
        );
        assert_eq!(body["model"], "recraftv4_1");
        assert_eq!(body["n"], 1);
        assert_eq!(body["response_format"], "b64_json");
        assert_eq!(body["image_format"], "png");
        assert_eq!(
            body["image_url"],
            "https://uploads.example/media/global/x/original.png"
        );
        let body = RecraftOp::ImageToImage {
            prompt: "x".into(),
            strength: 0.3,
            n: 1,
        }
        .body(Some("https://a"), true);
        assert_eq!(body["response_format"], "url");
        let body = RecraftOp::RemoveBackground.body(Some("https://a"), false);
        assert!(body.get("model").is_none());
        // text to image: no picture in, V4.1, the size as an aspect ratio
        let body = RecraftOp::Generate {
            prompt: "a lion".into(),
            aspect_ratio: "3:2".into(),
            model: ImageGenerationModel::Standard,
        }
        .body(None, false);
        assert!(body.get("image_url").is_none());
        assert_eq!(body["model"], "recraftv4_1");
        assert_eq!(body["size"], "3:2");
        assert_eq!(body["n"], 1);
        assert_eq!(body["image_format"], "png");
    }

    #[test]
    fn prices() {
        assert_eq!(
            RecraftOp::ImageToImage {
                prompt: String::new(),
                strength: 0.3,
                n: 1
            }
            .price_micro_usd(),
            35_000
        );
        assert_eq!(RecraftOp::RemoveBackground.price_micro_usd(), 10_000);
    }

    #[test]
    fn no_key_means_not_configured() {
        assert!(Recraft::new(None).is_none());
        assert!(Recraft::new(Some(" ")).is_none());
        assert!(Recraft::new(Some("key")).is_some());
    }
}
