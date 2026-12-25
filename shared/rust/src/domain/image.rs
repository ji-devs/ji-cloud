//! Types for images.

pub mod ai_edit;
pub mod generate;
pub mod recent;
pub mod tag;
pub mod user;

use crate::api::endpoints::PathPart;

use super::{
    category::CategoryId,
    meta::{AffiliationId, AgeRangeId, ImageStyleId, ImageTagIndex},
    Publish,
};
use chrono::{DateTime, Utc};
use macros::make_path_parts;
use serde::{Deserialize, Serialize};
#[cfg(feature = "backend")]
use sqlx::{postgres::PgRow, types::Json};
use std::collections::HashMap;

make_path_parts!(ImageGetPath => "/v1/image/{}" => ImageId);

/// Represents different sizes of images
#[derive(Serialize, Deserialize, Copy, Clone, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[cfg_attr(feature = "backend", derive(sqlx::Type))]
#[repr(i16)]
pub enum ImageSize {
    /// The image is a canvas (background) image
    Canvas = 0,
    /// The image is a sticker.
    Sticker = 1,
    /// The image is a user profile picture
    // TODO: Rename since it's also used for circles and schools
    UserProfile = 2,
}

impl ImageSize {
    /// The size of a thumbnail (Width x Height pixels).
    pub const THUMBNAIL_SIZE: (u32, u32) = (256, 144);

    /// Gets the proper size of the image once resized.
    #[must_use]
    pub const fn size(self) -> (u32, u32) {
        match self {
            Self::Canvas => (1920, 1080),
            Self::Sticker => (1440, 810),
            Self::UserProfile => (256, 256),
        }
    }

    /// Returns self represented by a string
    #[must_use]
    pub const fn to_str(self) -> &'static str {
        match self {
            Self::Canvas => "Canvas",
            Self::Sticker => "Sticker",
            Self::UserProfile => "UserProfile",
        }
    }
}

/// Stored file kind for module images.
#[derive(Serialize, Deserialize, Copy, Clone, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[cfg_attr(feature = "backend", derive(sqlx::Type))]
#[serde(rename_all = "camelCase")]
#[repr(i16)]
pub enum ImageFileKind {
    /// PNG image variants.
    Png = 0,
    /// Animated GIF file.
    Gif = 1,
}

impl Default for ImageFileKind {
    fn default() -> Self {
        Self::Png
    }
}

impl ImageFileKind {
    /// Returns the string used by frontend element properties.
    #[must_use]
    pub const fn to_str(self) -> &'static str {
        match self {
            Self::Png => "png",
            Self::Gif => "gif",
        }
    }
}

wrap_uuid! {
    /// Wrapper type around [`Uuid`], represents the ID of a image.
    ///
    /// [`Uuid`]: ../../uuid/struct.Uuid.html
    pub struct ImageId
}

make_path_parts!(ImageCreatePath => "/v1/image");

// todo: # errors doc section
/// Request to create a new image.
#[derive(Serialize, Deserialize, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct ImageCreateRequest {
    /// The name of the image.
    pub name: String,

    /// The description of the image.
    pub description: String,

    /// Is the image premium?
    pub is_premium: bool,

    /// When to publish the image.
    ///
    /// If [`Some`] publish the image according to the `Publish`. Otherwise, don't publish it.
    pub publish_at: Option<Publish>,

    /// The image's styles.
    pub styles: Vec<ImageStyleId>,

    /// The image's age ranges.
    pub age_ranges: Vec<AgeRangeId>,

    /// The image's affiliations.
    pub affiliations: Vec<AffiliationId>,

    /// The image's tags.
    pub tags: Vec<ImageTagIndex>,

    /// The image's categories.
    pub categories: Vec<CategoryId>,

    /// What kind of image this is.
    pub size: ImageSize,
}

make_path_parts!(ImageUpdatePath => "/v1/image/{}" => ImageId);

