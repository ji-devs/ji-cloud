//! Types for admin routes.
use crate::api::endpoints::PathPart;
use crate::domain::billing::{Account, AccountUser, AdminSchool, SchoolNameId};
use crate::domain::image::generate::ImageGenerationModel;
use crate::domain::user::UserId;
use crate::domain::{billing::SchoolId, ItemCount, Page, PageLimit};
use chrono::Utc;
use macros::make_path_parts;
use serde::{Deserialize, Serialize};
use strum_macros::{Display, EnumIter};

make_path_parts!(AdminUserExportPath => "/v1/admin/export/users");
/// Request to export data
#[derive(Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct AdminUserExportRequest {
    ///
    pub date_filter_type: DateFilterType,
    /// Optionally the date to export data from
    pub from_date: Option<chrono::DateTime<Utc>>,
    /// Optionally the date to export data to
    pub to_date: Option<chrono::DateTime<Utc>>,
    /// Filter by blocked status: None = all users, Some(true) = blocked only, Some(false) = active only
    #[serde(default)]
    pub blocked: Option<bool>,
}

make_path_parts!(AdminJigExportPath => "/v1/admin/export/jigs");

make_path_parts!(AdminPlaylistExportPath => "/v1/admin/export/playlists");

/// Type of filter to apply for the date ranges
#[derive(Display, EnumIter, Serialize, Deserialize, Debug, Clone, Eq, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "lowercase")]
pub enum DateFilterType {
    /// Only filter on new records
    #[strum(serialize = "Only new records")]
    OnlyNew,
    /// Only filter on updated records
    #[strum(serialize = "Only updated records")]
    OnlyUpdated,
    /// Filter by either new or updated records
    #[strum(serialize = "New or updated records")]
    Either,
}

impl Default for DateFilterType {
    fn default() -> Self {
        Self::OnlyNew
    }
}

make_path_parts!(AdminSchoolsPath => "/v1/admin/schools");

/// Request to list school names
#[derive(Default, Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct SearchSchoolsParams {
    /// String to search school names by
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub q: Option<String>,
    /// If `Some` then whether to filter by verified or unverified, otherwise return all schools
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub verified: Option<bool>,
    /// Current page of results
    #[serde(default)]
    pub page: Page,
    /// Total schools per page to return
    #[serde(default)]
    pub page_limit: PageLimit,
}

/// List of school names and their associated schools
#[derive(Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct SearchSchoolsResponse {
    /// List of schools
    pub schools: Vec<AdminSchool>,
    /// Count of pages
    pub pages: ItemCount,
    /// Total count of schools for this query
    pub total_schools_count: ItemCount,
}

make_path_parts!(AdminSchoolAccountPath => "/v1/admin/schools/{}" => SchoolId);

/// Request to create a new school account
#[derive(Debug, Serialize, Deserialize, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct GetAdminSchoolAccountResponse {
    /// School name
    pub school: AdminSchool,
    /// Account associated with the school
    pub account: Account,
    /// School location
    pub users: Vec<AccountUser>,
}

make_path_parts!(AdminVerifySchoolPath => "/v1/admin/schools/verify");

/// Request to update verification of a `SchoolName`
#[derive(Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct VerifySchoolRequest {
    /// The ID of the school to update verification
    pub school_id: SchoolId,
    /// Whether this school should be marked verified or not
    pub verified: bool,
}

make_path_parts!(ImportSchoolNamesPath => "/v1/admin/import-school-names");

make_path_parts!(InviteSchoolUsersPath => "/v1/admin/invite-users");

/// Request to invite users to a school by ID. The data is a newline separated list
/// of user emails.
#[derive(Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct InviteSchoolUsersRequest {
    /// School ID to invite users to
    pub school_id: SchoolId,
    /// Newline-separated list of user emails
    pub data: String,
}

/// Response holding list of failed emails and the reasons
#[derive(Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct InviteSchoolUsersResponse {
    /// List of failed invites
    pub failures: Vec<InviteSchoolUserFailure>,
}

/// Represents a failed invited user
#[derive(Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct InviteSchoolUserFailure {
    /// The users email
    pub email: String,
    /// The reason the user could not be associated
    pub reason: InviteFailedReason,
}

/// Possible invite failure reasons
#[derive(Display, Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub enum InviteFailedReason {
    /// The user already has an individual account
    #[strum(serialize = "Has individual account")]
    HasIndividualAccount,
    /// The user is already associated with another school
    #[strum(serialize = "Associated with another school")]
    AssociatedWithSchool,
    /// The user could not be found (not registered yet)
    #[strum(serialize = "Not found")]
    UserNotFound,
    /// The user hasn't completed setting up their profile
    #[strum(serialize = "Incomplete profile")]
    IncompleteProfile,
}

make_path_parts!(SchoolNamesPath => "/v1/admin/school-names");

make_path_parts!(UpdateSchoolNamePath => "/v1/admin/school-names/{}" => SchoolNameId);

make_path_parts!(SetInternalSchoolNamePath => "/v1/admin/schools/{}/school-name" => SchoolId);

