//! Types for Courses.
use crate::domain::{UpdateNonNullable, UpdateNullable};
use chrono::{DateTime, Utc};
use macros::make_path_parts;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use strum_macros::Display;

use self::unit::{CourseUnit, CourseUnitId};

use super::{
    super::api::endpoints::PathPart,
    additional_resource::AdditionalResource,
    asset::{DraftOrLive, PrivacyLevel, UserOrMe},
    category::CategoryId,
    meta::ResourceTypeId,
    module::LiteModule,
    user::UserId,
};

pub mod unit;

wrap_uuid! {
    /// Wrapper type around [`Uuid`], represents the ID of a Course.
    pub struct CourseId
}

make_path_parts!(CourseCreatePath => "/v1/course");

/// Request to create a new Course.
///
/// This creates the draft and live [Course Data](Course Data) copies with the requested info.
#[derive(Serialize, Deserialize, Debug, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct CourseCreateRequest {
    /// The Course's name.
    #[serde(default)]
    pub display_name: String,

    /// Description of the Course. Defaults to empty string.
    #[serde(default)]
    pub description: String,

    /// The language the Course uses.
    ///
    /// NOTE: in the format `en`, `eng`, `en-US`, `eng-US` or `eng-USA`. To be replaced with a struct that enforces this.
    #[serde(default)]
    pub language: String,

    /// The Course's categories.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    #[serde(default)]
    pub categories: Vec<CategoryId>,
}

/// The over-the-wire representation of a Course's data. This can either be the live copy or the draft copy.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct CourseData {
    /// Whether the Course data is the live copy or the draft.
    pub draft_or_live: DraftOrLive,

    /// The Course's name.
    pub display_name: String,

    /// The language the Course uses.
    ///
    /// NOTE: in the format `en`, `eng`, `en-US`, `eng-US` or `eng-USA`. To be replaced with a struct that enforces this.
    pub language: String,

    /// Description of the Course.
    pub description: String,

    /// When the Course was last edited
    pub last_edited: Option<DateTime<Utc>>,

    /// Duration of Course
    pub duration: Option<u32>,

    /// The privacy level on the Course.
    pub privacy_level: PrivacyLevel,

    /// Other keywords used to searched for Courses
    pub other_keywords: String,

    /// translated keywords used to searched for Courses
    pub translated_keywords: String,

    /// translated descriptions
    #[serde(default)]
    pub translated_description: HashMap<String, String>,

    /// This Course's cover.
    pub cover: Option<LiteModule>,

    /// The Course's categories.
    pub categories: Vec<CategoryId>,

    /// Additional resources of this Course.
    pub additional_resources: Vec<AdditionalResource>,

    /// List of Course Units within the Course
    pub units: Vec<CourseUnit>,
}

/// Admin rating for a course
#[derive(Serialize, Deserialize, Debug, Clone, Copy, Eq, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[cfg_attr(feature = "backend", derive(sqlx::Type))]
#[serde(rename_all = "camelCase")]
#[repr(i16)]
pub enum CourseRating {
    #[allow(missing_docs)]
    One = 1,
    #[allow(missing_docs)]
    Two = 2,
    #[allow(missing_docs)]
    Three = 3,
}

impl TryFrom<u8> for CourseRating {
    type Error = ();

    fn try_from(num: u8) -> Result<Self, Self::Error> {
        match num {
            1 => Ok(Self::One),
            2 => Ok(Self::Two),
            3 => Ok(Self::Three),
            _ => Err(()),
        }
    }
}

/// These fields can be edited by admin and can be viewed by everyone
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct CourseAdminData {
    /// Rating for jig, weighted for jig search
    #[serde(default)]
    pub rating: Option<CourseRating>,

    /// if true does not appear in search
    pub blocked: bool,

    /// Indicates jig has been curated by admin
    pub curated: bool,

    /// Whether the resource is a premium resource
    pub premium: bool,

    /// Whether playback requires a signed URL.
    pub requires_signature: bool,
}

impl Default for CourseAdminData {
    fn default() -> Self {
        Self {
            rating: None,
            blocked: false,
            curated: false,
            premium: false,
            requires_signature: true,
        }
    }
}

/// The response returned when a request for `GET`ing a Course is successful.
#[derive(Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct CourseResponse {
    /// The ID of the Course.
    pub id: CourseId,

    /// When (if at all) the Course has published a draft to live.
    pub published_at: Option<DateTime<Utc>>,

    /// The ID of the Course's original creator ([`None`] if unknown).
    pub creator_id: Option<UserId>,

    /// The current author
    pub author_id: Option<UserId>,

    /// The author's name, as "{given_name} {family_name}".
    pub author_name: Option<String>,

    /// Number of likes on Course
    pub likes: i64,

    /// Number of plays Course
    pub plays: i64,

    /// Live is current to Draft
    pub live_up_to_date: bool,

    /// The data of the requested Course.
    pub course_data: CourseData,

    /// Admin data for a course
    pub admin_data: CourseAdminData,

    /// Pre-signed share URL for this course.
    #[serde(default)]
    pub share_url: String,

    /// Pre-signed student share URL for this course.
    #[serde(default)]
    pub student_share_url: String,
}

