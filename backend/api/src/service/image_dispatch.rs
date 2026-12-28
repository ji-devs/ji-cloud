//! Image dispatch: which image service makes a picture, and how a call to it runs and is costed.
//!
//! The rule, in one place:
//!
//! - **Edit** a picture (change a colour, add or remove something, restyle it, keep the rest):
//!   Gemini ([`crate::service::gemini`]), when its key is configured. It fetches the picture by
//!   URL and follows an instruction; a transparent sticker asks it for a transparent background.
//! - **Create** a brand-new picture from a prompt alone: Recraft generate
//!   ([`crate::service::recraft`]), when its key is configured. For a transparent sticker the
//!   result comes back as a Recraft-hosted URL and goes straight to Recraft remove background
//!   (retried once: the generated picture is paid for and exists only at that URL).
//!
//! A feature asks for an [`ImageJob`] by intent ([`ImageJob::edit`],
//! [`ImageServices::create_job`]) and runs it with [`ImageServices::run`], which returns what
//! the call made, why it failed, and what it cost (the service's own figure when it gives one,
//! the listed price when a failed call may still have been charged). Callers that record each
//! call as it goes (the admin "Edit a copy with AI" turn, [`crate::service::image_ai_edit`]) use
//! those pieces; one-shot callers use [`ImageServices::create_image`] and
//! [`ImageServices::edit_image`]. Handlers build the services with
//! [`ImageDispatch::from_settings`] and check [`ImageServices::can_edit`] and
//! [`ImageServices::can_create`] for what they need: each service is optional, and a job for one
//! that isn't configured fails at no cost.
//!
//! Sizes: a job is asked for at the size the new picture will be (its target: by default the
//! size of the picture it's made from), never at the size a service drew last. The services draw
//! only fixed sizes and shapes, so every result is then fitted to exactly the target
//! ([`GeneratedImage::fit_to`]; [`ImageServices::create_image`] and
//! [`ImageServices::edit_image`] do it themselves).
//!
//! Pictures never pass through this API on the way to a service: each takes a URL it fetches
//! itself (Gemini fetches at most [`gemini::MAX_URL_BYTES`]).

use futures::stream::{FuturesUnordered, StreamExt};
use ji_core::settings::RuntimeSettings;
use serde_json::{json, Value};
use shared::domain::image::generate::ImageGenerationModel;
use std::{
    fmt::Write as _,
    sync::atomic::{AtomicI64, Ordering},
    time::Duration,
};

use crate::service::{
    gemini::{self, Gemini, GeminiApi, GeminiEdit, GeminiOutput, ImageSize},
    generated_image::{nearest_aspect_ratio, GeneratedImage},
    recraft::{Recraft, RecraftApi, RecraftOp, RecraftResult, GENERATE_ASPECT_RATIOS},
};

/// The aspect ratios a brand-new picture can have (`w:h`)
pub const CREATE_ASPECT_RATIOS: &[&str] = GENERATE_ASPECT_RATIOS;

/// Why an edit failed when Gemini isn't configured (it costs nothing)
pub const GEMINI_NOT_CONFIGURED: &str = "Gemini isn't configured";
/// Why a create failed when Recraft isn't configured (it costs nothing)
pub const RECRAFT_NOT_CONFIGURED: &str = "Recraft isn't configured";

/// The image services, borrowed: Gemini edits pictures, Recraft creates brand-new ones; each
/// only when its key is configured.
pub struct ImageServices<'a, G, R> {
    /// Edits pictures; `None` without `GEMINI_API_KEY`
    pub gemini: Option<&'a G>,
    /// Creates brand-new pictures (and removes a created picture's background); `None` without
    /// `RECRAFT_API_KEY`
    pub recraft: Option<&'a R>,
}

impl<G, R> Clone for ImageServices<'_, G, R> {
    fn clone(&self) -> Self {
        *self
    }
}

impl<G, R> Copy for ImageServices<'_, G, R> {}

/// The image services, owned: what a handler builds from the settings.
pub struct ImageDispatch {
    /// Edits pictures; `None` without `GEMINI_API_KEY`
    pub gemini: Option<Gemini>,
    /// Creates brand-new pictures; `None` without `RECRAFT_API_KEY`
    pub recraft: Option<Recraft>,
}

impl ImageDispatch {
    /// The services from the runtime settings: Gemini with `GEMINI_API_KEY` (edits), Recraft
    /// with `RECRAFT_API_KEY` (brand-new pictures). A feature checks
    /// [`ImageServices::can_edit`] / [`ImageServices::can_create`] for the ones it needs.
    #[must_use]
    pub fn from_settings(settings: &RuntimeSettings) -> Self {
        Self {
            gemini: Gemini::from_settings(settings),
            recraft: Recraft::from_settings(settings),
        }
    }

    /// The borrowed view the dispatch functions take
    #[must_use]
    pub const fn services(&self) -> ImageServices<'_, Gemini, Recraft> {
        ImageServices {
            gemini: self.gemini.as_ref(),
            recraft: self.recraft.as_ref(),
        }
    }
}

/// One image-service call.
#[derive(Clone, Debug, PartialEq)]
pub enum ImageJob {
    /// A Gemini edit of a picture
    Gemini(GeminiEdit),
    /// A Recraft operation (create, or remove background on a created picture)
    Recraft(RecraftOp),
}