// todo: # errors doc section.
#[derive(Serialize, Deserialize, Debug, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
/// Request to update an image.
///
/// All fields are optional, any field that is [`None`] will not be updated.
pub struct ImageUpdateRequest {
    /// If `Some` change the image's name to this name.
    #[serde(default)]
    pub name: Option<String>,

    /// If `Some` change the image's description to this description.
    #[serde(default)]
    pub description: Option<String>,

    /// If `Some` mark the image as premium or not.
    #[serde(default)]
    pub is_premium: Option<bool>,

    /// If `Some`, change the `publish_at` to the given `Option<Publish>`.
    ///
    /// Specifically, if `None`, don't update.
    /// If `Some(None)`, set the `publish_at` to `None`, unpublishing it if previously published.
    /// Otherwise set it to the given [`Publish`].
    ///
    /// [`Publish`]: struct.Publish.html
    #[serde(deserialize_with = "super::deserialize_optional_field")]
    #[serde(skip_serializing_if = "Option::is_none")]
    #[serde(default)]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub publish_at: Option<Option<Publish>>,

    /// If `Some` replace the image's styles with these.
    #[serde(default)]
    pub styles: Option<Vec<ImageStyleId>>,

    /// If `Some` replace the image's age ranges with these.
    #[serde(default)]
    pub age_ranges: Option<Vec<AgeRangeId>>,

    /// If `Some` replace the image's affiliations with these.
    #[serde(default)]
    pub affiliations: Option<Vec<AffiliationId>>,

    /// If `Some` replace the image's categories with these.
    #[serde(default)]
    pub categories: Option<Vec<CategoryId>>,

    /// If `Some` replace the image's tags with these.
    #[serde(default)]
    pub tags: Option<Vec<ImageTagIndex>>,
}

make_path_parts!(ImageSearchPath => "/v1/image");

