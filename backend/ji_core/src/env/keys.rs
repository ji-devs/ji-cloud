pub mod google {
    pub const DISABLE: &str = "DISABLE_GOOGLE_CLOUD";

    pub const PROJECT_ID: &str = "PROJECT_ID";
}

pub mod s3 {
    /// The s3 endpoint to connect to.
    /// Is optional. If missing, all s3 related services will be disabled,
    /// all related routes will return "501 - Not Implemented" and a warning will be emitted.
    pub const ENDPOINT: &str = "S3_ENDPOINT";

    /// The s3 bucket that should be used for media.
    /// Is optional. If missing, all s3 related services will be disabled,
    /// all related routes will return "501 - Not Implemented" and a warning will be emitted.
    pub const MEDIA_BUCKET: &str = "S3_BUCKET";

    /// The s3 bucket that should be used for media to be processed.
    /// Is optional. If missing, all s3 related services will be disabled,
    /// all related routes will return "501 - Not Implemented" and a warning will be emitted.
    pub const PROCESSING_BUCKET: &str = "S3_PROCESSING_BUCKET";

    /// The s3 access key.
    /// Is optional. If missing, all s3 related services will be disabled,
    /// all related routes will return "501 - Not Implemented" and a warning will be emitted.
    pub const ACCESS_KEY: &str = "GOOGLE_S3_ACCESS_KEY";

    /// The s3 access key's secret.
    /// Is optional. If missing, all s3 related services will be disabled,
    /// all related routes will return "501 - Not Implemented" and a warning will be emitted.
    pub const SECRET: &str = "GOOGLE_S3_ACCESS_SECRET";

    /// Disable S3 locally (avoiding the warnings for missing secrets)
    /// if specified in a way that maps to `true` (currently "true", "1", "y"), all s3 related services will be disabled
    /// all related routes will return "501 - Not Implemented".
    pub const DISABLE: &str = "S3_LOCAL_DISABLE_CLIENT";
}

pub mod email {
    /// Disable email client locally (avoiding the warnings for missing secrets)
    /// If specified in a way that maps to `true` (currently "true", "1", "y"), all mailing related services,
    /// such as email verification, password resetting, and email changing(1) will be disabled.
    /// all related routes will return "501 - Not Implemented"
    /// (1): currently not implemented.
    pub const DISABLE: &str = "SENDGRID_DISABLE_LOCAL";

    /// Sendgrid / email client api key.
    /// Is optional. If missing, all mailing services will be disabled,
    /// all related routes will return "501 - Not Implemented" and a warning will be emitted.
    pub const API_KEY: &str = "SENDGRID_API_KEY";

    /// Email client sender email address.
    /// Is optional. If missing, all mailing services will be disabled,
    /// all related routes will return "501 - Not Implemented" and a warning will be emitted.
    pub const SENDER_EMAIL: &str = "EMAIL_SENDER_ADDRESS";

    /// Email INFO client RECEIVER email address for Admin alerts.
    /// Is optional. If missing, all mailing services will be disabled,
    /// all related routes will return "501 - Not Implemented" and a warning will be emitted.
    pub const EMAIL_INFO_ADDRESS: &str = "EMAIL_INFO_ADDRESS";

    /// Email client template ID for verifying emails at signup.
    /// Is optional. If missing, email verification (at signup) will be disabled,
    /// all related routes will return "501 - Not Implemented" and a warning will be emitted.
    pub const SIGNUP_VERIFY_TEMPLATE: &str = "EMAIL_SIGNUP_VERIFY_TEMPLATE";

    /// Email client template ID for resetting passwords.
    /// Is optional. If missing, password resetting will be disabled,
    /// all related routes will return "501 - Not Implemented" and a warning will be emitted.
    pub const PASSWORD_RESET_TEMPLATE: &str = "EMAIL_PASSWORD_RESET_TEMPLATE";

    /// Email client template ID for resetting emails.
    /// Is optional. If missing, email resetting will be disabled,
    /// all related routes will return "501 - Not Implemented" and a warning will be emitted.
    pub const EMAIL_RESET_TEMPLATE: &str = "EMAIL_RESET_TEMPLATE";