impl ImageJob {
    /// Edit a picture with Gemini into a new version of `width` × `height` px (the target, 0
    /// when unknown: by default the size of the picture edited, or the one asked for): the
    /// nearest aspect ratio to the target, and the size for it ([`ImageSize::for_target`]; the
    /// result is fitted to exactly the target afterwards). `transparent` asks for a transparent
    /// background (a sticker).
    #[must_use]
    pub fn edit(instruction: String, width: u32, height: u32, transparent: bool) -> Self {
        Self::Gemini(GeminiEdit {
            instruction,
            aspect_ratio: (width > 0 && height > 0)
                .then(|| nearest_aspect_ratio(width, height, gemini::ASPECT_RATIOS)),
            image_size: ImageSize::for_target(width, height),
            transparent,
        })
    }

    /// Create a brand-new picture of `width` × `height` px (the target, 0 when unknown) with
    /// Recraft generate, whether or not Recraft is configured (see
    /// [`ImageServices::create_job`]): in the aspect ratio of [`CREATE_ASPECT_RATIOS`] nearest
    /// the target (square when unknown; the result is fitted to exactly the target afterwards).
    #[must_use]
    pub fn create(prompt: String, width: u32, height: u32) -> Self {
        let aspect_ratio = nearest_aspect_ratio(width, height, CREATE_ASPECT_RATIOS).to_owned();
        Self::Recraft(RecraftOp::Generate {
            prompt,
            aspect_ratio,
            model: ImageGenerationModel::Standard,
        })
    }

    /// Remove the background of a created picture (Recraft), given as a Recraft-hosted URL
    #[must_use]
    pub const fn remove_background() -> Self {
        Self::Recraft(RecraftOp::RemoveBackground)
    }

    /// The service's name, as stored in a call record: `gemini` or `recraft`
    #[must_use]
    pub const fn service(&self) -> &'static str {
        match self {
            Self::Gemini(_) => "gemini",
            Self::Recraft(_) => "recraft",
        }
    }

    /// The operation's name, as stored in a call record, e.g. `edit`, `generate`,
    /// `remove_background`
    #[must_use]
    pub const fn operation(&self) -> &'static str {
        match self {
            Self::Gemini(_) => "edit",
            Self::Recraft(op) => op.name(),
        }
    }

    /// The instruction or prompt given to the service, for the calls that take one
    #[must_use]
    pub fn prompt(&self) -> Option<&str> {
        match self {
            Self::Gemini(edit) => Some(&edit.instruction),
            Self::Recraft(op) => op_prompt(op),
        }
    }

    /// The call's parameters, as stored in a call record
    #[must_use]
    pub fn params(&self) -> Value {
        match self {
            Self::Gemini(edit) => json!({
                "instruction": edit.instruction,
                "aspect_ratio": edit.aspect_ratio,
                "image_size": edit.image_size.as_str(),
                "transparent": edit.transparent,
            }),
            Self::Recraft(op) => params_json(op),
        }
    }

    /// The parameters worth showing in a one-line summary, e.g. "2K · 3:2"
    #[must_use]
    pub fn param_summary(&self) -> Option<String> {
        match self {
            Self::Gemini(edit) => Some(match edit.aspect_ratio {
                Some(ratio) => format!("{} · {ratio}", edit.image_size.as_str()),
                None => edit.image_size.as_str().to_owned(),
            }),
            Self::Recraft(RecraftOp::Generate { aspect_ratio, .. }) => Some(aspect_ratio.clone()),
            Self::Recraft(RecraftOp::ImageToImage { strength, .. }) => {
                Some(format!("strength {strength:.2}"))
            }
            Self::Recraft(_) => None,
        }
    }
}

/// What a call made: a picture, or (Recraft, when asked for one) a Recraft-hosted URL to hand to
/// a next call.
#[derive(Clone, Debug)]
pub enum Produced {
    /// The picture, as PNG
    Image(GeneratedImage),
    /// A URL the service hosts the picture at (about 24 hours)
    HostedUrl(String),
}

/// One call's result: what it made (or why not, in plain words) and what it cost in
/// micro-dollars (a failed call can cost: the listed price when it may have been charged).
#[derive(Clone, Debug)]
pub struct JobOutput {
    /// What it made, or why not
    pub result: Result<Produced, String>,
    /// What it cost, in micro-dollars
    pub cost_micro_usd: i64,
}

/// A picture made by one or more calls, and what they cost together.
#[derive(Clone, Debug)]
pub struct MadeImage {
    /// The picture
    pub image: GeneratedImage,
    /// The calls' cost, in micro-dollars
    pub cost_micro_usd: i64,
}

/// How long a call for one of several pictures may take before it's started again
const SLOW_CALL: Duration = Duration::from_secs(8);
/// How many times a call for one of several pictures may be started
const MAX_ATTEMPTS: u8 = 3;
/// How long to wait for all of several pictures, once there's at least one
const PATIENCE: Duration = Duration::from_secs(30);
/// The wait before trying a failed call again
const RETRY_PAUSE: Duration = Duration::from_millis(1200);

/// A few pictures to choose from, still hosted by the service, and what they cost together.
#[derive(Clone, Debug)]
pub struct MadeOptions {
    /// Their URLs (at least one), valid about 24 hours
    pub urls: Vec<String>,
    /// The calls' cost, in micro-dollars
    pub cost_micro_usd: i64,
}

