//! The Recraft image API, used by "Edit a copy with AI" (admin images).
//!
//! Every call is a JSON `POST` to `https://external.api.recraft.ai/v1/images/{endpoint}` with the
//! picture (and mask) as data URLs, `response_format: b64_json` and `image_format: png`, so the
//! result comes back in the answer itself: no result URL is ever fetched. The key goes in the
//! `Authorization` header and nowhere else. Error bodies are never logged or returned (they can
//! echo the request); only the status is kept.
//!
//! The call sits behind [`RecraftApi`] so the session logic is tested with a fake; tests never
//! call the real API. See `RECRAFT-NOTES` in the handoff for the live R&D behind these choices.

use ji_core::settings::RuntimeSettings;
use serde::Deserialize;
use serde_json::{json, Value};
use std::{sync::LazyLock, time::Duration};

/// The API root
pub const BASE_URL: &str = "https://external.api.recraft.ai/v1/images";

/// How long one call may take
pub const TIMEOUT: Duration = Duration::from_secs(120);

/// The model for inpaint, outpaint and replaceBackground, which only support V3.
pub const MODEL: &str = "recraftv3";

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
    /// The operation's name, as stored in `recraft_calls` and offered as a tool
    #[must_use]
    pub const fn name(&self) -> &'static str {
        match self {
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

    /// The request body, with the picture and mask as data URLs
    #[must_use]
    pub fn body(&self, image_png: &[u8], mask_png: Option<&[u8]>) -> Value {
        let mut body = json!({
            "image_url": data_url(image_png),
            "response_format": "b64_json",
            "image_format": "png",
        });
        let fields = match self {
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
            if let Some(mask) = mask_png.filter(|_| self.needs_mask()) {
                body.insert("mask_url".to_owned(), Value::String(data_url(mask)));
            }
        }
        body
    }
}

fn data_url(png: &[u8]) -> String {
    format!("data:image/png;base64,{}", base64::encode(png))
}

/// A result, decoded to RGBA and encoded again as PNG.
#[derive(Clone, Debug)]
pub struct RecraftImage {
    /// The PNG
    pub png: Vec<u8>,
    /// Width in pixels
    pub width: u32,
    /// Height in pixels
    pub height: u32,
    /// Whether at least one pixel is not fully opaque
    pub has_alpha: bool,
}