    /// Email client template ID for Welcome to Jigzi emails.
    /// Is optional. If missing, email resetting will be disabled,
    /// all related routes will return "501 - Not Implemented" and a warning will be emitted.
    pub const EMAIL_WELCOME_JIGZI_TEMPLATE: &str = "EMAIL_WELCOME_JIGZI_TEMPLATE";
}

#[cfg(feature = "db")]
pub mod db {
    pub const DATABASE_URL: &str = "DATABASE_URL";
    pub const PASSWORD: &str = "DB_PASS";
    pub const INSTANCE_CONNECTION_NAME: &str = "INSTANCE_CONNECTION_NAME";
    pub const SOCKET_PATH: &str = "DB_SOCKET_PATH";
}

pub mod algolia {
    /// The ID of the algolia application.
    /// Is optional. If missing, all algolia related services will be disabled,
    /// all related routes will return "501 - Not Implemented" and a warning will be emitted.
    pub const APPLICATION_ID: &str = "ALGOLIA_PROJECT_ID";

    /// The index to use for indexing and backend searches.
    /// Is optional. If missing, indexing will be disabled,
    /// search related routes will return a "501 - Not Implemented" and a warning will be emitted.
    pub const MEDIA_INDEX: &str = "ALGOLIA_MEDIA_INDEX";

    /// The index to use for indexing and backend searches.
    /// Is optional. If missing, *jig* indexing will be disabled,
    /// search related routes will return a "501 - Not Implemented" and a warning will be emitted.
    pub const JIG_INDEX: &str = "ALGOLIA_JIG_INDEX";

    /// The index to use for indexing and backend searches.
    /// Is optional. If missing, *resource* indexing will be disabled,
    /// search related routes will return a "501 - Not Implemented" and a warning will be emitted.
    pub const RESOURCE_INDEX: &str = "ALGOLIA_RESOURCE_INDEX";

    /// The index to use for indexing and backend searches.
    /// Is optional. If missing, *PLAYLIST* indexing will be disabled,
    /// search related routes will return a "501 - Not Implemented" and a warning will be emitted.
    pub const PLAYLIST_INDEX: &str = "ALGOLIA_PLAYLIST_INDEX";

    /// The index to use for indexing and backend searches.
    /// Is optional. If missing, *circle* indexing will be disabled,
    /// search related routes will return a "501 - Not Implemented" and a warning will be emitted.
    pub const CIRCLE_INDEX: &str = "ALGOLIA_CIRCLE_INDEX";

    /// The index to use for indexing and backend searches.
    /// Is optional. If missing, *Public User* indexing will be disabled,
    /// search related routes will return a "501 - Not Implemented" and a warning will be emitted.
    pub const PUBLIC_USER_INDEX: &str = "ALGOLIA_PUBLIC_USER_INDEX";

    /// The index to use for indexing and backend searches.
    /// Is optional. If missing, *User* indexing will be disabled,
    /// search related routes will return a "501 - Not Implemented" and a warning will be emitted.
    pub const USER_INDEX: &str = "ALGOLIA_USER_INDEX";

    /// The index to use for indexing and backend searches.
    /// Is optional. If missing, *Course* indexing will be disabled,
    /// search related routes will return a "501 - Not Implemented" and a warning will be emitted.
    pub const COURSE_INDEX: &str = "ALGOLIA_COURSE_INDEX";

    /// The key the backend uses for managing- indexing- [`MEDIA_INDEX`] and [`JIG_INDEX`].
    /// Needs the `addObject`, `deleteObject`, `settings`, and `editSettings` ACLs, access to `MEDIA_INDEX`, and `JIG_INDEX`.
    /// Is optional. If missing, indexing will be disabled, and a warning will be logged.
    pub const MANAGEMENT_KEY: &str = "ALGOLIA_MANAGEMENT_KEY";

    /// The key that the backend uses for searching [`MEDIA_INDEX`] and [`JIG_INDEX`].
    /// Needs the `search` ACL with access to `MEDIA_INDEX` and `JIG_INDEX`.
    /// Is optional. If missing, searching will be disabled, attempting
    /// to use search related routes will return a "501 - Not Implemented" and a warning will be logged.
    pub const BACKEND_SEARCH_KEY: &str = "ALGOLIA_BACKEND_SEARCH_KEY";

