//! Config constants

#![allow(missing_docs)]

use std::env::VarError;

/// currently set to 365 days
pub const JIG_PLAYER_SESSION_VALID_DURATION_SECS: u32 = 60 * 60 * 24 * 365;

/// Defines the range of possible values for JIG player session sharing codes
/// means 0-999999 are possible. If this is changed then the DB's check constraint must also be updated.
pub const JIG_PLAYER_SESSION_CODE_MAX: i32 = 999999;

/// Minimum amount of words which should be added to a list for a game.
pub const MIN_LIST_WORDS: usize = 2;

/// Maximum amount of words which should be added to a list for a game.
pub const MAX_LIST_WORDS: usize = 14;

const LOCALHOST: &str = "localhost";

#[derive(Debug, PartialEq, Eq, Copy, Clone)]
pub enum RemoteTarget {
    Local,
    Sandbox,
    Release,
}

pub fn env_var(key: &str) -> Result<String, VarError> {
    std::env::var(key)
}

impl RemoteTarget {
    // The switches below are only where each thing starts. Admins change them while the site runs:
    // see `domain::visibility`.

    /// Whether the Tracing module is offered in the module picker.
    pub const fn tracing_enabled(&self) -> bool {
        match self {
            Self::Local | Self::Sandbox => true,
            Self::Release => false, // TRACING: enable on release
        }
    }

    /// Whether the AI Creator entry points (Home button, Studio card) are shown.
    pub const fn ai_creator_enabled(&self) -> bool {
        match self {
            Self::Local | Self::Sandbox => true,
            Self::Release => false, // AI CREATOR: enable on release
        }
    }

    /// Whether the Word Puzzles module is offered in the module picker.
    pub const fn word_puzzles_enabled(&self) -> bool {
        match self {
            Self::Local | Self::Sandbox => true,
            Self::Release => false, // WORD PUZZLES: enable on release
        }
    }

    /// Whether the Alef-Bet Wheel and the Shoresh Wheel are offered in the module picker.
    pub const fn wheels_enabled(&self) -> bool {
        match self {
            Self::Local | Self::Sandbox => true,
            Self::Release => false, // WHEELS: enable on release, after their recordings are uploaded
        }
    }

    /// Whether the Dig Site is offered in the module picker.
    pub const fn dig_site_enabled(&self) -> bool {
        match self {
            Self::Local | Self::Sandbox => true,
            Self::Release => false, // DIG SITE: enable on release, after its content is reviewed
        }
    }

    /// Whether Say It is offered in the module picker, and may listen to students.
    pub const fn say_it_enabled(&self) -> bool {
        match self {
            Self::Local | Self::Sandbox => true,
            Self::Release => false, // SAY IT: enable on release, after legal advice on children's voices
        }
    }

    /// Whether Custom Activities are offered in the module picker: uploaded folders of web files.
    pub const fn html_packages_enabled(&self) -> bool {
        match self {
            Self::Local | Self::Sandbox => true,
            Self::Release => false, // CUSTOM ACTIVITY: enable on release
        }
    }

