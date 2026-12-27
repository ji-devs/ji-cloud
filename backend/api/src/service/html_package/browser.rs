//! The test browser: a Cloud Function (`backend/html-packages`) that opens a package without
//! internet, takes pictures of it and says what it tried.

use std::{sync::LazyLock, time::Duration};

use anyhow::Context;
use serde::{Deserialize, Serialize};
use shared::config::RemoteTarget;

/// How long opening a package may take
const TIMEOUT: Duration = Duration::from_secs(110);

/// One HTTP client for every call, so connections are reused.
static CLIENT: LazyLock<Option<reqwest::Client>> =
    LazyLock::new(|| reqwest::Client::builder().timeout(TIMEOUT).build().ok());

/// A file for the browser to fetch.
#[derive(Serialize, Clone, Debug)]
pub struct BrowserFile {
    /// Where it is in the package
    pub path: String,
    /// An address to get it from, for a short time
    pub url: String,
}

/// What the browser saw. Pictures are JPEG, as base64.
#[derive(Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct BrowserReport {
    /// The activity, over time and after some clicks
    pub screenshots: Vec<String>,
    /// Every picture file of the package, many on each sheet, with their paths
    pub sheets: Vec<String>,
    /// Picture files that the browser couldn't open
    pub broken_images: Vec<String>,
    /// Picture files that nobody could look at, because the browser gave up on them
    pub unseen: Vec<String>,
    /// Connections that the package tried, and WebRTC if it touched that
    pub blocked: Vec<String>,
    /// What the activity said to the player around it
    pub messages: Vec<String>,
    /// Errors that the activity had
    pub errors: Vec<String>,
}

/// Opens packages.
#[allow(async_fn_in_trait)]
pub trait TestBrowser {
    /// Open the package and look at it. Without `play`, only at its pictures.
    async fn open(&self, files: &[BrowserFile], play: bool) -> anyhow::Result<BrowserReport>;
}

/// The Cloud Function.
pub struct CloudBrowser {
    url: String,
    /// Whether the function asks for an identity: everywhere but on a developer's computer
    needs_token: bool,
}

impl CloudBrowser {
    /// The function that belongs to this API
    #[must_use]
    pub fn new(remote_target: RemoteTarget) -> Self {
        Self {
            url: format!("{}-check", remote_target.html_packages_url()),
            needs_token: remote_target != RemoteTarget::Local,
        }
    }
}

impl TestBrowser for CloudBrowser {
    async fn open(&self, files: &[BrowserFile], play: bool) -> anyhow::Result<BrowserReport> {
        let client = CLIENT.as_ref().context("no HTTP client")?;
        let mut request = client
            .post(&self.url)
            .json(&serde_json::json!({ "files": files, "play": play }));
        if self.needs_token {
            let token =
                ji_core::google::get_google_identity_token_from_metadata_server(&self.url).await?;
            request = request.bearer_auth(token);
        }
        let response = request.send().await.map_err(reqwest::Error::without_url)?;
        let status = response.status();
        anyhow::ensure!(status.is_success(), "the test browser answered {status}");
        Ok(response.json().await?)
    }
}