make_path_parts!(CourseGetLivePath => "/v1/course/{}/live" => CourseId);

make_path_parts!(CourseGetDraftPath => "/v1/course/{}/draft" => CourseId);

make_path_parts!(CourseShareUrlPath => "/v1/course/{}/share-url" => CourseId);

/// Request for generating a signed play URL for a Course.
#[derive(Serialize, Deserialize, Debug, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct CourseShareUrlRequest {}

/// Response containing a signed share URL for a Course.
#[derive(Serialize, Deserialize, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct CourseShareUrlResponse {
    /// The signed share URL.
    pub share_url: String,

    /// The signed student share URL.
    pub student_share_url: String,
}

make_path_parts!(CourseUpdateDraftDataPath => "/v1/course/{}" => CourseId);

make_path_parts!(CourseClonePath => "/v1/course/{}/clone" => CourseId);

/// Request for updating a Course's draft data.
#[derive(Serialize, Deserialize, Debug, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct CourseUpdateDraftDataRequest {
    /// The Course's name.
    #[serde(skip_serializing_if = "Option::is_none")]
    #[serde(default)]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub display_name: Option<String>,

    /// The current author
    #[serde(skip_serializing_if = "Option::is_none")]
    #[serde(default)]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub author_id: Option<UserId>,

    /// Description of the Course.
    #[serde(skip_serializing_if = "Option::is_none")]
    #[serde(default)]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub description: Option<String>,

    /// Estimated User Duration of the Course.
    #[serde(skip_serializing_if = "Option::is_none")]
    #[serde(default)]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub duration: Option<u32>,

    /// The language the Course uses.
    ///
    /// NOTE: in the format `en`, `eng`, `en-US`, `eng-US` or `eng-USA`. To be replaced with a struct that enforces this.
    #[serde(skip_serializing_if = "Option::is_none")]
    #[serde(default)]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub language: Option<String>,

    /// Privacy level for the Course.
    #[serde(skip_serializing_if = "Option::is_none")]
    #[serde(default)]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub privacy_level: Option<PrivacyLevel>,

    /// Additional keywords for searches
    #[serde(skip_serializing_if = "Option::is_none")]
    #[serde(default)]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub other_keywords: Option<String>,

    /// The Course's categories.
    #[serde(skip_serializing_if = "Option::is_none")]
    #[serde(default)]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub categories: Option<Vec<CategoryId>>,

    /// The Course's units.
    #[serde(skip_serializing_if = "Option::is_none")]
    #[serde(default)]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub units: Option<Vec<CourseUnitId>>,
}

make_path_parts!(CoursePublishPath => "/v1/course/{}/draft/publish" => CourseId);

make_path_parts!(CourseBrowsePath => "/v1/course/browse");

/// Query for [`Browse`](crate::api::endpoints::course::Browse).
#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct CourseBrowseQuery {
    /// Optionally filter by `is_published`
    #[serde(default)]
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub is_published: Option<bool>,

    /// Optionally filter by author id.
    #[serde(default)]
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub author_id: Option<UserOrMe>,

    /// The page number of the Courses to get.
    #[serde(default)]
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub page: Option<u32>,

    /// Optionally browse by draft or live.
    #[serde(default)]
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub draft_or_live: Option<DraftOrLive>,

    /// Optionally filter Course by their privacy level
    #[serde(default)]
    #[serde(serialize_with = "super::privacy_levels_to_csv")]
    #[serde(deserialize_with = "super::from_csv")]
    #[serde(skip_serializing_if = "Vec::is_empty")]
    #[cfg_attr(feature = "ts", ts(type = "string"))]
    pub privacy_level: Vec<PrivacyLevel>,

    /// Optionally filter courses by blocked status
    #[serde(default)]
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub blocked: Option<bool>,

    /// The hits per page to be returned
    #[serde(default)]
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub page_limit: Option<u32>,

    /// Optionally filter by `additional resources`
    #[serde(default)]
    #[serde(serialize_with = "super::csv_encode_uuids")]
    #[serde(deserialize_with = "super::from_csv")]
    #[serde(skip_serializing_if = "Vec::is_empty")]
    #[cfg_attr(feature = "ts", ts(type = "string"))]
    pub resource_types: Vec<ResourceTypeId>,

    /// Order by sort
    #[serde(default)]
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub order_by: Option<OrderBy>,
}