make_path_parts!(SetAccountTierOverridePath => "/v1/admin/users/{}/tier-override" => UserId);

make_path_parts!(DeleteUserAccountPath => "/v1/admin/users/{}/account" => UserId);

make_path_parts!(AdminSwitchToBasicAuthPath => "/v1/admin/users/{}/basic-auth" => UserId);

make_path_parts!(AdminSendPasswordResetPath => "/v1/admin/users/{}/password-reset" => UserId);

make_path_parts!(RemoveUserFromSchoolPath => "/v1/admin/schools/{}/users" => SchoolId);

make_path_parts!(AdminSearchSettingsPath => "/v1/admin/search-settings");

/// Google Translate codes of the languages activity text can be translated
/// into: the 13 JIG languages. Hebrew is `iw` here (Google's code), `he` in
/// JIG languages.
pub const CONTENT_TRANSLATION_LANGUAGES: [&str; 13] = [
    "en", "iw", "es", "pt", "ru", "fr", "nl", "sv", "ar", "de", "hu", "it", "yi",
];

/// Price used for the cost estimate: dollars per million characters sent to
/// Google Translate.
pub const CONTENT_TRANSLATION_USD_PER_MILLION_CHARS: f64 = 20.0;

/// Maps a JIG language code to the Google Translate code (`he` → `iw`).
#[must_use]
pub fn jig_language_to_google(code: &str) -> &str {
    match code {
        "he" => "iw",
        other => other,
    }
}

/// Maps a Google Translate language code to the JIG language code (`iw` → `he`).
#[must_use]
pub fn google_language_to_jig(code: &str) -> &str {
    match code {
        "iw" => "he",
        other => other,
    }
}

/// Search settings, as returned to admins.
#[derive(Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct SearchSettingsResponse {
    /// Whether activity text is machine-translated for search. Off by default;
    /// while off, nothing is translated or spent.
    pub content_translation_enabled: bool,

    /// Target languages (Google codes, see [`CONTENT_TRANSLATION_LANGUAGES`]).
    pub content_translation_languages: Vec<String>,

    /// Maximum number of characters that may be sent to Google Translate.
    pub content_translation_char_budget: i64,

    /// Characters sent to Google Translate so far.
    pub content_translation_chars_used: i64,

    /// What translating the remaining activity text would cost.
    pub estimate: ContentTranslationEstimate,
}

/// Estimate of the work left for the activity-text translation job.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct ContentTranslationEstimate {
    /// Published JIGs whose activity text isn't translated for the current
    /// language list yet.
    pub jig_count: i64,

    /// Characters that would be sent to Google Translate.
    pub chars: i64,

    /// Estimated cost in US dollars.
    pub cost_usd: f64,
}

/// Request to change the search settings. Fields left out are unchanged.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct UpdateSearchSettingsRequest {
    /// Switch activity-text translation on or off.
    #[serde(default)]
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub content_translation_enabled: Option<bool>,

    /// Target languages (Google codes; `he` is accepted for Hebrew).
    #[serde(default)]
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub content_translation_languages: Option<Vec<String>>,

    /// Character budget.
    #[serde(default)]
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub content_translation_char_budget: Option<i64>,

    /// Reset the characters used so far to zero.
    #[serde(default)]
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub reset_chars_used: bool,
}

make_path_parts!(AdminImageGenerationSettingsPath => "/v1/admin/image-generation-settings");

/// Settings of "Generate with AI" in the image picker, as returned to admins.
#[derive(Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct ImageGenerationSettingsResponse {
    /// The model that draws the pictures
    pub model: ImageGenerationModel,
    /// How often one user can generate in 24 hours; `None` for no limit. Admins have none.
    pub max_per_day: Option<u32>,
    /// What everybody's pictures together may cost in 24 hours, in dollars. Admins may go on.
    pub max_total_dollars: u32,
    /// What everybody's pictures of the last 24 hours cost, in micro-dollars
    pub day_cost_micro_usd: i64,
    /// Generations in the last 30 days (each makes a few options)
    pub recent_count: i64,
    /// What they cost, in micro-dollars
    pub recent_cost_micro_usd: i64,
}

/// Highest limit a day that admins can set for "Generate with AI", of times and of dollars
pub const MAX_IMAGE_GENERATION_LIMIT: u32 = 10_000;

/// Request to change the settings of "Generate with AI". What is left out stays as it is.
#[derive(Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct UpdateImageGenerationSettingsRequest {
    /// The model that draws the pictures
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub model: Option<ImageGenerationModel>,
    /// How often one user can generate in 24 hours, up to [`MAX_IMAGE_GENERATION_LIMIT`]. `null` for no limit.
    #[serde(
        default,
        deserialize_with = "super::deserialize_optional_field",
        skip_serializing_if = "Option::is_none"
    )]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub max_per_day: Option<Option<u32>>,
    /// What everybody's pictures together may cost in 24 hours, in dollars, up to
    /// [`MAX_IMAGE_GENERATION_LIMIT`]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub max_total_dollars: Option<u32>,
}