    pub const fn s3_endpoint(&self) -> Option<&'static str> {
        match self {
            Self::Local => None,
            Self::Sandbox | Self::Release => Some("https://storage.googleapis.com"),
        }
    }

    pub const fn s3_processing_bucket(&self) -> Option<&'static str> {
        match self {
            Self::Local => None,
            Self::Sandbox => Some("ji-cloud-sandbox-processing-eu-001"),
            Self::Release => Some("ji-cloud-processing-eu-001"),
        }
    }

    /// The bucket of the uploaded folders of Custom Activities
    pub const fn s3_html_packages_bucket(&self) -> Option<&'static str> {
        match self {
            Self::Local => None,
            Self::Sandbox => Some("ji-cloud-sandbox-html-packages-eu-001"),
            Self::Release => Some("ji-cloud-html-packages-eu-001"),
        }
    }

    pub const fn s3_bucket(&self) -> Option<&'static str> {
        match self {
            Self::Local => None,
            Self::Sandbox => Some("ji-cloud-sandbox-uploads-origin-eu-001"),
            Self::Release => Some("ji-cloud-uploads-origin-eu-001"),
        }
    }

    /// The Google Cloud project that the API works in
    pub const fn google_project(&self) -> &'static str {
        match self {
            Self::Local | Self::Sandbox => "ji-cloud-developer-sandbox",
            Self::Release => "ji-cloud",
        }
    }

    pub const fn google_credentials_env_name(&self) -> &'static str {
        match self {
            Self::Local => "GOOGLE_APPLICATION_CREDENTIALS_DEV_SANDBOX",
            Self::Sandbox => "GOOGLE_APPLICATION_CREDENTIALS_DEV_SANDBOX",
            Self::Release => "GOOGLE_APPLICATION_CREDENTIALS_DEV_RELEASE",
        }
    }

    pub fn api_assigned_url(&self) -> String {
        match self {
            Self::Local => env_var("LOCAL_API_URL").unwrap_or(format!("http://{LOCALHOST}:8080")),
            Self::Sandbox => "https://ji-cloud-api-sandbox-wlv5av7voq-ew.a.run.app".to_string(),
            Self::Release => "https://ji-cloud-api-zkhkelxlzq-ew.a.run.app".to_string(),
        }
    }

    pub fn api_url(&self) -> String {
        match self {
            Self::Local => env_var("LOCAL_API_URL").unwrap_or(format!("http://{LOCALHOST}:8080")),
            Self::Sandbox => "https://api.sandbox.jigzi.org".to_string(),
            Self::Release => "https://api.jigzi.org".to_string(),
        }
    }

    pub fn uploads_url(&self) -> String {
        match self {
            Self::Local => env_var("LOCAL_UPLOADS_URL")
                .unwrap_or(format!("http://{LOCALHOST}:9000/test-bucket")),
            Self::Sandbox => "https://uploads.sandbox.jigzi.org".to_string(),
            Self::Release => "https://uploads.jigzi.org".to_string(),
        }
    }

    pub fn media_url(&self) -> String {
        match self {
            Self::Local => env_var("LOCAL_MEDIA_URL").unwrap_or(format!("http://{LOCALHOST}:4102")),
            Self::Sandbox | Self::Release => "https://media.jigzi.org".to_string(),
        }
    }

    pub fn legacy_url(&self) -> String {
        match self {
            Self::Local => {
                env_var("LOCAL_LEGACY_URL").unwrap_or(format!("http://{LOCALHOST}:4106"))
                //"https://legacy.jigzi.org".to_string()
            }
            Self::Sandbox | Self::Release => "https://legacy.jigzi.org".to_string(),
        }
    }

    pub fn pages_url(&self) -> String {
        match self {
            Self::Local => {
                env_var("LOCAL_FRONTEND_URL").unwrap_or(format!("http://{LOCALHOST}:4104"))
            }
            Self::Sandbox => "https://sandbox.jigzi.org".to_string(),
            Self::Release => "https://jigzi.org".to_string(),
        }
    }
    pub fn pages_url_iframe(&self) -> String {
        match self {
            Self::Local => {
                env_var("LOCAL_PAGES_URL_IFRAME").unwrap_or(format!("http://{LOCALHOST}:4104"))
            }
            Self::Sandbox => "https://sandbox.jigzi.org".to_string(),
            Self::Release => "https://jigzi.org".to_string(),
        }
    }

    pub fn frontend_url(&self) -> String {
        match self {
            Self::Local => {
                env_var("LOCAL_FRONTEND_URL").unwrap_or(format!("http://{LOCALHOST}:4104"))
            }
            Self::Sandbox => "https://frontend.sandbox.jigzi.org".to_string(),
            Self::Release => "https://frontend.jigzi.org".to_string(),
        }
    }

    pub fn spa_url(&self, app: &str, path: &str) -> String {
        format!("{}/{}/{}", self.frontend_url(), app, path)
    }

    //route_path is the full path, i.e. what comes from Route::into on the frontend
    pub fn spa_iframe(&self, route_path: &str) -> String {
        format!("{}{}", self.pages_url_iframe(), route_path)
    }

    pub fn static_url(&self, path: &str) -> String {
        format!("{}/static/{}", self.frontend_url(), path)
    }

    pub const fn host(&self) -> Option<&'static str> {
        None
    }

    pub fn media_ui_url(&self) -> String {
        format!("{}/ui", self.media_url())
    }

    pub fn media_audio_url(&self) -> String {
        format!("{}/audio", self.media_url())
    }

    pub fn replace_media_ui<S: AsRef<str>>(&self, s: S) -> String {
        s.as_ref()
            .replace("%MEDIA_UI%", &format!("{}/ui", self.media_url()))
    }

    pub fn google_maps_url(&self) -> &'static str {
        match self {
            // these are _apparently_ public?
            Self::Local
            | Self::Sandbox => "https://maps.googleapis.com/maps/api/js?key=AIzaSyCtU4taX_GG36bXfZr98HSwZTBNYo9HS1I&libraries=places",
            Self::Release => "https://maps.googleapis.com/maps/api/js?key=AIzaSyCU1HygSZgK4L3qPdRmrV-dTnS1GBBiqyE&libraries=places"
        }
    }

    pub fn jigzi_info_email(&self) -> &'static str {
        match self {
            Self::Local | Self::Sandbox => "JiTestLB@gmail.com",
            Self::Release => "info@jigzi.org",
        }
    }

    pub fn screenshot_url(&self) -> String {
        match self {
            Self::Local | Self::Sandbox => {
                format!("{}/queueScreenshotSandbox", self.cloud_functions_url())
            }
            Self::Release => {
                format!("{}/queueScreenshotRelease", self.cloud_functions_url())
            }
        }
    }

    /// The function that gives out the packages of Custom Activities, next to which the API finds
    /// the test browser. They play from Fastly instead: `htmlPackagesUrl` in the frontend.
    pub fn html_packages_url(&self) -> String {
        match self {
            Self::Local => env_var("LOCAL_HTML_PACKAGES_URL")
                .unwrap_or(format!("{}/html-package", self.cloud_functions_url())),
            Self::Sandbox | Self::Release => {
                format!("{}/html-package", self.cloud_functions_url())
            }
        }
    }

    /// The addresses of the MCP server, through which AI apps work in people's accounts. An app may
    /// sign in only for one of these. The first is the one to show; the second always works,
    /// because Google gives it, also before the first is set up.
    pub const fn mcp_urls(&self) -> &'static [&'static str] {
        match self {
            Self::Local => &["http://localhost:4113"],
            Self::Sandbox => &[
                "https://mcp.sandbox.jigzi.org",
                "https://ji-cloud-mcp-sandbox-wlv5av7voq-ew.a.run.app",
            ],
            Self::Release => &[
                "https://mcp.jigzi.org",
                "https://ji-cloud-mcp-zkhkelxlzq-ew.a.run.app",
            ],
        }
    }

    /// The Cloud Tasks queue of the checks of Custom Activities. `None`: a check starts by itself.
    pub const fn html_packages_queue(&self) -> Option<&'static str> {
        match self {
            Self::Local => None,
            Self::Sandbox => Some(
                "projects/ji-cloud-developer-sandbox/locations/europe-west1/queues/html-package-check",
            ),
            Self::Release => {
                Some("projects/ji-cloud/locations/us-central1/queues/html-package-check")
            }
        }
    }

    pub const fn cloud_functions_url(&self) -> &'static str {
        match self {
            Self::Local | Self::Sandbox => {
                "https://europe-west1-ji-cloud-developer-sandbox.cloudfunctions.net"
            }
            Self::Release => "https://europe-west1-ji-cloud.cloudfunctions.net",
        }
    }

    pub const fn as_str(&self) -> &'static str {
        match self {
            Self::Local => "local",
            Self::Sandbox => "sandbox",
            Self::Release => "release",
        }
    }
}