/// Search for images via the given query string.
///
/// * `kind` field must match the case as represented in the returned json body (`PascalCase`?).
/// * Vector fields, such as `age_ranges` should be given as a comma separated vector (CSV).
#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct ImageSearchQuery {
    /// The query string.
    #[serde(default)]
    pub q: String,

    /// Optionally filter by `kind`
    #[serde(default)]
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub size: Option<ImageSize>,

    /// The page number of the images to get.
    #[serde(default)]
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub page: Option<u32>,

    /// Optionally filter by `image_styles`
    #[serde(default)]
    #[serde(serialize_with = "super::csv_encode_uuids")]
    #[serde(deserialize_with = "super::from_csv")]
    #[serde(skip_serializing_if = "Vec::is_empty")]
    #[cfg_attr(feature = "ts", ts(type = "string"))]
    pub styles: Vec<ImageStyleId>,

    /// Optionally filter by `age_ranges`
    #[serde(default)]
    #[serde(serialize_with = "super::csv_encode_uuids")]
    #[serde(deserialize_with = "super::from_csv")]
    #[serde(skip_serializing_if = "Vec::is_empty")]
    #[cfg_attr(feature = "ts", ts(type = "string"))]
    pub age_ranges: Vec<AgeRangeId>,

    /// Optionally filter by `affiliations`
    #[serde(default)]
    #[serde(serialize_with = "super::csv_encode_uuids")]
    #[serde(deserialize_with = "super::from_csv")]
    #[serde(skip_serializing_if = "Vec::is_empty")]
    #[cfg_attr(feature = "ts", ts(type = "string"))]
    pub affiliations: Vec<AffiliationId>,

    /// Optionally filter by `categories`
    #[serde(default)]
    #[serde(serialize_with = "super::csv_encode_uuids")]
    #[serde(deserialize_with = "super::from_csv")]
    #[serde(skip_serializing_if = "Vec::is_empty")]
    #[cfg_attr(feature = "ts", ts(type = "string"))]
    pub categories: Vec<CategoryId>,

    /// Optionally filter by `tags`
    #[serde(default)]
    #[serde(serialize_with = "super::csv_encode_i16_indices")]
    #[serde(deserialize_with = "super::from_csv")]
    #[serde(skip_serializing_if = "Vec::is_empty")]
    #[cfg_attr(feature = "ts", ts(type = "string"))]
    pub tags: Vec<ImageTagIndex>,

    /// Optionally order by `tags`, given in decreasing priority.
    ///
    /// # Notes on priority
    /// Consider a request with 4 tags, `[clothing, food, red, sports]`.
    ///
    /// "Priority ordering" means that all items tagged as `clothing` will appear before those
    /// without it, and that `[clothing, food]` will appear before `[clothing]` or `[clothing, red]`.
    ///
    /// ## Assigning scores
    /// The priority is achieved by using Algolia's [filter scoring](https://www.algolia.com/doc/guides/managing-results/refine-results/filtering/in-depth/filter-scoring/) feature with `"sumOrFiltersScore": true`.
    ///
    /// Scores are weighted exponentially by a factor of 2. The lowest priority tag is given a score of 1,
    /// and the `i`th highest priority tag is given a score of `2.pow(i)`. This assignment is *provably*
    /// correct that we get the desired ranking. This can also be interpreted as bit vector with comparison.
    ///
    /// *NOTE*: this means that with `i64` range supported by Algolia, we can only assign priority for
    /// the first 62 tags. The remaining are all given a score of 1.
    ///
    /// ## Example
    /// For an example request `[clothing, food, red, sports]`, we assign the scores:
    ///
    /// | tag name  | score | (truncated) bit vector score  |
    /// |-----------|-------|-------------------------------|
    /// | clothing  | 8     | `0b_1000`                     |
    /// | food      | 4     | `0b_0100`                     |
    /// | red       | 2     | `0b_0010`                     |
    /// | sports    | 1     | `0b_0001`                     |
    ///
    /// This means that the entries will be returned in the following order, based on their tags:
    ///
    /// | position  | entry name | tag names    | score | (truncated) bit vector score  |
    /// |-----------|------------|--------------|-------|-------------------------------|
    /// | 0         | hat        | clothing     | 8     | `0b_1000`                     |
    /// | 1         | cherry     | red, food    | 6     | `0b_0110`                     |
    /// | 2         | cucumber   | green, food  | 4     | `0b_0100`                     |
    /// | 3         | stop sign  | red          | 2     | `0b_0010`                     |
    /// | 4         | basketball | sports       | 1     | `0b_0001`                     |
    /// | 5         | wallet     | [no tags]    | 0     | `0b_0000`                     |
    #[serde(default)]
    #[serde(serialize_with = "super::csv_encode_i16_indices")]
    #[serde(deserialize_with = "super::from_csv")]
    #[serde(skip_serializing_if = "Vec::is_empty")]
    #[cfg_attr(feature = "ts", ts(type = "string"))]
    pub tags_priority: Vec<ImageTagIndex>,

    /// Optionally filter by `is_premium`
    #[serde(default)]
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub is_premium: Option<bool>,

    /// Optionally filter by `is_published`
    #[serde(default)]
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub is_published: Option<bool>,

    /// The limit of results per page.
    #[serde(default)]
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub page_limit: Option<u32>,
}

/// Response for successful search.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct ImageSearchResponse {
    /// the images returned.
    pub images: Vec<ImageResponse>,

    /// The number of pages found.
    pub pages: u32,

    /// The total number of images found
    pub total_image_count: u64,
}

make_path_parts!(ImageBrowsePath => "/v1/image/browse");

/// Query for [`Browse`](crate::api::endpoints::image::Browse).
#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct ImageBrowseQuery {
    /// Optionally filter by `is_published`
    #[serde(default)]
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub is_published: Option<bool>,

    /// Optionally filter by `size`
    #[serde(default)]
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub size: Option<ImageSize>,

    /// The page number of the images to get.
    #[serde(default)]
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub page: Option<u32>,

    /// The limit of results per page.
    #[serde(default)]
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub page_limit: Option<u32>,
}