/// Why no picture was made, and what the calls cost anyway.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ImageFailure {
    /// Plain words, safe to show
    pub error: String,
    /// The calls' cost, in micro-dollars
    pub cost_micro_usd: i64,
}

impl std::fmt::Display for ImageFailure {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(&self.error)
    }
}

impl<G, R> ImageServices<'_, G, R> {
    /// Whether pictures can be edited (Gemini is configured)
    #[must_use]
    pub const fn can_edit(&self) -> bool {
        self.gemini.is_some()
    }

    /// Whether brand-new pictures can be created (Recraft is configured)
    #[must_use]
    pub const fn can_create(&self) -> bool {
        self.recraft.is_some()
    }

    /// A job that creates a brand-new picture (see [`ImageJob::create`]), or `None` when Recraft
    /// isn't configured
    #[must_use]
    pub fn create_job(&self, prompt: String, width: u32, height: u32) -> Option<ImageJob> {
        self.can_create()
            .then(|| ImageJob::create(prompt, width, height))
    }
}

impl<G: GeminiApi, R: RecraftApi> ImageServices<'_, G, R> {
    /// The Gemini model, if Gemini is configured
    fn gemini_model(&self) -> Option<&str> {
        self.gemini.map(GeminiApi::model)
    }

    /// The listed price of a job, in micro-dollars: the provisional cost while it runs, and the
    /// cost of one that failed in a way that may have been charged (or was dropped). Without
    /// Gemini an edit is priced as the default model's.
    #[must_use]
    pub fn price_micro_usd(&self, job: &ImageJob) -> i64 {
        match job {
            ImageJob::Gemini(edit) => {
                edit.price_micro_usd(gemini::prices(self.gemini_model().unwrap_or_default()))
            }
            ImageJob::Recraft(op) => op.price_micro_usd(),
        }
    }

    /// A short title for a job, e.g. "Gemini gemini-nano-banana-3: edit" or "Recraft: generate"
    /// ("Gemini: edit" without Gemini)
    #[must_use]
    pub fn title(&self, job: &ImageJob) -> String {
        match job {
            ImageJob::Gemini(_) => match self.gemini_model() {
                Some(model) => format!("Gemini {model}: edit"),
                None => "Gemini: edit".to_owned(),
            },
            ImageJob::Recraft(op) => format!("Recraft: {}", op.human_name()),
        }
    }

    /// Run one job on its service. `image_url` is the picture the service fetches, for a job
    /// that takes one (an edit, remove background); `as_url` asks Recraft for a hosted URL
    /// instead of the PNG (to chain a next call).
    pub async fn run(&self, job: &ImageJob, image_url: Option<&str>, as_url: bool) -> JobOutput {
        let price = self.price_micro_usd(job);
        let (result, cost_micro_usd) = match job {
            ImageJob::Gemini(edit) => match self.gemini {
                None => (Err(GEMINI_NOT_CONFIGURED.to_owned()), 0),
                Some(gemini) => {
                    let prices = gemini::prices(gemini.model());
                    match gemini.edit(edit, image_url.unwrap_or_default()).await {
                        Err(err) => {
                            let cost = if err.may_have_charged() { price } else { 0 };
                            (Err(err.describe()), cost)
                        }
                        Ok(output) => {
                            let cost = output.cost_micro_usd(edit, prices);
                            match output.image {
                                Some(image) => (Ok(Produced::Image(image)), cost),
                                None => (Err(no_picture_text(&output)), cost),
                            }
                        }
                    }
                }
            },
            ImageJob::Recraft(op) => match self.recraft {
                None => (Err(RECRAFT_NOT_CONFIGURED.to_owned()), 0),
                Some(recraft) => match recraft.run(op, image_url, as_url).await {
                    Err(err) => {
                        let cost = if err.may_have_charged() { price } else { 0 };
                        (Err(err.describe()), cost)
                    }
                    Ok(output) => {
                        let cost = output.cost_micro_usd(op);
                        match output.results.into_iter().next() {
                            Some(RecraftResult::Png(image)) => (Ok(Produced::Image(image)), cost),
                            Some(RecraftResult::Url(url)) => (Ok(Produced::HostedUrl(url)), cost),
                            None => (Err("Recraft's answer had no picture".to_owned()), cost),
                        }
                    }
                },
            },
        };
        JobOutput {
            result,
            cost_micro_usd,
        }
    }

    /// Create a brand-new picture from `prompt` alone (Recraft), exactly `width` × `height` px
    /// (drawn in the nearest of [`CREATE_ASPECT_RATIOS`], then fitted; square and as drawn when
    /// 0). `transparent` (a sticker) removes its background, retrying that once.
    ///
    /// # Errors
    ///
    /// Why no picture was made (Recraft isn't configured, or a call failed), with what the calls
    /// cost anyway.
    pub async fn create_image(
        &self,
        prompt: String,
        width: u32,
        height: u32,
        transparent: bool,
    ) -> Result<MadeImage, ImageFailure> {
        let Some(job) = self.create_job(prompt, width, height) else {
            return Err(ImageFailure {
                error: RECRAFT_NOT_CONFIGURED.to_owned(),
                cost_micro_usd: 0,
            });
        };
        let first = self.run(&job, None, transparent).await;
        let mut cost = first.cost_micro_usd;
        let url = match first.result {
            Err(error) => {
                return Err(ImageFailure {
                    error,
                    cost_micro_usd: cost,
                })
            }
            Ok(Produced::Image(image)) => {
                return fit(
                    MadeImage {
                        image,
                        cost_micro_usd: cost,
                    },
                    width,
                    height,
                )
                .await
            }
            Ok(Produced::HostedUrl(url)) => url,
        };
        let job = ImageJob::remove_background();
        let mut out = self.run(&job, Some(&url), false).await;
        if out.result.is_err() {
            cost += out.cost_micro_usd;
            out = self.run(&job, Some(&url), false).await;
        }
        cost += out.cost_micro_usd;
        fit(finish(out.result, cost, "Recraft")?, width, height).await
    }

    /// The listed price of [`Self::create_options`], in micro-dollars
    #[must_use]
    pub fn options_price_micro_usd(model: ImageGenerationModel, n: u8, transparent: bool) -> i64 {
        let remove = if transparent {
            RecraftOp::RemoveBackground.price_micro_usd()
        } else {
            0
        };
        (model.price_micro_usd() + remove) * i64::from(n)
    }

    /// Create `n` brand-new pictures from `prompt` to choose from (Recraft), in the shape nearest
    /// `width` × `height`, as the service drew them. `transparent` removes their backgrounds.
    /// They're made side by side, each step as in [`make_hosted`]; one that fails, or isn't ready
    /// within [`PATIENCE`], is left out.
    ///
    /// # Errors
    ///
    /// Why no picture was made, with what the calls cost anyway.
    pub async fn create_options(
        &self,
        prompt: String,
        width: u32,
        height: u32,
        model: ImageGenerationModel,
        n: u8,
        transparent: bool,
    ) -> Result<MadeOptions, ImageFailure> {
        let Some(recraft) = self.recraft else {
            return Err(ImageFailure {
                error: RECRAFT_NOT_CONFIGURED.to_owned(),
                cost_micro_usd: 0,
            });
        };
        let op = RecraftOp::Generate {
            prompt,
            aspect_ratio: nearest_aspect_ratio(width, height, CREATE_ASPECT_RATIOS).to_owned(),
            model,
        };
        let spent = AtomicI64::new(0);
        let mut drawing: FuturesUnordered<_> = (0..n)
            .map(|_| async {
                let url = make_hosted(recraft, &op, None, &spent).await?;
                if transparent {
                    make_hosted(recraft, &RecraftOp::RemoveBackground, Some(&url), &spent).await
                } else {
                    Ok(url)
                }
            })
            .collect();

        let mut urls = Vec::new();
        let mut error = String::new();
        let patience = tokio::time::sleep(PATIENCE);
        tokio::pin!(patience);
        loop {
            tokio::select! {
                // First everything that is ready, and only then the time that is up
                biased;
                made = drawing.next() => match made {
                    Some(Ok(url)) => urls.push(url),
                    Some(Err(err)) => error = err,
                    None => break,
                },
                () = &mut patience, if !urls.is_empty() => break,
            }
        }
        drop(drawing);
        let cost_micro_usd = spent.into_inner();
        if urls.is_empty() {
            return Err(ImageFailure {
                error,
                cost_micro_usd,
            });
        }
        Ok(MadeOptions {
            urls,
            cost_micro_usd,
        })
    }

    /// Edit the picture at `image_url` (Gemini fetches it: at most [`gemini::MAX_URL_BYTES`])
    /// following `instruction`, into a new version of exactly `width` × `height` px (by default
    /// the picture's own size; as drawn when 0). `transparent` (a sticker) keeps a transparent
    /// background.
    ///
    /// # Errors
    ///
    /// Why no picture was made (Gemini isn't configured, or the call failed), with what the call
    /// cost anyway.
    pub async fn edit_image(
        &self,
        image_url: &str,
        instruction: String,
        width: u32,
        height: u32,
        transparent: bool,
    ) -> Result<MadeImage, ImageFailure> {
        let job = ImageJob::edit(instruction, width, height, transparent);
        let out = self.run(&job, Some(image_url), false).await;
        fit(
            finish(out.result, out.cost_micro_usd, "Gemini")?,
            width,
            height,
        )
        .await
    }
}