/// What one call came to.
#[derive(Clone, Debug)]
pub struct RecraftOutput {
    /// The results
    pub images: Vec<RecraftImage>,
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
    /// Another 4xx: the request needs changing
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
            Self::Rejected(status) => {
                format!("Recraft rejected the request (status {status})")
            }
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
    /// Run one operation on a PNG (and mask, for the operations that take one).
    async fn run(
        &self,
        op: &RecraftOp,
        image_png: &[u8],
        mask_png: Option<&[u8]>,
    ) -> Result<RecraftOutput, RecraftError>;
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
        image_png: &[u8],
        mask_png: Option<&[u8]>,
    ) -> Result<RecraftOutput, RecraftError> {
        // the request's base64 is freed once it's built, the answer's text once it's read: the
        // API runs with little memory
        let request = self
            .client
            .post(format!("{BASE_URL}/{}", op.endpoint()))
            .bearer_auth(&self.api_key)
            .json(&op.body(image_png, mask_png));
        let response = request.send().await.map_err(map_reqwest_error)?;
        let status = response.status().as_u16();
        let text = response.text().await.map_err(map_reqwest_error)?;
        if !(200..300).contains(&status) {
            log::warn!("Recraft {} returned status {status}", op.name());
        }
        let raw = read_response(status, &text);
        drop(text);
        let raw = raw?;
        tokio::task::spawn_blocking(move || decode_output(raw))
            .await
            .map_err(|_| RecraftError::Unusable("decoding failed"))?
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

/// An answer's pictures (still encoded) and credits.
#[derive(Debug, PartialEq, Eq)]
pub struct RawOutput {
    /// The pictures as the service sent them
    pub images: Vec<Vec<u8>>,
    /// What it charged, when it says
    pub credits: Option<i64>,
}

/// Read the status and body of an answer: `data[]` (most operations) or `image` (erase,
/// remove background, upscales).
pub fn read_response(status: u16, body: &str) -> Result<RawOutput, RecraftError> {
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
        b64_json: String,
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
    let images = images
        .into_iter()
        .map(|image| {
            base64::decode(image.b64_json.trim())
                .map_err(|_| RecraftError::Unusable("not base64"))
                .and_then(|bytes| {
                    if bytes.is_empty() {
                        Err(RecraftError::Unusable("an empty picture"))
                    } else {
                        Ok(bytes)
                    }
                })
        })
        .collect::<Result<Vec<_>, _>>()?;
    Ok(RawOutput {
        images,
        // a paid result is never thrown away over a fractional number
        credits: answer.credits.map(|c| c.ceil() as i64),
    })
}

/// Decode every picture to RGBA, then encode it as PNG with its size and `has_alpha`. Blocking:
/// run it in `spawn_blocking`.
pub fn decode_output(raw: RawOutput) -> Result<RecraftOutput, RecraftError> {
    let images = raw
        .images
        .into_iter()
        .map(|bytes| decode_image(&bytes))
        .collect::<Result<Vec<_>, _>>()?;
    Ok(RecraftOutput {
        images,
        credits: raw.credits,
    })
}

/// Decode one picture (PNG, JPEG or WebP) to RGBA and encode it again as PNG.
pub fn decode_image(bytes: &[u8]) -> Result<RecraftImage, RecraftError> {
    let image =
        image::load_from_memory(bytes).map_err(|_| RecraftError::Unusable("not a picture"))?;
    encode_dynamic(image).map_err(|_| RecraftError::Unusable("couldn't encode"))
}

/// Encode a decoded picture as 8-bit PNG (RGBA when it has an alpha channel, RGB otherwise),
/// with its size and whether any pixel isn't fully opaque. Opaque RGB pictures are encoded as
/// they are, so no RGBA copy is made: the API runs with little memory.
pub fn encode_dynamic(image: image::DynamicImage) -> Result<RecraftImage, image::ImageError> {
    use image::GenericImageView;
    if image.color().has_alpha() {
        return encode_rgba(image.into_rgba8());
    }
    // grayscale and 16-bit pictures become 8-bit RGB, like every other variation
    let image = match image {
        image::DynamicImage::ImageRgb8(_) => image,
        other => image::DynamicImage::ImageRgb8(other.into_rgb8()),
    };
    let (width, height) = image.dimensions();
    let mut png = Vec::new();
    image.write_to(&mut png, image::ImageOutputFormat::Png)?;
    Ok(RecraftImage {
        png,
        width,
        height,
        has_alpha: false,
    })
}

/// Encode RGBA pixels as PNG, with their size and whether any pixel isn't fully opaque.
pub fn encode_rgba(image: image::RgbaImage) -> Result<RecraftImage, image::ImageError> {
    let (width, height) = image.dimensions();
    let has_alpha = image.pixels().any(|pixel| pixel.0[3] < 255);
    let mut png = Vec::new();
    image::DynamicImage::ImageRgba8(image).write_to(&mut png, image::ImageOutputFormat::Png)?;
    Ok(RecraftImage {
        png,
        width,
        height,
        has_alpha,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tiny_png(alpha: u8) -> Vec<u8> {
        let image = image::RgbaImage::from_pixel(3, 2, image::Rgba([10, 20, 30, alpha]));
        encode_rgba(image).unwrap().png
    }

    fn b64(bytes: &[u8]) -> String {
        base64::encode(bytes)
    }

    #[test]
    fn decodes_data_array_with_credits() {
        let body = json!({ "created": 1, "credits": 80, "data": [
            { "b64_json": b64(&tiny_png(255)) }, { "b64_json": b64(&tiny_png(255)) }
        ]})
        .to_string();
        let raw = read_response(200, &body).unwrap();
        assert_eq!(raw.credits, Some(80));
        let out = decode_output(raw).unwrap();
        assert_eq!(out.images.len(), 2);
        assert_eq!((out.images[0].width, out.images[0].height), (3, 2));
        assert!(!out.images[0].has_alpha);
        let op = RecraftOp::Inpaint {
            prompt: "x".into(),
            n: 2,
        };
        assert_eq!(out.cost_micro_usd(&op), 80_000);
    }

    #[test]
    fn decodes_single_image_and_alpha() {
        let body = json!({ "credits": 10, "image": { "b64_json": b64(&tiny_png(0)) } }).to_string();
        let out = decode_output(read_response(200, &body).unwrap()).unwrap();
        assert_eq!(out.images.len(), 1);
        assert!(out.images[0].has_alpha);
        // a PNG with an alpha channel that's fully opaque has no alpha
        let body = json!({ "image": { "b64_json": b64(&tiny_png(255)) } }).to_string();
        let out = decode_output(read_response(200, &body).unwrap()).unwrap();
        assert!(!out.images[0].has_alpha);
        assert_eq!(out.credits, None);
        assert_eq!(out.cost_micro_usd(&RecraftOp::RemoveBackground), 10_000);
    }

    #[test]
    fn errors_keep_only_the_status() {
        assert_eq!(
            read_response(400, r#"{"code":"not_enough_credits"}"#),
            Err(RecraftError::NoCredits)
        );
        assert_eq!(
            read_response(401, "secret echo"),
            Err(RecraftError::Unauthorized(401))
        );
        assert_eq!(read_response(429, ""), Err(RecraftError::Limited));
        assert_eq!(read_response(503, ""), Err(RecraftError::Unavailable(503)));
        assert_eq!(read_response(400, "x"), Err(RecraftError::Rejected(400)));
        assert_eq!(
            read_response(200, r#"{"data": []}"#),
            Err(RecraftError::Unusable("no picture"))
        );
        assert_eq!(
            read_response(200, r#"{"data": [{"b64_json": "@@"}]}"#),
            Err(RecraftError::Unusable("not base64"))
        );
        assert!(!RecraftError::Rejected(400).describe().contains('x'));
    }

    #[test]
    fn request_bodies() {
        let png = [1u8, 2, 3];
        let body = RecraftOp::ImageToImage {
            prompt: "beach ball".into(),
            strength: 0.45,
            n: 2,
        }
        .body(&png, Some(&png));
        assert_eq!(body["model"], "recraftv4_1");
        assert_eq!(body["n"], 2);
        assert_eq!(body["response_format"], "b64_json");
        assert_eq!(body["image_format"], "png");
        assert!(body["image_url"]
            .as_str()
            .unwrap()
            .starts_with("data:image/png;base64,"));
        // image to image takes no mask
        assert!(body.get("mask_url").is_none());

        let body = RecraftOp::EraseRegion.body(&png, Some(&png));
        assert!(body.get("mask_url").is_some());
        assert!(body.get("model").is_none());

        let body = RecraftOp::Outpaint {
            prompt: "sky".into(),
            n: 1,
            left: 64,
            right: 0,
            top: 0,
            bottom: 10,
        }
        .body(&png, None);
        assert_eq!(body["expand_left"], 64);
        assert_eq!(body["expand_bottom"], 10);
    }

    #[test]
    fn prices() {
        assert_eq!(
            RecraftOp::Inpaint {
                prompt: String::new(),
                n: 2
            }
            .price_micro_usd(),
            80_000
        );
        assert_eq!(RecraftOp::EraseRegion.price_micro_usd(), 2_000);
        assert_eq!(RecraftOp::CreativeUpscale.price_micro_usd(), 250_000);
    }

    #[test]
    fn no_key_means_not_configured() {
        assert!(Recraft::new(None).is_none());
        assert!(Recraft::new(Some(" ")).is_none());
        assert!(Recraft::new(Some("key")).is_some());
    }
}