/// Response for [`Browse`](crate::api::endpoints::image::Browse).
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct ImageBrowseResponse {
    /// the images returned.
    pub images: Vec<ImageResponse>,

    /// The number of pages found.
    pub pages: u32,

    /// The total number of images found
    pub total_image_count: u64,
}

/// Response for getting a single image.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct ImageResponse {
    /// The image metadata.
    pub metadata: ImageMetadata,
}

make_path_parts!(ImageUploadPath => "/v1/image/{}/raw" => ImageId);

/// Over the wire representation of an image's metadata.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct ImageMetadata {
    /// The image's ID.
    pub id: ImageId,

    /// The name of the image.
    pub name: String,

    /// A string describing the image.
    pub description: String,

    /// A translated descriptions of the image.
    pub translated_description: HashMap<String, String>,

    /// Whether or not the image is premium.
    pub is_premium: bool,

    /// What size of image this is.
    pub size: ImageSize,

    /// The stored file kind.
    pub kind: ImageFileKind,

    /// When the image should be considered published (if at all).
    pub publish_at: Option<DateTime<Utc>>,

    /// The styles associated with the image.
    pub styles: Vec<ImageStyleId>,

    /// The tags associated with the image.
    pub tags: Vec<ImageTagIndex>,

    /// The age ranges associated with the image.
    pub age_ranges: Vec<AgeRangeId>,

    /// The affiliations associated with the image.
    pub affiliations: Vec<AffiliationId>,

    /// The categories associated with the image.
    pub categories: Vec<CategoryId>,

    /// When the image was originally created.
    pub created_at: DateTime<Utc>,

    /// When the image was last updated.
    pub updated_at: Option<DateTime<Utc>>,
}

/// Response for successfully creating a Image.
pub type CreateResponse = super::CreateResponse<ImageId>;

// HACK: we can't get `Vec<_>` directly from the DB, so we have to work around it for now.
// see: https://github.com/launch/sqlx/issues/298
#[cfg(feature = "backend")]
impl<'r> sqlx::FromRow<'r, PgRow> for ImageMetadata {
    fn from_row(row: &'r PgRow) -> Result<Self, sqlx::Error> {
        let DbImage {
            id,
            size,
            kind,
            name,
            description,
            translated_description,
            is_premium,
            publish_at,
            styles,
            age_ranges,
            affiliations,
            categories,
            tags,
            created_at,
            updated_at,
        } = DbImage::from_row(row)?;

        Ok(Self {
            id,
            size,
            kind,
            name,
            description,
            translated_description: translated_description.0,
            is_premium,
            publish_at,
            styles: styles.into_iter().map(|(it,)| it).collect(),
            age_ranges: age_ranges.into_iter().map(|(it,)| it).collect(),
            affiliations: affiliations.into_iter().map(|(it,)| it).collect(),
            categories: categories.into_iter().map(|(it,)| it).collect(),
            tags: tags.into_iter().map(|(it,)| it).collect(),
            created_at,
            updated_at,
        })
    }
}

#[cfg_attr(feature = "backend", derive(sqlx::FromRow))]
#[cfg(feature = "backend")]
struct DbImage {
    pub id: ImageId,
    pub size: ImageSize,
    pub kind: ImageFileKind,
    pub name: String,
    pub description: String,
    pub translated_description: Json<HashMap<String, String>>,
    pub is_premium: bool,
    pub publish_at: Option<DateTime<Utc>>,
    pub styles: Vec<(ImageStyleId,)>,
    pub age_ranges: Vec<(AgeRangeId,)>,
    pub affiliations: Vec<(AffiliationId,)>,
    pub categories: Vec<(CategoryId,)>,
    pub tags: Vec<(ImageTagIndex,)>,
    pub created_at: DateTime<Utc>,
    pub updated_at: Option<DateTime<Utc>>,
}

make_path_parts!(ImageDeletePath => "/v1/image/{}" => ImageId);

make_path_parts!(ImagePutPath => "/v1/image/{}/use" => ImageId);