/// A made picture at exactly `width` × `height` ([`GeneratedImage::fit_to`], off the async
/// threads; as it is when a side is 0).
async fn fit(made: MadeImage, width: u32, height: u32) -> Result<MadeImage, ImageFailure> {
    let MadeImage {
        image,
        cost_micro_usd,
    } = made;
    let fitted = tokio::task::spawn_blocking(move || image.fit_to(width, height))
        .await
        .map_err(|err| err.to_string())
        .and_then(|fitted| fitted.map_err(|err| err.to_string()));
    match fitted {
        Ok(image) => Ok(MadeImage {
            image,
            cost_micro_usd,
        }),
        Err(err) => {
            log::warn!("image dispatch: couldn't fit a picture to {width}x{height}: {err}");
            Err(ImageFailure {
                error: "The picture couldn't be resized".to_owned(),
                cost_micro_usd,
            })
        }
    }
}

/// Run a Recraft operation for its result's URL, starting it again if it fails or is slow, up to
/// [`MAX_ATTEMPTS`]: most calls take a few seconds, but many hang for a minute and a half.
/// Whichever finishes first counts. Adds what each call costs to `spent`, at its listed price
/// until it's known, so that calls that are given up on are counted.
async fn make_hosted<R: RecraftApi>(
    recraft: &R,
    op: &RecraftOp,
    image_url: Option<&str>,
    spent: &AtomicI64,
) -> Result<String, String> {
    let attempt = || async move {
        let listed = op.price_micro_usd();
        spent.fetch_add(listed, Ordering::Relaxed);
        let (result, cost) = match recraft.run(op, image_url, true).await {
            Ok(out) => {
                let cost = out.cost_micro_usd(op);
                match out.results.into_iter().next() {
                    Some(RecraftResult::Url(url)) => (Ok(url), cost),
                    _ => (Err("Recraft sent no picture.".to_owned()), cost),
                }
            }
            Err(err) if err.may_have_charged() => (Err(err.describe()), listed),
            Err(err) => (Err(err.describe()), 0),
        };
        spent.fetch_add(cost - listed, Ordering::Relaxed);
        result
    };

    let mut running = FuturesUnordered::new();
    running.push(attempt());
    let mut started = 1;
    loop {
        tokio::select! {
            Some(result) = running.next() => match result {
                Err(_) if started < MAX_ATTEMPTS => {
                    // it may have been over the limit of calls a second
                    tokio::time::sleep(RETRY_PAUSE).await;
                }
                Err(_) if !running.is_empty() => continue,
                result => return result,
            },
            () = tokio::time::sleep(SLOW_CALL), if started < MAX_ATTEMPTS => {}
        }
        running.push(attempt());
        started += 1;
    }
}