/// Response for [`Browse`](crate::api::endpoints::course::Browse).
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct CourseBrowseResponse {
    /// the Courses returned.
    pub courses: Vec<CourseResponse>,

    /// The number of pages found.
    pub pages: u32,

    /// The total number of Courses found
    pub total_course_count: u64,
}

make_path_parts!(CourseSearchPath => "/v1/course");

/// Search for Courses via the given query string.
#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct CourseSearchQuery {
    /// The query string.
    #[serde(default)]
    #[serde(skip_serializing_if = "String::is_empty")]
    pub q: String,

    /// The page number of the Courses to get.
    #[serde(default)]
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub page: Option<u32>,

    /// Optionally filter by `language`
    #[serde(default)]
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub language: Option<String>,

    /// Optionally filter by `is_published`. This means that the Course's `publish_at < now()`.
    #[serde(default)]
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub is_published: Option<bool>,

    /// Optionally filter by author's id
    #[serde(default)]
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub author_id: Option<UserOrMe>,

    /// Optionally filter by the author's name
    #[serde(default)]
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub author_name: Option<String>,

    /// Optionally search for Courses using keywords
    #[serde(default)]
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub other_keywords: Option<String>,

    /// Optionally search for Courses using translated keyword
    #[serde(default)]
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub translated_keywords: Option<String>,

    /// Optionally search for Courses by privacy level
    #[serde(default)]
    #[serde(serialize_with = "super::privacy_levels_to_csv")]
    #[serde(deserialize_with = "super::from_csv")]
    #[serde(skip_serializing_if = "Vec::is_empty")]
    #[cfg_attr(feature = "ts", ts(type = "string"))]
    pub privacy_level: Vec<PrivacyLevel>,

    /// Optionally search for blocked or non-blocked courses
    #[serde(default)]
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub blocked: Option<bool>,

    /// The hits per page to be returned
    #[serde(default)]
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub page_limit: Option<u32>,

    /// Optionally filter by `additional resources`
    #[serde(default)]
    #[serde(serialize_with = "super::csv_encode_uuids")]
    #[serde(deserialize_with = "super::from_csv")]
    #[serde(skip_serializing_if = "Vec::is_empty")]
    #[cfg_attr(feature = "ts", ts(type = "string"))]
    pub resource_types: Vec<ResourceTypeId>,

    /// Optionally filter by `categories`
    #[serde(default)]
    #[serde(serialize_with = "super::csv_encode_uuids")]
    #[serde(deserialize_with = "super::from_csv")]
    #[serde(skip_serializing_if = "Vec::is_empty")]
    #[cfg_attr(feature = "ts", ts(type = "string"))]
    pub categories: Vec<CategoryId>,
}

/// Response for successful search.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct CourseSearchResponse {
    /// the Courses returned.
    pub courses: Vec<CourseResponse>,

    /// The number of pages found.
    pub pages: u32,

    /// The total number of Courses found
    pub total_course_count: u64,
}

make_path_parts!(CourseDeletePath => "/v1/course/{}" => CourseId);

make_path_parts!(CoursePlayPath => "/v1/course/{}/play" => CourseId);

/// Sort browse results
#[derive(Serialize, Deserialize, Copy, Clone, Eq, PartialEq, Debug, Display)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS), ts(rename = "CourseOrderBy"))]
#[cfg_attr(feature = "backend", derive(sqlx::Type))]
#[serde(rename_all = "camelCase")]
#[repr(i16)]
pub enum OrderBy {
    /// Order Course by play count
    #[strum(serialize = "PlayCount")]
    PlayCount = 0,
}

make_path_parts!(CourseAdminDataUpdatePath => "/v1/course/{}/admin" => CourseId);

/// These fields can be edited by admin and can be viewed by everyone
#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct CourseUpdateAdminDataRequest {
    /// Rating for jig, weighted for jig search
    #[serde(default, skip_serializing_if = "UpdateNullable::is_keep")]
    pub rating: UpdateNullable<CourseRating>,

    /// if true does not appear in search
    #[serde(default, skip_serializing_if = "UpdateNonNullable::is_keep")]
    pub blocked: UpdateNonNullable<bool>,

    /// Indicates jig has been curated by admin
    #[serde(default, skip_serializing_if = "UpdateNonNullable::is_keep")]
    pub curated: UpdateNonNullable<bool>,

    /// Indicates jig is premium content
    #[serde(default, skip_serializing_if = "UpdateNonNullable::is_keep")]
    pub premium: UpdateNonNullable<bool>,

    /// Whether playback requires a signed URL.
    #[serde(default, skip_serializing_if = "UpdateNonNullable::is_keep")]
    pub requires_signature: UpdateNonNullable<bool>,
}