    /// The key to use for the *frontend* for the algolia client.
    /// This key should be ratelimited, and restricted to a specific set of indecies:
    /// *possibly* `MEDIA_INDEX` and *definitely* any search suggestion indecies related to it.
    /// Is optional, if not present, routes related to creating search keys for the frontend will return "501 - Not Implemented" and a warning will be logged.
    pub const FRONTEND_SEARCH_KEY: &str = "ALGOLIA_FRONTEND_SEARCH_KEY";
}

/// Must be 32 bytes of hex
pub const TOKEN_SECRET: &str = "TOKEN_SECRET";

/// Encrypts the passwords and card tokens of students in ClassMate classes (32 bytes, as hex).
/// Is optional. If missing, ClassMate is switched off: its routes return "501 - Not Implemented".
/// Changing it makes every stored password and printed card unreadable.
pub const CLASS_PASSWORD_KEY: &str = "CLASS_PASSWORD_KEY";

/// Enable play URL signature verification. Defaults to false.
pub const ENABLE_URL_SIGNATURE_VERIFICATION: &str = "ENABLE_URL_SIGNATURE_VERIFICATION";

/// How long *login* tokens are valid for (measured in seconds).
/// This environment variable can only be set on `local`
/// This environment variable is optional, if missing it will use the server's compiled default (an indeterminate but reasonable amount of time)
pub const LOGIN_TOKEN_VALID_DURATION: &str = "LOGIN_TOKEN_VALID_DURATION";

/// Comma-separated ISO 3166-1 alpha-2 country codes to block at signup.
pub const BLOCKED_SIGNUP_COUNTRIES: &str = "BLOCKED_SIGNUP_COUNTRIES";

pub const PIXABAY_SEARCH_KEY: &str = "PIXABAY_SEARCH_KEY";

/// Anthropic API key, for Word Puzzles word and clue suggestions.
/// Is optional. If missing, the suggestion routes return "501 - Not Implemented" and the editor
/// hides its suggestion controls.
pub const ANTHROPIC_API_KEY: &str = "ANTHROPIC_API_KEY";

/// Recraft API key, for "Edit a copy with AI" in the admin image library: the assistant generates
/// brand-new pictures with Recraft. Is optional: without it the assistant can only edit (Gemini).
/// If it and `GEMINI_API_KEY` are both missing (or S3 or `ANTHROPIC_API_KEY` is), the AI-edit
/// routes return "501 - Not Implemented" and the admin hides the feature.
pub const RECRAFT_API_KEY: &str = "RECRAFT_API_KEY";

/// Gemini API key (Google AI Studio), for "Edit a copy with AI" in the admin image library: the
/// assistant edits pictures with Gemini. Is optional: without it the assistant can only generate
/// brand-new pictures (Recraft).
pub const GEMINI_API_KEY: &str = "GEMINI_API_KEY";

/// The Gemini image model for AI edits. Optional, defaults to `gemini-nano-banana-3`.
pub const GEMINI_IMAGE_MODEL: &str = "GEMINI_IMAGE_MODEL";

/// The Claude model for Word Puzzles suggestions. Optional, defaults to `claude-sonnet-5-5`.
pub const ANTHROPIC_MODEL: &str = "ANTHROPIC_MODEL";

/// ID of the google oauth client.
/// Is optional. If missing, all google-oauth related services will be disabled,
/// all related routes will return "501 - Not Implemented" and a warning will be emitted.
pub const GOOGLE_OAUTH_CLIENT: &str = "GOOGLE_OAUTH_CLIENT";

/// Secret for the google oauth client.
/// Is optional. If missing, all google-oauth related services will be disabled,
/// all related routes will return "501 - Not Implemented" and a warning will be emitted.
pub const GOOGLE_OAUTH_SECRET: &str = "GOOGLE_OAUTH_SECRET";

/// Secret for the Google Translate APIs.
/// Is optional. If missing, all Google Api related services will be disabled,
/// all related routes will return "501 - Not Implemented" and a warning will be emitted.
pub const GOOGLE_API_KEY: &str = "GOOGLE_API_KEY";

/// Secret for Stripe API
pub const STRIPE_SECRET_KEY: &str = "STRIPE_SECRET_KEY";

/// Stripe Webhook secret
pub const STRIPE_WEBHOOK_SECRET: &str = "STRIPE_WEBHOOK_SECRET";