/// A last call's result as a picture: a hosted URL where a picture was expected is no picture.
fn finish(
    result: Result<Produced, String>,
    cost_micro_usd: i64,
    service: &str,
) -> Result<MadeImage, ImageFailure> {
    match result {
        Ok(Produced::Image(image)) => Ok(MadeImage {
            image,
            cost_micro_usd,
        }),
        Ok(Produced::HostedUrl(_)) => Err(ImageFailure {
            error: format!("{service} sent no picture."),
            cost_micro_usd,
        }),
        Err(error) => Err(ImageFailure {
            error,
            cost_micro_usd,
        }),
    }
}

/// Why Gemini answered without a picture, in plain words (an assistant may try again, reworded)
#[must_use]
pub fn no_picture_text(output: &GeminiOutput) -> String {
    let mut text = match output.finish_reason.as_deref() {
        Some(reason)
            if reason.contains("SAFETY")
                || reason.contains("PROHIBITED")
                || reason == "BLOCKLIST" =>
        {
            format!("Gemini made no picture: it judged the request or the result unsafe ({reason})")
        }
        Some(reason) => format!("Gemini made no picture ({reason})"),
        None => "Gemini made no picture".to_owned(),
    };
    if let Some(said) = &output.text {
        let said: String = said.chars().take(300).collect();
        let _ = write!(text, ". It said: {said:?}");
    }
    text
}

/// The prompt given to Recraft, for the operations that take one
fn op_prompt(op: &RecraftOp) -> Option<&str> {
    match op {
        RecraftOp::Generate { prompt, .. }
        | RecraftOp::ImageToImage { prompt, .. }
        | RecraftOp::Inpaint { prompt, .. }
        | RecraftOp::ReplaceBackground { prompt, .. }
        | RecraftOp::Outpaint { prompt, .. } => Some(prompt),
        _ => None,
    }
}

fn params_json(op: &RecraftOp) -> Value {
    match op {
        RecraftOp::Generate {
            prompt,
            aspect_ratio,
            ..
        } => json!({ "prompt": prompt, "aspect_ratio": aspect_ratio }),
        RecraftOp::ImageToImage {
            prompt,
            strength,
            n,
        } => json!({ "prompt": prompt, "strength": strength, "n": n }),
        RecraftOp::Inpaint { prompt, n } | RecraftOp::ReplaceBackground { prompt, n } => {
            json!({ "prompt": prompt, "n": n })
        }
        RecraftOp::Outpaint {
            prompt,
            n,
            left,
            right,
            top,
            bottom,
        } => json!({
            "prompt": prompt, "n": n, "left": left, "right": right, "top": top, "bottom": bottom
        }),
        _ => json!({}),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::service::{
        gemini::{GeminiError, GeminiUsage, NANO_BANANA_3_PRICES},
        generated_image::encode_rgba,
        recraft::{RecraftError, RecraftOutput},
    };
    use std::sync::Mutex;

    fn picture(alpha: u8) -> GeneratedImage {
        encode_rgba(image::RgbaImage::from_pixel(
            4,
            3,
            image::Rgba([1, 2, 3, alpha]),
        ))
        .unwrap()
    }

    /// Records each edit and its URL; answers with a picture billed at `usage`, or fails.
    #[derive(Default)]
    struct FakeGemini {
        calls: Mutex<Vec<(GeminiEdit, String)>>,
        fail: Option<GeminiError>,
    }

    const USAGE: GeminiUsage = GeminiUsage {
        input: 1300,
        text_output: 400,
        image_output: 1120,
    };

    impl GeminiApi for FakeGemini {
        fn model(&self) -> &'static str {
            "gemini-nano-banana-3"
        }

        // the fakes answer at once
        #[allow(clippy::unused_async_trait_impl)]
        async fn edit(
            &self,
            edit: &GeminiEdit,
            image_url: &str,
        ) -> Result<GeminiOutput, GeminiError> {
            self.calls
                .lock()
                .unwrap()
                .push((edit.clone(), image_url.to_owned()));
            if let Some(err) = &self.fail {
                return Err(err.clone());
            }
            Ok(GeminiOutput {
                image: Some(picture(if edit.transparent { 0 } else { 255 })),
                finish_reason: None,
                text: None,
                usage: Some(USAGE),
            })
        }
    }

    /// Records each call (operation, URL, `as_url`); fails the first
    /// `remove_background_failures` calls of remove background.
    #[derive(Default)]
    struct FakeRecraft {
        calls: Mutex<Vec<(&'static str, Option<String>, bool)>>,
        remove_background_failures: Mutex<usize>,
        /// How many of the next calls take a minute and a half
        hanging: Mutex<usize>,
    }

    impl RecraftApi for FakeRecraft {
        async fn run(
            &self,
            op: &RecraftOp,
            image_url: Option<&str>,
            as_url: bool,
        ) -> Result<RecraftOutput, RecraftError> {
            self.calls
                .lock()
                .unwrap()
                .push((op.name(), image_url.map(str::to_owned), as_url));
            let hangs = {
                let mut left = self.hanging.lock().unwrap();
                let hangs = *left > 0;
                *left = left.saturating_sub(1);
                hangs
            };
            if hangs {
                tokio::time::sleep(Duration::from_secs(95)).await;
            }
            if matches!(op, RecraftOp::RemoveBackground) {
                let mut left = self.remove_background_failures.lock().unwrap();
                if *left > 0 {
                    *left -= 1;
                    return Err(RecraftError::Rejected(400));
                }
            }
            let result = if as_url {
                RecraftResult::Url("https://recraft.test/1.png".to_owned())
            } else {
                let alpha = if matches!(op, RecraftOp::RemoveBackground) {
                    0
                } else {
                    255
                };
                RecraftResult::Png(picture(alpha))
            };
            Ok(RecraftOutput {
                results: vec![result],
                credits: Some(op.price_credits()),
            })
        }

        #[allow(clippy::unused_async_trait_impl)]
        async fn download(&self, _url: &str) -> Result<GeneratedImage, RecraftError> {
            Ok(picture(255))
        }
    }

    fn services<'a>(
        gemini: &'a FakeGemini,
        recraft: Option<&'a FakeRecraft>,
    ) -> ImageServices<'a, FakeGemini, FakeRecraft> {
        ImageServices {
            gemini: Some(gemini),
            recraft,
        }
    }

    /// 1300 x 1.5 + 400 x 7.5 + 1120 x 30
    const GEMINI_COST: i64 = 38_550;

    #[test]
    fn edits_go_to_gemini_and_creates_to_recraft() {
        let edit = ImageJob::edit("make it green".into(), 384, 256, true);
        assert_eq!(
            edit,
            ImageJob::Gemini(GeminiEdit {
                instruction: "make it green".into(),
                aspect_ratio: Some("3:2"),
                image_size: ImageSize::K1,
                transparent: true,
            })
        );
        assert_eq!((edit.service(), edit.operation()), ("gemini", "edit"));
        assert_eq!(edit.prompt(), Some("make it green"));
        assert_eq!(edit.param_summary().as_deref(), Some("1K · 3:2"));
        // the size unknown: Gemini picks the frame
        let ImageJob::Gemini(unknown) = ImageJob::edit("x".into(), 0, 0, false) else {
            panic!("an edit is a Gemini job");
        };
        assert_eq!(unknown.aspect_ratio, None);
        // sized by the target: 1K up to 1400 px long (a 1K result at 9:16 stays 1K), else 2K,
        // never 4K
        let size = |w, h| match ImageJob::edit("x".into(), w, h, false) {
            ImageJob::Gemini(edit) => edit.image_size,
            ImageJob::Recraft(_) => panic!("an edit is a Gemini job"),
        };
        assert_eq!(size(756, 1344), ImageSize::K1);
        assert_eq!(size(1500, 2000), ImageSize::K2);
        assert_eq!(size(3060, 5440), ImageSize::K2);

        let (gemini, recraft) = (FakeGemini::default(), FakeRecraft::default());
        let create = services(&gemini, Some(&recraft))
            .create_job("a lion".into(), 1920, 1080)
            .unwrap();
        assert_eq!(
            create,
            ImageJob::Recraft(RecraftOp::Generate {
                prompt: "a lion".into(),
                aspect_ratio: "16:9".into(),
                model: ImageGenerationModel::Standard,
            })
        );
        assert_eq!(
            (create.service(), create.operation()),
            ("recraft", "generate")
        );
        assert_eq!(
            create.params(),
            json!({ "prompt": "a lion", "aspect_ratio": "16:9" })
        );
        // the shape nearest the target; square when it isn't known
        let ratio = |w, h| match ImageJob::create("x".into(), w, h) {
            ImageJob::Recraft(RecraftOp::Generate { aspect_ratio, .. }) => aspect_ratio,
            ImageJob::Recraft(_) | ImageJob::Gemini(_) => panic!("a create is a Recraft generate"),
        };
        assert_eq!(ratio(512, 768), "2:3");
        assert_eq!(ratio(300, 300), "1:1");
        assert_eq!(ratio(0, 0), "1:1");

        // without Recraft nothing can be created
        let edit_only = services(&gemini, None);
        assert!(!edit_only.can_create());
        assert!(edit_only.create_job("a lion".into(), 0, 0).is_none());
    }

    #[tokio::test]
    async fn runs_each_job_on_its_service() {
        let (gemini, recraft) = (FakeGemini::default(), FakeRecraft::default());
        let both = services(&gemini, Some(&recraft));
        let edit = ImageJob::edit("x".into(), 384, 256, false);
        let out = both.run(&edit, Some("https://a.test/p.png"), false).await;
        assert!(matches!(out.result, Ok(Produced::Image(_))));
        assert_eq!(out.cost_micro_usd, GEMINI_COST);
        assert_eq!(gemini.calls.lock().unwrap()[0].1, "https://a.test/p.png");
        assert!(recraft.calls.lock().unwrap().is_empty());

        let create = ImageJob::create("a lion".into(), 0, 0);
        let out = both.run(&create, None, false).await;
        assert!(matches!(out.result, Ok(Produced::Image(_))));
        assert_eq!(out.cost_micro_usd, 35_000);
        assert_eq!(gemini.calls.lock().unwrap().len(), 1);
        assert_eq!(*recraft.calls.lock().unwrap(), [("generate", None, false)]);

        // a Recraft job without Recraft fails, free
        let out = services(&gemini, None).run(&create, None, false).await;
        assert_eq!(out.result.unwrap_err(), "Recraft isn't configured");
        assert_eq!(out.cost_micro_usd, 0);
    }

    #[tokio::test]
    async fn failed_calls_cost_the_listed_price_only_when_they_may_have_charged() {
        let job = ImageJob::edit("x".into(), 384, 256, false);
        let listed = edit_price(&job);
        for (err, cost) in [
            (GeminiError::Timeout, listed),
            (GeminiError::Unusable("x"), listed),
            (GeminiError::Limited, 0),
            (GeminiError::Rejected(400, "INVALID_ARGUMENT".into()), 0),
        ] {
            let gemini = FakeGemini {
                fail: Some(err.clone()),
                ..FakeGemini::default()
            };
            let out = services(&gemini, None)
                .run(&job, Some("https://a"), false)
                .await;
            assert_eq!(out.result.unwrap_err(), err.describe());
            assert_eq!(out.cost_micro_usd, cost, "{err:?}");
        }
        assert_eq!(
            services(&FakeGemini::default(), None).price_micro_usd(&job),
            listed
        );
        assert_eq!(
            services(&FakeGemini::default(), None).price_micro_usd(&ImageJob::remove_background()),
            10_000
        );
    }

    fn edit_price(job: &ImageJob) -> i64 {
        match job {
            ImageJob::Gemini(edit) => edit.price_micro_usd(NANO_BANANA_3_PRICES),
            ImageJob::Recraft(op) => op.price_micro_usd(),
        }
    }

    #[tokio::test]
    async fn create_transparent_chains_remove_background_and_retries_it_once() {
        // opaque: one generate, the PNG itself (as drawn: no size asked for)
        let (gemini, recraft) = (FakeGemini::default(), FakeRecraft::default());
        let made = services(&gemini, Some(&recraft))
            .create_image("a lion".into(), 0, 0, false)
            .await
            .unwrap();
        assert!(!made.image.has_alpha);
        assert_eq!((made.image.width, made.image.height), (4, 3));
        assert_eq!(made.cost_micro_usd, 35_000);
        assert_eq!(*recraft.calls.lock().unwrap(), [("generate", None, false)]);

        // transparent: generate as a hosted URL, then remove background from that URL; the
        // first removal fails and is retried
        let recraft = FakeRecraft {
            remove_background_failures: Mutex::new(1),
            ..FakeRecraft::default()
        };
        let made = services(&gemini, Some(&recraft))
            .create_image("a lion".into(), 60, 40, true)
            .await
            .unwrap();
        assert!(made.image.has_alpha);
        // fitted to exactly the size asked for
        assert_eq!((made.image.width, made.image.height), (60, 40));
        // generate, and the removal that worked (the rejected one cost nothing)
        assert_eq!(made.cost_micro_usd, 35_000 + 10_000);
        let url = Some("https://recraft.test/1.png".to_owned());
        assert_eq!(
            *recraft.calls.lock().unwrap(),
            [
                ("generate", None, true),
                ("remove_background", url.clone(), false),
                ("remove_background", url, false),
            ]
        );

        // only one retry
        let recraft = FakeRecraft {
            remove_background_failures: Mutex::new(2),
            ..FakeRecraft::default()
        };
        let failed = services(&gemini, Some(&recraft))
            .create_image("a lion".into(), 0, 0, true)
            .await
            .unwrap_err();
        assert_eq!(failed.error, RecraftError::Rejected(400).describe());
        assert_eq!(failed.cost_micro_usd, 35_000);
        assert_eq!(recraft.calls.lock().unwrap().len(), 3);

        // never Gemini; and nothing without Recraft
        assert!(gemini.calls.lock().unwrap().is_empty());
        let failed = services(&gemini, None)
            .create_image("a lion".into(), 0, 0, false)
            .await
            .unwrap_err();
        assert_eq!(failed.cost_micro_usd, 0);
    }

    #[tokio::test]
    async fn edit_image_goes_to_gemini() {
        let (gemini, recraft) = (FakeGemini::default(), FakeRecraft::default());
        let made = services(&gemini, Some(&recraft))
            .edit_image(
                "https://a.test/p.png",
                "make it green".into(),
                2000,
                1000,
                true,
            )
            .await
            .unwrap();
        assert!(made.image.has_alpha);
        // Gemini drew 4x3; the new version is exactly the target
        assert_eq!((made.image.width, made.image.height), (2000, 1000));
        assert_eq!(made.cost_micro_usd, GEMINI_COST);
        let calls = gemini.calls.lock().unwrap();
        assert_eq!(calls[0].0.image_size, ImageSize::K2);
        assert_eq!(calls[0].0.aspect_ratio, Some("16:9"));
        assert!(calls[0].0.transparent);
        assert!(recraft.calls.lock().unwrap().is_empty());
    }

    #[test]
    fn titles_and_summaries() {
        let gemini = FakeGemini::default();
        let s = services(&gemini, None);
        assert_eq!(
            s.title(&ImageJob::edit("x".into(), 1, 1, false)),
            "Gemini gemini-nano-banana-3: edit"
        );
        assert_eq!(
            s.title(&ImageJob::remove_background()),
            "Recraft: remove background"
        );
        assert_eq!(ImageJob::remove_background().prompt(), None);
        assert_eq!(ImageJob::remove_background().param_summary(), None);
        assert_eq!(ImageJob::remove_background().params(), json!({}));
    }

    #[test]
    fn no_picture_reasons() {
        let output = |reason: Option<&str>, text: Option<&str>| GeminiOutput {
            image: None,
            finish_reason: reason.map(str::to_owned),
            text: text.map(str::to_owned),
            usage: None,
        };
        assert!(no_picture_text(&output(Some("IMAGE_SAFETY"), None)).contains("unsafe"));
        assert_eq!(
            no_picture_text(&output(Some("NO_IMAGE"), Some("Try again"))),
            "Gemini made no picture (NO_IMAGE). It said: \"Try again\""
        );
        assert_eq!(
            no_picture_text(&output(None, None)),
            "Gemini made no picture"
        );
    }

    #[tokio::test]
    async fn create_only_without_gemini() {
        let recraft = FakeRecraft::default();
        let create_only = ImageServices::<FakeGemini, FakeRecraft> {
            gemini: None,
            recraft: Some(&recraft),
        };
        assert!(create_only.can_create());
        assert!(!create_only.can_edit());
        let made = create_only
            .create_image("a lion".into(), 0, 0, true)
            .await
            .unwrap();
        assert!(made.image.has_alpha);
        assert_eq!(made.cost_micro_usd, 35_000 + 10_000);
        let failed = create_only
            .edit_image("https://a.test/p.png", "x".into(), 384, 256, false)
            .await
            .unwrap_err();
        assert_eq!(
            failed,
            ImageFailure {
                error: GEMINI_NOT_CONFIGURED.to_owned(),
                cost_micro_usd: 0,
            }
        );
        let edit = ImageJob::edit("x".into(), 384, 256, false);
        assert_eq!(create_only.title(&edit), "Gemini: edit");
        assert_eq!(
            create_only.price_micro_usd(&edit),
            edit_price(&edit),
            "the default model's listed price"
        );
    }

    #[tokio::test(start_paused = true)]
    async fn options_to_choose_from() {
        let (gemini, recraft) = (FakeGemini::default(), FakeRecraft::default());
        let services_with_recraft = services(&gemini, Some(&recraft));
        let make = |transparent| {
            services_with_recraft.create_options(
                "a lion".into(),
                810,
                810,
                ImageGenerationModel::Fast,
                4,
                transparent,
            )
        };
        let price = |transparent| {
            ImageServices::<FakeGemini, FakeRecraft>::options_price_micro_usd(
                ImageGenerationModel::Fast,
                4,
                transparent,
            )
        };
        // opaque: one call each
        let made = make(false).await.unwrap();
        assert_eq!(made.urls.len(), 4);
        assert_eq!(made.cost_micro_usd, 28_000);
        assert_eq!(made.cost_micro_usd, price(false));
        assert_eq!(recraft.calls.lock().unwrap().len(), 4);
        // transparent: each background removed; one failure is tried again
        *recraft.remove_background_failures.lock().unwrap() = 1;
        let made = make(true).await.unwrap();
        assert_eq!(made.urls.len(), 4);
        assert_eq!(made.cost_micro_usd, price(true));
        // backgrounds can't be removed: no pictures, but the drawing is paid for
        *recraft.remove_background_failures.lock().unwrap() = 12;
        assert_eq!(make(true).await.unwrap_err().cost_micro_usd, 28_000);
        // one hangs: another is started in its place, and both are counted
        *recraft.hanging.lock().unwrap() = 1;
        let made = make(false).await.unwrap();
        assert_eq!(made.urls.len(), 4);
        assert_eq!(made.cost_micro_usd, 5 * 7_000);
        // everything hangs: what is ready first is offered, and all the calls are counted
        *recraft.hanging.lock().unwrap() = 100;
        let started = tokio::time::Instant::now();
        let made = make(false).await.unwrap();
        assert_eq!(made.urls.len(), 4);
        assert_eq!(started.elapsed().as_secs(), 95);
        assert_eq!(made.cost_micro_usd, 12 * 7_000);
        *recraft.hanging.lock().unwrap() = 0;
        // no key: no cost
        let failure = services(&gemini, None)
            .create_options("x".into(), 0, 0, ImageGenerationModel::Standard, 4, false)
            .await
            .unwrap_err();
        assert_eq!(failure.cost_micro_usd, 0);
    }
}
