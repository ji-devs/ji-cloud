use algolia::{
    filter::{AndFilter, AndFilterable, CommonFilter, FacetFilter, ScoredFacetFilter, TagFilter},
    request::{BatchWriteRequests, SearchQuery, VirtualKeyRestrictions},
    response::SearchResponse,
    ApiKey, AppId, Client as Inner,
};
use anyhow::Context;
use chrono::{DateTime, Utc};
use futures::TryStreamExt;
use ji_core::settings::AlgoliaSettings;
use serde::Serialize;
use std::collections::HashMap;
use tracing::{instrument, Instrument};

use shared::{
    domain::{
        asset::PrivacyLevel,
        category::CategoryId,
        circle::CircleId,
        course::CourseId,
        image::{ImageId, ImageSize},
        jig::{JigId, JigMatchedActivity, JigResponse},
        meta::{AffiliationId, AgeRangeId, ImageStyleId, ImageTagIndex, ResourceTypeId},
        playlist::PlaylistId,
        resource::ResourceId,
        search::hebrew::strip_niqqud,
        user::UserId,
    },
    media::MediaGroupKind,
};
use sqlx::{types::Json, PgPool};
use std::convert::TryInto;
use uuid::Uuid;

use crate::db::user::get_location;

pub(crate) mod content;
mod ext;
#[cfg(test)]
mod live_test;
mod migration;

const PREMIUM_TAG: &'static str = "premium";
const PUBLISHED_TAG: &'static str = "published"; // not currently used
const HAS_AUTHOR_TAG: &'static str = "hasAuthor";
const HAS_RATING_TAG: &'static str = "isRated";
const HAS_NO_RATING_TAG: &'static str = "isNotRated";

#[derive(Serialize)]
struct BatchJig<'a> {
    name: &'a str,
    language: &'a str,
    description: &'a str,
    age_ranges: &'a [Uuid],
    age_range_names: &'a [String],
    affiliations: &'a [Uuid],
    affiliation_names: &'a [String],
    resource_types: &'a [Uuid],
    resource_type_names: &'a [String],
    categories: &'a [Uuid],
    category_names: &'a [String],
    author_id: Option<Uuid>,
    author_name: Option<String>,
    #[serde(rename = "_tags")]
    tags: Vec<&'static str>,
    locked: &'a bool,
    other_keywords: &'a str,
    translated_keywords: &'a str,
    rating: Option<i16>,
    likes: &'a i64,
    plays: &'a i64,
    published_at: Option<DateTime<Utc>>,
    translated_name: &'a Vec<String>,
    translated_english: Vec<&'a str>,
    translated_description: &'a Vec<String>,
    blocked: &'a bool,
}

#[derive(Serialize)]
struct BatchResource<'a> {
    name: &'a str,
    language: &'a str,
    description: &'a str,
    age_ranges: &'a [Uuid],
    age_range_names: &'a [String],
    affiliations: &'a [Uuid],
    affiliation_names: &'a [String],
    resource_types: &'a [Uuid],
    resource_type_names: &'a [String],
    categories: &'a [Uuid],
    category_names: &'a [String],
    author_id: Option<Uuid>,
    author_name: Option<String>,
    #[serde(rename = "_tags")]
    tags: Vec<&'static str>,
    locked: &'a bool,
    other_keywords: &'a str,
    translated_keywords: &'a str,
    rating: Option<i16>,
    likes: &'a i64,
    views: &'a i64,
    published_at: Option<DateTime<Utc>>,
    translated_name: &'a Vec<String>,
    translated_description: &'a Vec<String>,
    blocked: &'a bool,
}

#[derive(Serialize)]
struct BatchImage<'a> {
    name: &'a str,
    description: &'a str,
    styles: &'a [Uuid],
    style_names: &'a [String],
    age_ranges: &'a [Uuid],
    age_range_names: &'a [String],
    affiliations: &'a [Uuid],
    affiliation_names: &'a [String],
    categories: &'a [Uuid],
    category_names: &'a [String],
    image_tags: &'a [i16],
    image_tag_names: &'a [String],
    media_subkind: &'a str,
    #[serde(rename = "_tags")]
    tags: Vec<&'static str>,
    translated_name: &'a Vec<String>,
    translated_english: Vec<&'a str>,
    translated_description: &'a Vec<String>,
    usage: &'a i64,
}
#[derive(Serialize)]
struct BatchPlaylist<'a> {
    name: &'a str,
    language: &'a str,
    description: &'a str,
    age_ranges: &'a [Uuid],
    age_range_names: &'a [String],
    affiliations: &'a [Uuid],
    affiliation_names: &'a [String],
    resource_types: &'a [Uuid],
    resource_type_names: &'a [String],
    categories: &'a [Uuid],
    category_names: &'a [String],
    items: &'a [Uuid],
    author_id: Option<Uuid>,
    author_name: Option<String>,
    #[serde(rename = "_tags")]
    tags: Vec<&'static str>,
    other_keywords: &'a str,
    translated_keywords: &'a str,
    rating: Option<i16>,
    likes: &'a i64,
    plays: &'a i64,
    published_at: Option<DateTime<Utc>>,
    translated_name: &'a Vec<String>,
    translated_description: &'a Vec<String>,
}

#[derive(Serialize)]
struct BatchCourse<'a> {
    name: &'a str,
    language: &'a str,
    description: &'a str,
    resource_types: &'a [Uuid],
    resource_type_names: &'a [String],
    categories: &'a [Uuid],
    category_names: &'a [String],
    units: &'a [Uuid],
    author_id: Option<Uuid>,
    author_name: Option<String>,
    #[serde(rename = "_tags")]
    tags: Vec<&'static str>,
    other_keywords: &'a str,
    translated_keywords: &'a str,
    likes: &'a i64,
    plays: &'a i64,
    published_at: Option<DateTime<Utc>>,
    translated_name: &'a Vec<String>,
    translated_description: &'a Vec<String>,
}

#[derive(Serialize)]
struct BatchCircle<'a> {
    name: &'a str,
    description: &'a str,
    creator_id: &'a Uuid,
    creator_name: &'a str,
    image: &'a Uuid,
    member_count: &'a i64,
}

#[derive(Serialize)]
struct BatchPublicUser<'a> {
    username: &'a str,
    name: &'a str,
    bio: Option<String>,
    languages_spoken: &'a Option<Vec<String>>,
    organization: Option<String>,
    location: Option<String>,
    persona: &'a Option<Vec<String>>,
    circles: &'a [Uuid],
    blocked: bool,
}

#[derive(Serialize)]
struct BatchUser<'a> {
    username: &'a str,
    given_name: &'a str,
    family_name: &'a str,
    email: &'a str,
    country: Option<String>,
    state: Option<String>,
    city: Option<String>,
    language_emails: &'a str,
    created_at: DateTime<Utc>,
    organization: Option<String>,
    blocked: bool,
    flagged: bool,
}

#[derive(Serialize)]
#[serde(tag = "media_kind")]
#[serde(rename_all = "camelCase")]
enum BatchMedia<'a> {
    Image(BatchImage<'a>),
}

enum AlgoliaIndices {
    MediaIndex,
    JigIndex,
    PlaylistIndex,
    CircleIndex,
    PublicUserIndex,
    UserIndex,
    ResourceIndex,
    CourseIndex,
}

impl AlgoliaIndices {
    pub fn as_str(&self) -> &'static str {
        match self {
            Self::MediaIndex => migration::MEDIA_INDEX,
            Self::JigIndex => migration::JIG_INDEX,
            Self::PlaylistIndex => migration::PLAYLIST_INDEX,
            Self::CircleIndex => migration::CIRCLE_INDEX,
            Self::PublicUserIndex => migration::PUBLIC_USER_INDEX,
            Self::ResourceIndex => migration::RESOURCE_INDEX,
            Self::CourseIndex => migration::COURSE_INDEX,
            Self::UserIndex => migration::USER_INDEX,
        }
    }
}

/// Manager for background task that reads updated jigs, media, playlists, circles, public_user from the database, then
/// performs batch updates to the indices.
#[derive(Clone)]
pub struct Manager {
    pub db: PgPool,
    pub inner: Inner,
    ext: ext::ExtClient,
    pub media_index: String,
    pub jig_index: String,
    pub resource_index: String,
    pub playlist_index: String,
    pub circle_index: String,
    pub public_user_index: String,
    pub user_index: String,
    pub course_index: String,
}

impl Manager {
    pub fn new(settings: Option<AlgoliaSettings>, db: PgPool) -> anyhow::Result<Option<Self>> {
        let (
            app_id,
            key,
            media_index,
            jig_index,
            resource_index,
            playlist_index,
            circle_index,
            public_user_index,
            course_index,
            user_index,
        ) = match settings {
            Some(settings) => match (
                settings.management_key,
                settings.media_index,
                settings.jig_index,
                settings.resource_index,
                settings.playlist_index,
                settings.circle_index,
                settings.public_user_index,
                settings.course_index,
                settings.user_index,
            ) {
                (
                    Some(key),
                    Some(media_index),
                    Some(jig_index),
                    Some(resource_index),
                    Some(playlist_index),
                    Some(circle_index),
                    Some(public_user_index),
                    Some(user_index),
                    Some(course_index),
                ) => (
                    settings.application_id,
                    key,
                    media_index,
                    jig_index,
                    resource_index,
                    playlist_index,
                    circle_index,
                    public_user_index,
                    user_index,
                    course_index,
                ),
                _ => return Ok(None),
            },
            None => return Ok(None),
        };

        Ok(Some(Self {
            ext: ext::ExtClient::new(&app_id, &key)?,
            inner: Inner::new(AppId::new(app_id), ApiKey(key))?,
            media_index,
            jig_index,
            resource_index,
            playlist_index,
            circle_index,
            public_user_index,
            user_index,
            course_index,
            db,
        }))
    }

    pub async fn spawn_cron_jobs(&self) -> anyhow::Result<()> {
        log::info!("reached updates for spawning jobs");

        for count in 0..8 {
            let res = match count {
                0 => self
                    .update_images()
                    .await
                    .context("update images task errored"),
                1 => self.update_jigs().await.context("update jigs task errored"),
                2 => self
                    .update_resources()
                    .await
                    .context("update resources task errored"),
                3 => self
                    .update_playlists()
                    .await
                    .context("update playlists task errored"),
                4 => self
                    .update_circles()
                    .await
                    .context("update circles task errored"),
                5 => self
                    .update_public_users()
                    .await
                    .context("update public users task errored"),
                6 => self
                    .update_users()
                    .await
                    .context("update users task errored"),
                7 => self
                    .update_courses()
                    .await
                    .context("update courses task errored"),
                _ => continue,
            };

            match res {
                Ok(true) => {}
                Ok(false) => {
                    log::info!("exiting algolia indexing task (out of date)");
                }
                Err(e) => {
                    log::error!("{:?}", e);
                }
            }
        }

        Ok(())
    }

    pub async fn migrate(&self) -> anyhow::Result<()> {
        let mut txn = self.db.begin().await?;

        let index = sqlx::query!(
            r#"
            select index_name as "name: String"
            from algolia_index_settings
            where (index_name = $1 and index_hash <> $2)
            or (index_name = $3 and index_hash <> $4)
            or (index_name = $5 and index_hash <> $6)
            or (index_name = $7 and index_hash <> $8)
            or (index_name = $9 and index_hash <> $10)
            or (index_name = $11 and index_hash <> $12)
            or (index_name = $13 and index_hash <> $14)
            or (index_name = $15 and index_hash <> $16)
            "#,
            AlgoliaIndices::MediaIndex.as_str(),
            migration::MEDIA_HASH.to_owned(),
            AlgoliaIndices::JigIndex.as_str(),
            migration::JIG_HASH.to_owned(),
            AlgoliaIndices::PlaylistIndex.as_str(),
            migration::PLAYLIST_HASH.to_owned(),
            AlgoliaIndices::CircleIndex.as_str(),
            migration::CIRCLE_HASH.to_owned(),
            AlgoliaIndices::PublicUserIndex.as_str(),
            migration::PUBLIC_USER_HASH.to_owned(),
            AlgoliaIndices::ResourceIndex.as_str(),
            migration::RESOURCE_HASH.to_owned(),
            AlgoliaIndices::CourseIndex.as_str(),
            migration::COURSE_HASH.to_owned(),
            AlgoliaIndices::UserIndex.as_str(),
            migration::USER_HASH.to_owned(),
        )
        .fetch_all(&mut *txn)
        .await?
        .into_iter()
        .map(|x| x.name)
        .collect::<Vec<String>>();

        for i in index {
            match i.as_str() {
                migration::MEDIA_INDEX => {
                    migration::media_index(&mut txn, &self.inner, &self.media_index).await?
                }
                migration::JIG_INDEX => {
                    migration::jig_index(&mut txn, &self.inner, &self.ext, &self.jig_index).await?
                }
                migration::RESOURCE_INDEX => {
                    migration::resource_index(&mut txn, &self.inner, &self.resource_index).await?
                }
                migration::PLAYLIST_INDEX => {
                    migration::playlist_index(&mut txn, &self.inner, &self.playlist_index).await?
                }
                migration::CIRCLE_INDEX => {
                    migration::circle_index(&mut txn, &self.inner, &self.circle_index).await?
                }
                migration::USER_INDEX => {
                    migration::user_index(&mut txn, &self.inner, &self.user_index).await?
                }
                migration::PUBLIC_USER_INDEX => {
                    migration::public_user_index(&mut txn, &self.inner, &self.public_user_index)
                        .await?
                }
                migration::COURSE_INDEX => {
                    migration::course_index(&mut txn, &self.inner, &self.course_index).await?
                }
                _ => {
                    println!("index name: {}", i);
                    return Err(anyhow::anyhow!("Index has not been added"));
                }
            }
        }

        txn.commit().await?;

        Ok(())
    }

    async fn batch_media(&self, batch: BatchWriteRequests) -> anyhow::Result<Vec<Uuid>> {
        let resp = self.inner.batch(&self.media_index, &batch).await?;

        let ids: Result<Vec<_>, _> = resp
            .object_ids
            .into_iter()
            .map(|id| Uuid::parse_str(&id))
            .collect();

        Ok(ids?)
    }

    async fn batch_jigs(&self, batch: BatchWriteRequests) -> anyhow::Result<Vec<Uuid>> {
        let resp = self.inner.batch(&self.jig_index, &batch).await?;

        let ids: Result<Vec<_>, _> = resp
            .object_ids
            .into_iter()
            .map(|id| Uuid::parse_str(&id))
            .collect();

        Ok(ids?)
    }

    async fn batch_resources(&self, batch: BatchWriteRequests) -> anyhow::Result<Vec<Uuid>> {
        let resp = self.inner.batch(&self.resource_index, &batch).await?;

        let ids: Result<Vec<_>, _> = resp
            .object_ids
            .into_iter()
            .map(|id| Uuid::parse_str(&id))
            .collect();

        Ok(ids?)
    }

    async fn batch_playlists(&self, batch: BatchWriteRequests) -> anyhow::Result<Vec<Uuid>> {
        let resp = self.inner.batch(&self.playlist_index, &batch).await?;

        let ids: Result<Vec<_>, _> = resp
            .object_ids
            .into_iter()
            .map(|id| Uuid::parse_str(&id))
            .collect();

        Ok(ids?)
    }

    async fn batch_circles(&self, batch: BatchWriteRequests) -> anyhow::Result<Vec<Uuid>> {
        let resp = self.inner.batch(&self.circle_index, &batch).await?;

        let ids: Result<Vec<_>, _> = resp
            .object_ids
            .into_iter()
            .map(|id| Uuid::parse_str(&id))
            .collect();

        Ok(ids?)
    }

    async fn batch_public_users(&self, batch: BatchWriteRequests) -> anyhow::Result<Vec<Uuid>> {
        let resp = self.inner.batch(&self.public_user_index, &batch).await?;

        let ids: Result<Vec<_>, _> = resp
            .object_ids
            .into_iter()
            .map(|id| Uuid::parse_str(&id))
            .collect();

        Ok(ids?)
    }

    async fn batch_users(&self, batch: BatchWriteRequests) -> anyhow::Result<Vec<Uuid>> {
        let resp = self.inner.batch(&self.user_index, &batch).await?;

        let ids: Result<Vec<_>, _> = resp
            .object_ids
            .into_iter()
            .map(|id| Uuid::parse_str(&id))
            .collect();

        Ok(ids?)
    }

    async fn batch_courses(&self, batch: BatchWriteRequests) -> anyhow::Result<Vec<Uuid>> {
        let resp = self.inner.batch(&self.course_index, &batch).await?;

        let ids: Result<Vec<_>, _> = resp
            .object_ids
            .into_iter()
            .map(|id| Uuid::parse_str(&id))
            .collect();

        Ok(ids?)
    }

    async fn update_jigs(&self) -> anyhow::Result<bool> {
        log::info!("reached update jigs");
        let mut txn = self.db.begin().await?;

        // todo: allow for some way to do a partial update (for example, by having a channel for queueing partial updates)
        let rows = sqlx::query!(
            //language=SQL
            r#"
with recursive categories_cte(id, name, parent_id, depth, full_name) as (
    select
        c.id, c.name, c.parent_id, 1::int as depth, c.name::text as full_name
    from category as c
    where c.parent_id is null
    union all
    select
        c.id, c.name, c.parent_id, cte.depth + 1 as depth,
        (cte.full_name || '/' || c.name)
    from categories_cte as cte, category as c
    where c.parent_id = cte.id
)
select jig.id,
       jig_data.id                                                                                                  as "jig_data_id",
       display_name                                                                                                 as "name",
       language                                                                                                     as "language!",
       description                                                                                                  as "description!",
       translated_description                                                                                       as "translated_description!: Json<HashMap<String, String>>",
       translated_name                                                                                              as "translated_name!: Json<HashMap<String, String>>",
       array((select affiliation_id
              from jig_data_affiliation
              where jig_data_id = jig_data.id))                                                                     as "affiliations!",
       array((select affiliation.display_name
              from affiliation
                       inner join jig_data_affiliation on affiliation.id = jig_data_affiliation.affiliation_id
              where jig_data_affiliation.jig_data_id = jig_data.id))                                                as "affiliation_names!",
        array((select resource_type_id
                from jig_data_additional_resource
                where jig_data_id = jig_data.id))                                                                     as "resource_types!",
        array((select resource_type.display_name
              from resource_type
                        inner join jig_data_additional_resource on resource_type.id = jig_data_additional_resource.resource_type_id
             where jig_data_additional_resource.jig_data_id = jig_data.id))                                         as "resource_type_names!",
       -- without ages it is shown as "All Ages", so it is found with every age
       array((select age_range.id
              from age_range
              where age_range.id in (select age_range_id from jig_data_age_range where jig_data_id = jig_data.id)
                 or not exists (select 1 from jig_data_age_range where jig_data_id = jig_data.id)))              as "age_ranges!",
       array((select age_range.display_name
              from age_range
                       inner join jig_data_age_range on age_range.id = jig_data_age_range.age_range_id
              where jig_data_age_range.jig_data_id = jig_data.id))                                                  as "age_range_names!",
       array((select category_id
              from jig_data_category
              where jig_data_id = jig_data.id))                                                                     as "categories!",
       array((select full_name
              from categories_cte
              join jig_data_category on categories_cte.id = jig_data_category.category_id
              where jig_data_category.jig_data_id = jig_data.id))                                                   as "category_names!",
       privacy_level                                                                                                as "privacy_level!: PrivacyLevel",
       author_id                                                                                                    as "author_id",
       locked                                                                                                       as "locked!",
       other_keywords                                                                                               as "other_keywords!",
       translated_keywords                                                                                          as "translated_keywords!",
       (select given_name || ' '::text || family_name
        from user_profile
        where user_profile.user_id = jig.author_id)                                                                 as "author_name",
        rating                                                                                                      as "rating",
        liked_count                                                                                                 as "likes!",
        (
            select play_count
            from jig_play_count "jpc"
            where jpc.jig_id = jig.id
        )                                                                                                           as "plays!",
        published_at                                                                                                as "published_at",
        blocked                                                                                                     as "blocked!"
from jig
         inner join jig_data on live_id = jig_data.id
         inner join jig_admin_data "jad" on jad.jig_id = jig.id
where ((last_synced_at is null and published_at is not null)
   or (updated_at is not null and last_synced_at < updated_at)
    or (published_at < now() is true and last_synced_at < published_at)
    -- search inside JIGs: published JIGs whose activity text hasn't been extracted yet (the backfill)
    or (published_at is not null and not exists (select 1 from jig_data_content_text "ct" where ct.jig_data_id = jig_data.id))
    -- those that only lack their English texts in the index
    or (last_synced_at is not null and not has_english_index)
    -- and JIGs whose activity-text translations changed since they were last indexed
    or exists (select 1 from jig_data_content_text "ct" where ct.jig_data_id = jig_data.id and ct.updated_at > jig_data.last_synced_at))
-- regular syncs first, so the backfill can't delay newly published JIGs (they stay out of browse until synced);
-- `case` because the condition can be null
order by case
    when ((last_synced_at is null and published_at is not null)
        or (updated_at is not null and last_synced_at < updated_at)
        or (published_at < now() is true and last_synced_at < published_at)
        or exists (select 1 from jig_data_content_text "ct" where ct.jig_data_id = jig_data.id and ct.updated_at > jig_data.last_synced_at))
    then 0
    else 1
end,
-- and those that a migration marked with this date to be indexed again come last
coalesce(last_synced_at = '1970-01-01', false)
limit 100 for no key update skip locked;
     "#
        )
        .fetch_all(&mut *txn)
        .await?;

        let jig_data_ids: Vec<Uuid> = rows.iter().map(|row| row.jig_data_id).collect();
        let mut contents = content::ensure_content_rows(&mut txn, &jig_data_ids).await?;

        let mut stats = content::BatchStats::default();

        let requests: Vec<_> = rows
            .into_iter()
            .map(|row| {
                let mut tags = Vec::new();

                tags.push(row.privacy_level.as_str());

                if row.author_id.is_some() {
                    tags.push(HAS_AUTHOR_TAG);
                }

                if row.rating.is_some() {
                    tags.push(HAS_RATING_TAG);
                } else {
                    tags.push(HAS_NO_RATING_TAG);
                }

                let mut translation_description: Vec<String> = Vec::new();

                for value in row.translated_description.0.values() {
                    translation_description.push(value.to_string());
                }

                let mut translation_name: Vec<String> = Vec::new();

                for value in row.translated_name.0.values() {
                    translation_name.push(value.to_string());
                }

                let base = match serde_json::to_value(&BatchJig {
                    name: &row.name,
                    language: &row.language,
                    description: &row.description,
                    age_ranges: &row.age_ranges,
                    age_range_names: &row.age_range_names,
                    affiliations: &row.affiliations,
                    affiliation_names: &row.affiliation_names,
                    resource_types: &row.resource_types,
                    resource_type_names: &row.resource_type_names,
                    categories: &row.categories,
                    category_names: &row.category_names,
                    author_id: row.author_id,
                    author_name: row.author_name,
                    tags,
                    locked: &row.locked,
                    other_keywords: &row.other_keywords,
                    translated_keywords: &row.translated_keywords,
                    rating: row.rating,
                    likes: &row.likes,
                    plays: &row.plays,
                    published_at: row.published_at,
                    translated_name: &translation_name,
                    translated_english: english_texts(
                        &row.translated_name.0,
                        &row.translated_description.0,
                    ),
                    translated_description: &translation_description,
                    blocked: &row.blocked,
                })
                .expect("failed to serialize BatchJig to json")
                {
                    serde_json::Value::Object(map) => map,
                    _ => panic!("failed to serialize BatchJig to json map"),
                };

                let object_id = row.id.to_string();

                let content_fields = match contents.remove(&row.jig_data_id) {
                    Some(stored) => content::ContentFields::new(
                        &stored.segments,
                        &stored.text_hash,
                        &stored.translated_excerpt,
                        stored.translated_hash.as_deref(),
                    ),
                    None => content::ContentFields::default(),
                };

                let (body, fit) = content::fit_record(
                    base,
                    &object_id,
                    content_fields,
                    content::MAX_RECORD_BYTES,
                );
                stats.add(fit);

                algolia::request::BatchWriteRequest::UpdateObject { body, object_id }
            })
            .collect();

        if requests.is_empty() {
            log::warn!("Request is empty");
            return Ok(true);
        }

        // sizes and counts only: never log record content
        log::info!(
            "Updating a batch of {} jig(s): average record {} B, largest {} B, {} trimmed to fit {} B, {} still over",
            stats.count,
            stats.average(),
            stats.max_size,
            stats.trimmed,
            content::MAX_RECORD_BYTES,
            stats.over_limit,
        );

        let request = algolia::request::BatchWriteRequests { requests };
        let ids = self.batch_jigs(request).await?;

        log::debug!("Updated a batch of {} jigs(s)", ids.len());

        sqlx::query!(
            //language=SQL
            r#"
update jig_data
set last_synced_at = now(), has_english_index = true
where jig_data.id = any (select live_id from jig where jig.id = any ($1))
"#,
            &ids
        )
        .execute(&mut *txn)
        .await?;

        txn.commit().await?;

        log::info!("completed update jigs");

        Ok(true)
    }

    async fn update_resources(&self) -> anyhow::Result<bool> {
        log::info!("reached update resources");
        let mut txn = self.db.begin().await?;

        let requests: Vec<_> = sqlx::query!(
            //language=SQL
            r#"
with recursive categories_cte(id, name, parent_id, depth, full_name) as (
    select
        c.id, c.name, c.parent_id, 1::int as depth, c.name::text as full_name
    from category as c
    where c.parent_id is null
    union all
    select
        c.id, c.name, c.parent_id, cte.depth + 1 as depth,
        (cte.full_name || '/' || c.name)
    from categories_cte as cte, category as c
    where c.parent_id = cte.id
)
select resource.id,
       display_name                                                                                                 as "name",
       language                                                                                                     as "language!",
       description                                                                                                  as "description!",
       translated_description                                                                                       as "translated_description!: Json<HashMap<String, String>>",
       translated_name                                                                                              as "translated_name!: Json<HashMap<String, String>>",
       array((select affiliation_id
              from resource_data_affiliation
              where resource_data_id = resource_data.id))                                                                     as "affiliations!",
       array((select affiliation.display_name
              from affiliation
                       inner join resource_data_affiliation on affiliation.id = resource_data_affiliation.affiliation_id
              where resource_data_affiliation.resource_data_id = resource_data.id))                                                as "affiliation_names!",
        array((select resource_type_id
                from resource_data_resource
                where resource_data_id = resource_data.id))                                                                     as "resource_types!",
        array((select resource_type.display_name
              from resource_type
                        inner join resource_data_resource on resource_type.id = resource_data_resource.resource_type_id
             where resource_data_resource.resource_data_id = resource_data.id))                                         as "resource_type_names!",
       -- without ages it is shown as "All Ages", so it is found with every age
       array((select age_range.id
              from age_range
              where age_range.id in (select age_range_id from resource_data_age_range where resource_data_id = resource_data.id)
                 or not exists (select 1 from resource_data_age_range where resource_data_id = resource_data.id)))              as "age_ranges!",
       array((select age_range.display_name
              from age_range
                       inner join resource_data_age_range on age_range.id = resource_data_age_range.age_range_id
              where resource_data_age_range.resource_data_id = resource_data.id))                                                  as "age_range_names!",
       array((select category_id
              from resource_data_category
              where resource_data_id = resource_data.id))                                                                     as "categories!",
       array((select full_name
              from categories_cte
              join resource_data_category on categories_cte.id = resource_data_category.category_id
              where resource_data_category.resource_data_id = resource_data.id))                                    as "category_names!",
       privacy_level                                                                                                as "privacy_level!: PrivacyLevel",
       author_id                                                                                                    as "author_id",
       locked                                                                                                       as "locked!",
       other_keywords                                                                                               as "other_keywords!",
       translated_keywords                                                                                          as "translated_keywords!",
       (select given_name || ' '::text || family_name
        from user_profile
        where user_profile.user_id = resource.author_id)                                                            as "author_name",
        rating                                                                                                      as "rating",
        likes                                                                                                       as "likes!",
        views                                                                                                       as "views!",
        published_at                                                                                                as "published_at",
        blocked                                                                                                     as "blocked!"
from resource
         inner join resource_data on live_id = resource_data.id
         inner join resource_admin_data "rad" on rad.resource_id = resource.id
where ((last_synced_at is null and published_at is not null)
   or (updated_at is not null and last_synced_at < updated_at)
    or (published_at < now() is true and last_synced_at < published_at))
-- those that a migration marked with this date to be indexed again come last
order by coalesce(last_synced_at = '1970-01-01', false)
limit 100 for no key update skip locked;
     "#
        )
        .fetch(&mut *txn)
        .map_ok(|row| {
            let mut tags = Vec::new();

            tags.push(row.privacy_level.as_str());

            if row.author_id.is_some() {
                tags.push(HAS_AUTHOR_TAG);
            }

            if row.rating.is_some() {
                tags.push(HAS_RATING_TAG);
            } else {
                tags.push(HAS_NO_RATING_TAG);
            }

            let mut translation_description: Vec<String> = Vec::new();

            for value in row.translated_description.0.values() {
                translation_description.push(value.to_string());
            }

            let mut translation_name: Vec<String> = Vec::new();

            for value in row.translated_name.0.values() {
                translation_name.push(value.to_string());
            }

            algolia::request::BatchWriteRequest::UpdateObject {
            body: match serde_json::to_value(&BatchResource {
                name: &row.name,
                language: &row.language,
                description: &row.description,
                age_ranges: &row.age_ranges,
                age_range_names: &row.age_range_names,
                affiliations: &row.affiliations,
                affiliation_names: &row.affiliation_names,
                resource_types: &row.resource_types,
                resource_type_names: &row.resource_type_names,
                categories: &row.categories,
                category_names: &row.category_names,
                author_id: row.author_id,
                author_name: row.author_name,
                tags,
                locked: &row.locked,
                other_keywords: &row.other_keywords,
                translated_keywords: &row.translated_keywords,
                rating: row.rating,
                likes: &row.likes,
                views: &row.views,
                published_at: row.published_at,
                translated_name: &translation_name,
                translated_description: &translation_description,
                blocked: &row.blocked
            })
            .expect("failed to serialize BatchResource to json")
            {
                serde_json::Value::Object(map) => map,
                _ => panic!("failed to serialize BatchResource to json map"),
            },
            object_id: row.id.to_string(),
        }})
        .try_collect()
        .await?;

        if requests.is_empty() {
            log::warn!("Request is empty");
            return Ok(true);
        }

        log::debug!("Updating a batch of {} resources(s)", requests.len());

        let request = algolia::request::BatchWriteRequests { requests };
        let ids = self.batch_resources(request).await?;

        log::debug!("Updated a batch of {} resources(s)", ids.len());

        sqlx::query!(
            //language=SQL
            r#"
update resource_data
set last_synced_at = now()
where resource_data.id = any (select live_id from resource where resource.id = any ($1))
"#,
            &ids
        )
        .execute(&mut *txn)
        .await?;

        txn.commit().await?;

        log::info!("completed update resources");

        Ok(true)
    }

    async fn update_images(&self) -> anyhow::Result<bool> {
        log::info!("reached update images");
        let mut txn = self.db.begin().await?;

        sqlx::query!(
            r#"
        update image_usage
        set usage_reset_at = now()
        where usage_reset_at < now() - interval '14 days'
            "#
        )
        .execute(&mut *txn)
        .await?;

        // todo: allow for some way to do a partial update (for example, by having a channel for queueing partial updates)
        let requests: Vec<_> = sqlx::query!(
            //language=SQL
            r#"
with recursive categories_cte(id, name, parent_id, depth, full_name) as (
    select
        c.id, c.name, c.parent_id, 1::int as depth, c.name::text as full_name
    from category as c
    where c.parent_id is null
    union all
    select
        c.id, c.name, c.parent_id, cte.depth + 1 as depth,
        (cte.full_name || '/' || c.name)
    from categories_cte as cte, category as c
    where c.parent_id = cte.id
)
select id,
       name,
       size                                                                                     as "size!: ImageSize",
       description,
       translated_description                                                                   as "translated_description!: Json<HashMap<String, String>>",
       translated_name                                                                          as "translated_name!: Json<HashMap<String, String>>",
       array((select affiliation_id from image_affiliation where image_id = image_metadata.id)) as "affiliations!",
       array((select affiliation.display_name
              from affiliation
                       inner join image_affiliation on affiliation.id = image_affiliation.affiliation_id
              where image_affiliation.image_id = image_metadata.id))                            as "affiliation_names!",
       array((select style_id from image_style where image_id = image_metadata.id))             as "styles!",
       array((select style.display_name
              from style
                       inner join image_style on style.id = image_style.style_id
              where image_style.image_id = image_metadata.id))                                  as "style_names!",
       array((select age_range_id from image_age_range where image_id = image_metadata.id))     as "age_ranges!",
       array((select age_range.display_name
              from age_range
                       inner join image_age_range on age_range.id = image_age_range.age_range_id
              where image_age_range.image_id = image_metadata.id))                              as "age_range_names!",
       array((select category_id from image_category where image_id = image_metadata.id))       as "categories!",
       array((select full_name
              from categories_cte
              join image_category on categories_cte.id = image_category.category_id
              where image_category.image_id = image_metadata.id))                               as "category_names!",
       array((select index
              from image_tag
                       inner join image_tag_join on image_tag.index = image_tag_join.tag_index
              where image_tag_join.image_id = image_metadata.id))                               as "tags!",
       array((select display_name
              from image_tag
                       inner join image_tag_join on image_tag.index = image_tag_join.tag_index
              where image_tag_join.image_id = image_metadata.id))                               as "tag_names!",
       (publish_at < now() is true)                                                             as "is_published!",
       is_premium,
       usage                                                                               as "usage!"
from image_metadata
         join image_upload on id = image_id
where ((last_synced_at is null and publish_at is not null) or
       (updated_at is not null and last_synced_at < updated_at) or
       (publish_at < now() is true and last_synced_at < publish_at) or
       (last_synced_at is not null and not has_english_index))
  and processed_at is not null
-- those that only lack their English texts in the index come last
order by coalesce(last_synced_at >= greatest(updated_at, publish_at), false)
limit 100 for no key update skip locked;
     "#
        )
        .fetch(&mut *txn)
        .map_ok(|row| {
            let mut tags = Vec::new();
            if row.is_published {
                tags.push(PUBLISHED_TAG);
            }

            if row.is_premium {
                tags.push(PREMIUM_TAG);
            }

            let mut translation_description: Vec<String> = Vec::new();

            for value in row.translated_description.0.values() {
                translation_description.push(value.to_string());
            }

            let mut translation_name: Vec<String> = Vec::new();

            for value in row.translated_name.0.values() {
                translation_name.push(value.to_string());
            }
            algolia::request::BatchWriteRequest::UpdateObject {
            body: match serde_json::to_value(&BatchMedia::Image(BatchImage {
                media_subkind: &row.size.to_str(),
                name: &row.name,
                description: &row.description,
                translated_name: &translation_name,
                translated_english: english_texts(&row.translated_name.0, &row.translated_description.0),
translated_description: &translation_description,
                styles: &row.styles,
                style_names: &row.style_names,
                age_ranges: &row.age_ranges,
                age_range_names: &row.age_range_names,
                affiliations: &row.affiliations,
                affiliation_names: &row.affiliation_names,
                image_tags: &row.tags,
                image_tag_names: &row.tag_names,
                categories: &row.categories,
                category_names: &row.category_names,
                tags,
                usage: &row.usage
            }))
            .expect("failed to serialize BatchImage to json")
            {
                serde_json::Value::Object(map) => map,
                _ => panic!("failed to serialize BatchImage to json map"),
            },
            object_id: row.id.to_string(),
        }})
        .try_collect()
        .await?;

        if requests.is_empty() {
            return Ok(true);
        }

        log::debug!("Updating a batch of {} image(s)", requests.len());

        let request = algolia::request::BatchWriteRequests { requests };
        let ids = self.batch_media(request).await?;

        log::debug!("Updated a batch of {} image(s)", ids.len());

        sqlx::query!(
            "update image_metadata set last_synced_at = now(), has_english_index = true where id = any($1)",
            &ids
        )
        .execute(&mut *txn)
        .await?;

        txn.commit().await?;

        log::info!("completed update images");

        Ok(true)
    }

    async fn update_playlists(&self) -> anyhow::Result<bool> {
        log::info!("reached update playlists");
        let mut txn = self.db.begin().await?;

        // todo: allow for some way to do a partial update (for example, by having a channel for queueing partial updates)
        let requests: Vec<_> = sqlx::query!(
            //language=SQL
            r#"
with recursive categories_cte(id, name, parent_id, depth, full_name) as (
    select
        c.id, c.name, c.parent_id, 1::int as depth, c.name::text as full_name
    from category as c
    where c.parent_id is null
    union all
    select
        c.id, c.name, c.parent_id, cte.depth + 1 as depth,
        (cte.full_name || '/' || c.name)
    from categories_cte as cte, category as c
    where c.parent_id = cte.id
)
select playlist.id,
       display_name                                                                                                 as "name",
       language                                                                                                     as "language!",
       description                                                                                                  as "description!",
       translated_description                                                                                       as "translated_description!: Json<HashMap<String, String>>",
       translated_name                                                                                              as "translated_name!: Json<HashMap<String, String>>",
       array((select affiliation_id
              from playlist_data_affiliation
              where playlist_data_id = playlist_data.id))                                                                     as "affiliations!",
       array((select affiliation.display_name
              from affiliation
                       inner join playlist_data_affiliation on affiliation.id = playlist_data_affiliation.affiliation_id
              where playlist_data_affiliation.playlist_data_id = playlist_data.id))                                                as "affiliation_names!",
        array((select resource_type_id
                from playlist_data_resource
                where playlist_data_id = playlist_data.id))                                                                     as "resource_types!",
        array((select resource_type.display_name
              from resource_type
                        inner join playlist_data_resource on resource_type.id = playlist_data_resource.resource_type_id
             where playlist_data_resource.playlist_data_id = playlist_data.id))                                         as "resource_type_names!",
       -- without ages it is shown as "All Ages", so it is found with every age
       array((select age_range.id
              from age_range
              where age_range.id in (select age_range_id from playlist_data_age_range where playlist_data_id = playlist_data.id)
                 or not exists (select 1 from playlist_data_age_range where playlist_data_id = playlist_data.id)))              as "age_ranges!",
       array((select age_range.display_name
              from age_range
                       inner join playlist_data_age_range on age_range.id = playlist_data_age_range.age_range_id
              where playlist_data_age_range.playlist_data_id = playlist_data.id))                                                  as "age_range_names!",
       array((select category_id
              from playlist_data_category
              where playlist_data_id = playlist_data.id))                                                                     as "categories!",
       array((select full_name
              from categories_cte
              join playlist_data_category on categories_cte.id = playlist_data_category.category_id
              where playlist_data_category.playlist_data_id = playlist_data.id))                                    as "category_names!",
        array(
           (select jig_id
            from playlist_data_jig
            where playlist_data_jig.playlist_data_id = playlist_data.id)
       )                                                                                                            as "items!",
       privacy_level                                                                                                as "privacy_level!: PrivacyLevel",
       author_id                                                                                                    as "author_id",
       other_keywords                                                                                               as "other_keywords!",
       translated_keywords                                                                                          as "translated_keywords!",
       (select given_name || ' '::text || family_name
        from user_profile
        where user_profile.user_id = playlist.author_id)                                                       as "author_name",
        rating                                                                                                      as "rating",
        likes                                                                                                       as "likes!",
        plays                                                                                                       as "plays!",
        published_at                                                                                                as "published_at"
from playlist
         inner join playlist_data on live_id = playlist_data.id
         inner join playlist_admin_data "pad" on pad.playlist_id = playlist.id
where (last_synced_at is null and published_at is not null)
    or (updated_at is not null and last_synced_at < updated_at)
    or (published_at < now() is true and last_synced_at < published_at)
-- those that a migration marked with this date to be indexed again come last
order by coalesce(last_synced_at = '1970-01-01', false)
limit 100 for no key update skip locked;
     "#
        )
        .fetch(&mut *txn)
        .map_ok(|row| {
            let mut tags = Vec::new();

            tags.push(row.privacy_level.as_str());

            if row.author_id.is_some() {
                tags.push(HAS_AUTHOR_TAG);
            }

            if row.rating.is_some() {
                tags.push(HAS_RATING_TAG);
            } else {
                tags.push(HAS_NO_RATING_TAG);
            }

            let mut translation_description: Vec<String> = Vec::new();

            for value in row.translated_description.0.values() {
                translation_description.push(value.to_string());
            }

            let mut translation_name: Vec<String> = Vec::new();

            for value in row.translated_name.0.values() {
                translation_name.push(value.to_string());
            }

            algolia::request::BatchWriteRequest::UpdateObject {
            body: match serde_json::to_value(&BatchPlaylist {
                name: &row.name,
                language: &row.language,
                description: &row.description,
                age_ranges: &row.age_ranges,
                age_range_names: &row.age_range_names,
                affiliations: &row.affiliations,
                affiliation_names: &row.affiliation_names,
                resource_types: &row.resource_types,
                resource_type_names: &row.resource_type_names,
                categories: &row.categories,
                category_names: &row.category_names,
                items: &row.items,
                author_id: row.author_id,
                author_name: row.author_name,
                tags,
                other_keywords: &row.other_keywords,
                translated_keywords: &row.translated_keywords,
                rating: row.rating,
                likes: &row.likes,
                plays: &row.plays,
                published_at: row.published_at,
                translated_description: &translation_description,
                translated_name: &translation_name,
            })
            .expect("failed to serialize BatchPlaylist to json")
            {
                serde_json::Value::Object(map) => map,
                _ => panic!("failed to serialize BatchPlaylist to json map"),
            },
            object_id: row.id.to_string(),
        }})
        .try_collect()
        .await?;

        if requests.is_empty() {
            log::warn!("Request is empty");
            return Ok(true);
        }

        log::debug!("Updating a batch of {} playlist(s)", requests.len());

        let request = algolia::request::BatchWriteRequests { requests };
        let ids = self.batch_playlists(request).await?;

        log::debug!("Updated a batch of {} playlist(s)", ids.len());

        sqlx::query!(
            //language=SQL
            r#"
update playlist_data
set last_synced_at = now()
where playlist_data.id = any (select live_id from playlist where playlist.id = any ($1))
"#,
            &ids
        )
        .execute(&mut *txn)
        .await?;

        txn.commit().await?;

        log::info!("completed update playlist");

        Ok(true)
    }

    async fn update_public_users(&self) -> anyhow::Result<bool> {
        log::info!("reached update public users");
        let mut txn = self.db.begin().await?;

        let requests: Vec<_> = sqlx::query!(
            //language=SQL
            r#"
     select up.user_id                                  as "id!",
            username                                 as "username!",
            given_name || ' '::text || family_name   as "creator_name!",
            (select bio from user_profile where user_profile.user_id = "user".id and bio_public is true)      as "bio?",
            (select languages_spoken from user_profile where user_profile.user_id = "user".id and languages_spoken_public is true)  as "languages_spoken?: Vec<String>",
            (select organization from user_profile where user_profile.user_id = "user".id and organization_public is true)  as "organization?",
            (select persona from user_profile where user_profile.user_id = "user".id and persona_public is true)      as "persona?: Vec<String>",
            (select location from user_profile where user_profile.user_id = "user".id and location_public is true)      as "location?: String",
            (select array(select circle.id
                from circle_member bm
                inner join circle on bm.id = circle.id
                where bm.user_id = "user".id
            )) as "circles!",
            "user".blocked as "blocked!"
    from user_profile "up"
    inner join "user" on "user".id = up.user_id
    inner join public_user on public_user.user_id = up.user_id
    where (public_user.last_synced_at is null or
          (up.updated_at is not null and public_user.last_synced_at < up.updated_at))
    limit 100 for no key update skip locked;
       "#
        )
        .fetch(&mut *txn)
        .map_ok(|row| {

            algolia::request::BatchWriteRequest::UpdateObject {
            body: match serde_json::to_value(&BatchPublicUser {
                username: &row.username,
                name: &row.creator_name,
                bio : row.bio,
                languages_spoken: &row.languages_spoken,
                organization: row.organization,
                persona: &row.persona,
                location: row.location,
                circles: &row.circles,
                blocked: row.blocked,
            })
            .expect("failed to serialize BatchPublicUser to json")
            {
                serde_json::Value::Object(map) => map,
                _ => panic!("failed to serialize BatchPublicUser to json map"),
            },
            object_id: row.id.to_string(),
        }})
        .try_collect()
        .await?;

        if requests.is_empty() {
            return Ok(true);
        }

        log::debug!(
            "Updating a batch of {} public user profile(s)",
            requests.len()
        );

        let request = algolia::request::BatchWriteRequests { requests };
        let ids = self.batch_public_users(request).await?;

        log::debug!("Updated a batch of {} public user profile(s)", ids.len());

        sqlx::query!(
            "update public_user set last_synced_at = now() where user_id = any($1)",
            &ids
        )
        .execute(&mut *txn)
        .await?;

        txn.commit().await?;

        log::info!("completed update public user profiles");

        Ok(true)
    }

    async fn update_users(&self) -> anyhow::Result<bool> {
        log::info!("reached update users");
        let mut txn = self.db.begin().await?;

        let requests: Vec<_> = sqlx::query!(
            //language=SQL
            r#"
     select up.user_id                               as "id!",
            username                                 as "username!",
            given_name                               as "given_name!",
            family_name                              as "family_name!",
            email                                    as "email!: String",
            language_emails                          as "language_emails!",
            organization                             as "organization?",
            location                                 as "location?",
            user_email.created_at                    as "created_at",
            "user".blocked                           as "blocked!",
            "user".flagged                           as "flagged!"
from user_profile "up"
        inner join "user" on "user".id = up.user_id
        inner join user_email on user_email.user_id = up.user_id
where (last_synced_at is null or
       (up.updated_at is not null and last_synced_at < up.updated_at))
limit 100 for no key update skip locked;
     "#
        )
        .fetch(&mut *txn)
        .map_ok(|row| {
            let location = get_location(row.location);

            algolia::request::BatchWriteRequest::UpdateObject {
                body: match serde_json::to_value(&BatchUser {
                    username: &row.username,
                    given_name: &row.given_name,
                    family_name: &row.family_name,
                    email: &row.email,
                    language_emails: &row.language_emails,
                    organization: row.organization,
                    city: location.city,
                    state: location.state,
                    country: location.country_short,
                    created_at: row.created_at,
                    blocked: row.blocked,
                    flagged: row.flagged,
                })
                .expect("failed to serialize BatchUser to json")
                {
                    serde_json::Value::Object(map) => map,
                    _ => panic!("failed to serialize BatchUser to json map"),
                },
                object_id: row.id.to_string(),
            }
        })
        .try_collect()
        .await?;

        if requests.is_empty() {
            return Ok(true);
        }

        log::debug!("Updating a batch of {} user profile(s)", requests.len());

        let request = algolia::request::BatchWriteRequests { requests };
        let ids = self.batch_users(request).await?;

        log::debug!("Updated a batch of {} user profile(s)", ids.len());

        sqlx::query!(
            "update user_profile set last_synced_at = now() where user_id = any($1)",
            &ids
        )
        .execute(&mut *txn)
        .await?;

        txn.commit().await?;

        log::info!("completed update user profiles");

        Ok(true)
    }

    async fn update_circles(&self) -> anyhow::Result<bool> {
        log::info!("reached update circles");
        let mut txn = self.db.begin().await?;

        let requests: Vec<_> = sqlx::query!(
            //language=SQL
            r#"
     select id                     as "id!",
            display_name           as "name!",
            description            as "description!",
            (select given_name || ' '::text || family_name
            from user_profile
            where user_profile.user_id = circle.creator_id)                                                       as "creator_name!",
            creator_id             as "creator_id!",
            image                  as "image!",
            member_count           as "member_count!"
    from circle
where (last_synced_at is null or
       (updated_at is not null and last_synced_at < updated_at))
limit 100 for no key update skip locked;
     "#
        )
        .fetch(&mut *txn)
        .map_ok(|row| {

            algolia::request::BatchWriteRequest::UpdateObject {
            body: match serde_json::to_value(&BatchCircle {
                name: &row.name,
                description: &row.description,
                creator_id: &row.creator_id,
                creator_name: &row.creator_name,
                image: &row.image,
                member_count: &row.member_count,
            })
            .expect("failed to serialize BatchCircle to json")
            {
                serde_json::Value::Object(map) => map,
                _ => panic!("failed to serialize BatchCircle to json map"),
            },
            object_id: row.id.to_string(),
        }})
        .try_collect()
        .await?;

        if requests.is_empty() {
            return Ok(true);
        }

        log::debug!("Updating a batch of {} circle(s)", requests.len());

        let request = algolia::request::BatchWriteRequests { requests };
        let ids = self.batch_circles(request).await?;

        log::debug!("Updated a batch of {} circle(s)", ids.len());

        sqlx::query!(
            "update circle set last_synced_at = now() where id = any($1)",
            &ids
        )
        .execute(&mut *txn)
        .await?;

        txn.commit().await?;

        log::info!("completed update circles");

        Ok(true)
    }

    async fn update_courses(&self) -> anyhow::Result<bool> {
        log::info!("reached update course");
        let mut txn = self.db.begin().await?;

        // todo: allow for some way to do a partial update (for example, by having a channel for queueing partial updates)
        let requests: Vec<_> = sqlx::query!(
            //language=SQL
            r#"
with recursive categories_cte(id, name, parent_id, depth, full_name) as (
    select
        c.id, c.name, c.parent_id, 1::int as depth, c.name::text as full_name
    from category as c
    where c.parent_id is null
    union all
    select
        c.id, c.name, c.parent_id, cte.depth + 1 as depth,
        (cte.full_name || '/' || c.name)
    from categories_cte as cte, category as c
    where c.parent_id = cte.id
)
select course.id,
       display_name                                                                                                 as "name",
       language                                                                                                     as "language!",
       description                                                                                                  as "description!",
       translated_description                                                                                       as "translated_description!: Json<HashMap<String, String>>",
       translated_name                                                                                              as "translated_name!: Json<HashMap<String, String>>",
       array((select resource_type_id
               from course_data_resource
               where course_data_id = course_data.id))                                                              as "resource_types!",
       array((select resource_type.display_name
             from resource_type
                       inner join course_data_resource on resource_type.id = course_data_resource.resource_type_id
            where course_data_resource.course_data_id = course_data.id))                                            as "resource_type_names!",
       array((select category_id
              from course_data_category
              where course_data_id = course_data.id))                                                               as "categories!",
       array((select full_name
              from categories_cte
              join course_data_category on categories_cte.id = course_data_category.category_id
              where course_data_category.course_data_id = course_data.id))                                          as "category_names!",
        array(
           (select unit_id
            from course_data_unit
            where course_data_unit.course_data_id = course_data.id)
       )                                                                                                            as "units!",
       privacy_level                                                                                                as "privacy_level!: PrivacyLevel",
       author_id                                                                                                    as "author_id",
       other_keywords                                                                                               as "other_keywords!",
       translated_keywords                                                                                          as "translated_keywords!",
       (select given_name || ' '::text || family_name
        from user_profile
        where user_profile.user_id = course.author_id)                                                             as "author_name",
        likes                                                                                                       as "likes!",
        plays                                                                                                       as "plays!",
        published_at                                                                                                as "published_at"
from course
         inner join course_data on live_id = course_data.id
where (last_synced_at is null and published_at is not null)
    or (updated_at is not null and last_synced_at < updated_at)
    or (published_at < now() is true and last_synced_at < published_at)
-- those that a migration marked with this date to be indexed again come last
order by coalesce(last_synced_at = '1970-01-01', false)
limit 100 for no key update skip locked;
     "#
        )
        .fetch(&mut *txn)
        .map_ok(|row| {
            let mut tags = Vec::new();

            tags.push(row.privacy_level.as_str());

            if row.author_id.is_some() {
                tags.push(HAS_AUTHOR_TAG);
            }

            let mut translation_description: Vec<String> = Vec::new();

            for value in row.translated_description.0.values() {
                translation_description.push(value.to_string());
            }

            let mut translation_name: Vec<String> = Vec::new();

            for value in row.translated_name.0.values() {
                translation_name.push(value.to_string());
            }

            algolia::request::BatchWriteRequest::UpdateObject {
            body: match serde_json::to_value(&BatchCourse {
                name: &row.name,
                language: &row.language,
                description: &row.description,
                resource_types: &row.resource_types,
                resource_type_names: &row.resource_type_names,
                categories: &row.categories,
                category_names: &row.category_names,
                units: &row.units,
                author_id: row.author_id,
                author_name: row.author_name,
                tags,
                other_keywords: &row.other_keywords,
                translated_keywords: &row.translated_keywords,
                likes: &row.likes,
                plays: &row.plays,
                published_at: row.published_at,
                translated_description: &translation_description,
                translated_name: &translation_name,
            })
            .expect("failed to serialize BatchPlaylist to json")
            {
                serde_json::Value::Object(map) => map,
                _ => panic!("failed to serialize BatchPlaylist to json map"),
            },
            object_id: row.id.to_string(),
        }})
        .try_collect()
        .await?;

        if requests.is_empty() {
            log::warn!("Request is empty");
            return Ok(true);
        }

        log::debug!("Updating a batch of {} course(s)", requests.len());

        let request = algolia::request::BatchWriteRequests { requests };
        let ids = self.batch_courses(request).await?;

        log::debug!("Updated a batch of {} course(s)", ids.len());

        sqlx::query!(
            //language=SQL
            r#"
update course_data
set last_synced_at = now()
where course_data.id = any (select live_id from course where course.id = any ($1))
"#,
            &ids
        )
        .execute(&mut *txn)
        .await?;

        txn.commit().await?;

        log::info!("completed update course");

        Ok(true)
    }

    pub async fn delete_image(&self, id: ImageId) {
        if let Err(e) = self.try_delete_image(id).await {
            log::warn!(
                "failed to delete image with id {} from algolia: {}",
                id.0.hyphenated(),
                e
            );
        }
    }

    pub async fn try_delete_image(&self, ImageId(id): ImageId) -> anyhow::Result<()> {
        self.inner
            .delete_object(&self.media_index, &id.to_string())
            .await?;

        Ok(())
    }

    pub async fn delete_jig(&self, id: JigId) {
        if let Err(e) = self.try_delete_jig(id).await {
            log::warn!(
                "failed to delete jig with id {} from algolia: {}",
                id.0.hyphenated(),
                e
            );
        }
    }

    pub async fn try_delete_jig(&self, JigId(id): JigId) -> anyhow::Result<()> {
        self.inner
            .delete_object(&self.jig_index, &id.to_string())
            .await?;

        Ok(())
    }

    pub async fn delete_resource(&self, id: ResourceId) {
        if let Err(e) = self.try_delete_resource(id).await {
            log::warn!(
                "failed to delete resource with id {} from algolia: {}",
                id.0.hyphenated(),
                e
            );
        }
    }

    pub async fn try_delete_resource(&self, ResourceId(id): ResourceId) -> anyhow::Result<()> {
        self.inner
            .delete_object(&self.resource_index, &id.to_string())
            .await?;

        Ok(())
    }

    pub async fn delete_circle(&self, id: CircleId) {
        if let Err(e) = self.try_delete_circle(id).await {
            log::warn!(
                "failed to delete circle with id {} from algolia: {}",
                id.0.hyphenated(),
                e
            );
        }
    }

    pub async fn try_delete_circle(&self, CircleId(id): CircleId) -> anyhow::Result<()> {
        self.inner
            .delete_object(&self.circle_index, &id.to_string())
            .await?;

        Ok(())
    }

    pub async fn delete_playlist(&self, id: PlaylistId) {
        if let Err(e) = self.try_delete_playlist(id).await {
            log::warn!(
                "failed to delete playlist with id {} from algolia: {}",
                id.0.hyphenated(),
                e
            );
        }
    }

    pub async fn try_delete_playlist(&self, PlaylistId(id): PlaylistId) -> anyhow::Result<()> {
        self.inner
            .delete_object(&self.playlist_index, &id.to_string())
            .await?;

        Ok(())
    }

    pub async fn delete_public_user(&self, id: UserId) {
        if let Err(e) = self.try_delete_public_user(id).await {
            log::warn!(
                "failed to delete public user with id {} from algolia: {}",
                id.0.hyphenated(),
                e
            );
        }
    }

    pub async fn try_delete_public_user(&self, id: UserId) -> anyhow::Result<()> {
        self.inner
            .delete_object(&self.public_user_index, &id.to_string())
            .await?;

        Ok(())
    }

    pub async fn delete_course(&self, id: CourseId) {
        if let Err(e) = self.try_delete_course(id).await {
            log::warn!(
                "failed to delete course with id {} from algolia: {}",
                id.0.hyphenated(),
                e
            );
        }
    }

    pub async fn try_delete_course(&self, CourseId(id): CourseId) -> anyhow::Result<()> {
        self.inner
            .delete_object(&self.course_index, &id.to_string())
            .await?;

        Ok(())
    }
}

#[derive(Clone)]
pub struct SearchKeyStore {
    frontend_search_parent_key: ApiKey,
}

impl SearchKeyStore {
    pub fn new(frontend_search_parent_key: String) -> anyhow::Result<Self> {
        Ok(Self {
            frontend_search_parent_key: ApiKey(frontend_search_parent_key),
        })
    }

    pub fn generate_virtual_key(
        &self,
        user_id: Option<UserId>,
        ttl: Option<chrono::Duration>,
    ) -> ApiKey {
        self.frontend_search_parent_key
            .generate_virtual_key(&VirtualKeyRestrictions {
                user_token: user_id.map(|u| u.to_string()),
                valid_until: ttl.map(|ttl| Utc::now() + ttl),
            })
    }
}

/// OR UUIDs then append them to AND filter for a named facet
fn filters_for_ids_or<T: Into<Uuid> + Copy>(
    filters: &mut Vec<Box<dyn AndFilterable>>,
    facet_name: &str,
    ids: &[T],
) {
    let mut or_filters = algolia::filter::OrFilter::<FacetFilter> { filters: vec![] };

    for id in ids.iter().copied() {
        let id: Uuid = id.into();

        // Push onto OR filter
        or_filters.filters.push(CommonFilter {
            filter: FacetFilter {
                facet_name: facet_name.to_owned(),
                value: id.to_string(),
            },
            invert: false,
        })
    }

    // (A or B) and (C or D)

    if !(or_filters.filters.is_empty()) {
        // append all OR filters to AND filter
        filters.push(Box::new(or_filters));
    }
}

/// OR ints then append them to AND filter for a named facet
fn filters_for_ints_or<T: Into<i64> + Copy>(
    filters: &mut Vec<Box<dyn AndFilterable>>,
    facet_name: &str,
    ints: &[T],
) {
    let mut or_filters = algolia::filter::OrFilter::<FacetFilter> { filters: vec![] };

    for v in ints {
        let v: i64 = (*v).into();
        // Push onto OR filter
        or_filters.filters.push(CommonFilter {
            filter: FacetFilter {
                facet_name: facet_name.to_owned(),
                value: v.to_string(),
            },
            invert: false,
        })
    }

    if !(or_filters.filters.is_empty()) {
        // append all OR filters to AND filter
        filters.push(Box::new(or_filters));
    }
}

/// OR PrivacyLevel then append them to AND filter for a named facet
fn filters_for_privacy(filters: &mut Vec<Box<dyn AndFilterable>>, privacy_level: &[PrivacyLevel]) {
    let mut or_filters = algolia::filter::OrFilter::<TagFilter> { filters: vec![] };

    for v in privacy_level {
        let v: PrivacyLevel = (*v).into();
        // Push onto OR filter
        or_filters.filters.push(CommonFilter {
            filter: TagFilter(v.as_str().to_owned()),
            invert: false,
        })
    }

    if !(or_filters.filters.is_empty()) {
        // append all OR filters to AND filter
        filters.push(Box::new(or_filters));
    }
}

/// Filter with ordered priority.
///
/// If using priority scoring, this can only rank the first 62 items.
/// This is because scores are weighted exponentially and i64::MAX = 2^63-1. 63 less one so that
/// it does not overflow when summed with lesser scores.
///
/// The remaining will be assigned a score of 1, which is the default score for all filters.
fn scored_int_filtering(facet_name: &str, ints: &[i64]) -> Vec<CommonFilter<ScoredFacetFilter>> {
    let mut filters = Vec::new();

    const I64_BITS: u32 = 64;
    let count = ints.len() as u32;

    // start with the score for the highest priority tag
    let mut score = match count > I64_BITS - 1 {
        true => 1_i64 << (I64_BITS - 2), // 2_i64.pow(i64::BITS - 1),
        false if count == 0 => return vec![],
        false => 1_i64 << (count - 1),
    };

    // computes the score for the next lower priority tag
    let next_score = |score: &mut i64| match *score > 1 {
        true => *score = *score >> 1,
        false => *score = 1,
    };

    for v in ints.iter() {
        filters.push(CommonFilter {
            filter: ScoredFacetFilter {
                facet_name: facet_name.to_owned(),
                value: v.to_string(),
                score,
            },
            invert: false,
        });

        next_score(&mut score)
    }

    filters
}

fn media_filter(kind: MediaGroupKind, invert: bool) -> CommonFilter<FacetFilter> {
    CommonFilter {
        filter: FacetFilter {
            facet_name: "media_kind".to_owned(),
            value: kind.to_str().to_owned(),
        },
        invert,
    }
}

/// The existing searchable fields of the JIG index (everything but activity text).
const JIG_HIGHLIGHT_ATTRIBUTES: [&str; 10] = [
    "name",
    "author_name",
    "translated_keywords",
    "description",
    "category_names",
    "translated_description",
    "resource_type_names",
    "language",
    "other_keywords",
    "translated_name",
];

/// Everything but the translations into every language together. The text of the activities stays with its
/// translations: it comes last in the order.
const ENGLISH_JIG_ATTRIBUTES: [&str; 13] = [
    "name",
    "author_name",
    "translated_keywords",
    "description",
    "category_names",
    "resource_type_names",
    "language",
    "other_keywords",
    "translated_english",
    "content_text",
    "translated_content_text",
    "content_he_variants",
    "translated_content_he_variants",
];
const ENGLISH_MEDIA_ATTRIBUTES: [&str; 2] = ["name", "translated_english"];

/// A hit of which only the ID counts.
#[derive(serde::Deserialize)]
struct EnglishHit {
    #[serde(rename = "objectID")]
    object_id: String,
}

/// The English texts of an asset, apart from the other languages: `monster` is Swedish for `pattern`.
fn english_texts<'a>(
    name: &'a HashMap<String, String>,
    description: &'a HashMap<String, String>,
) -> Vec<&'a str> {
    [name, description]
        .into_iter()
        .filter_map(|translations| translations.get("en"))
        .map(String::as_str)
        .collect()
}

/// The JIGs that a search puts before the others (`RankingSettings::with_filters_first`).
#[derive(Default)]
pub struct JigsToPutFirst {
    /// The JIGs with exactly the name searched for.
    pub same_name: Vec<JigId>,
    /// The person who searches; their own JIGs come next.
    pub searcher: Option<UserId>,
}

impl JigsToPutFirst {
    fn optional_filters(&self) -> Vec<String> {
        let same_name = self
            .same_name
            .iter()
            .map(|id| format!("objectID:{}<score=2>", id.0));
        let own = self
            .searcher
            .iter()
            .map(|id| format!("author_id:{}<score=1>", id.0));
        same_name.chain(own).collect()
    }
}

/// Result of [`Client::search_jig`].
pub struct JigSearchResults {
    pub ids: Vec<JigId>,
    pub pages: u32,
    pub total_hits: u64,
    /// Why each JIG matched inside its activities, if it did.
    matches: HashMap<JigId, content::SearchMatch>,
}

impl JigSearchResults {
    /// Sets `snippet` and `matched_activity` on the JIGs loaded for this
    /// search. The matched activity is resolved through its stable id in the
    /// live JIG, so the module id and position are always current.
    pub fn apply_matches(&self, jigs: &mut [JigResponse]) {
        for jig in jigs {
            let Some(found) = self.matches.get(&jig.id) else {
                continue;
            };
            jig.snippet = found.snippet.clone();
            jig.matched_activity = found.activity.as_ref().and_then(|(module, more_count)| {
                let (index, live) = jig
                    .jig_data
                    .modules
                    .iter()
                    .enumerate()
                    .find(|(_, m)| m.stable_id.0 == module.stable_id)?;
                Some(JigMatchedActivity {
                    module_id: live.id,
                    position: index as u32 + 1,
                    kind: live.kind,
                    more_count: *more_count,
                })
            });
        }
    }
}

/// Client for handling operations that operate on single objects during http requests, such as
/// searching or deleting a single item.
#[derive(Clone)]
pub struct Client {
    inner: Inner,
    ext: ext::ExtClient,
    application_id: String,
    search_key: String,
    media_index: String,
    jig_index: String,
    resource_index: String,
    playlist_index: String,
    circle_index: String,
    public_user_index: String,
    user_index: String,
    course_index: String,
}

impl Client {
    pub fn new(settings: Option<AlgoliaSettings>) -> anyhow::Result<Option<Self>> {
        if let Some(settings) = settings {
            let app_id = algolia::AppId::new(settings.application_id.clone());

            let (
                inner,
                search_key,
                media_index,
                jig_index,
                resource_index,
                playlist_index,
                circle_index,
                public_user_index,
                user_index,
                course_index,
            ) = match (
                settings.backend_search_key,
                settings.media_index,
                settings.jig_index,
                settings.resource_index,
                settings.playlist_index,
                settings.circle_index,
                settings.public_user_index,
                settings.user_index,
                settings.course_index,
            ) {
                (
                    Some(search_key),
                    Some(media_index),
                    Some(jig_index),
                    Some(resource_index),
                    Some(playlist_index),
                    Some(circle_index),
                    Some(public_user_index),
                    Some(user_index),
                    Some(course_index),
                ) => (
                    Inner::new(app_id.clone(), ApiKey(search_key.clone()))?,
                    search_key,
                    media_index,
                    jig_index,
                    resource_index,
                    playlist_index,
                    circle_index,
                    public_user_index,
                    user_index,
                    course_index,
                ),
                _ => return Ok(None),
            };

            Ok(Some(Self {
                ext: ext::ExtClient::new(&settings.application_id, &search_key)?,
                search_key,
                application_id: settings.application_id,
                inner,
                media_index,
                jig_index,
                resource_index,
                playlist_index,
                circle_index,
                public_user_index,
                user_index,
                course_index,
            }))
        } else {
            Ok(None)
        }
    }

    /// A search that leaves the other languages out. None without a hit or an answer: then everything is searched.
    async fn search_english<T: serde::de::DeserializeOwned>(
        &self,
        index: &str,
        params: &ext::SearchParams,
    ) -> Option<ext::SearchResponse<T>> {
        match self.ext.search(index, params).await {
            Ok(found) => Some(found).filter(|it| it.hit_count > 0),
            Err(error) => {
                log::error!("the search in English failed: {:?}", error);
                None
            }
        }
    }

    // todo: return ImageId (can't because of repr issues in sqlx)
    pub async fn search_image(
        &self,
        query: &str,
        size: Option<ImageSize>,
        page: Option<u32>,
        is_premium: Option<bool>,
        is_published: Option<bool>,
        styles: &[ImageStyleId],
        age_ranges: &[AgeRangeId],
        affiliations: &[AffiliationId],
        categories: &[CategoryId],
        tags: &[ImageTagIndex],
        tags_priority: &[ImageTagIndex],
        page_limit: u32,
        // `db::search_language`
        is_english: bool,
    ) -> anyhow::Result<Option<(Vec<Uuid>, u32, u64)>> {
        let mut filters = algolia::filter::AndFilter {
            filters: vec![Box::new(media_filter(MediaGroupKind::Image, false))],
        };

        if let Some(is_published) = is_published {
            filters.filters.push(Box::new(CommonFilter {
                filter: TagFilter(PUBLISHED_TAG.to_owned()),
                invert: !is_published,
            }))
        }

        if let Some(is_premium) = is_premium {
            filters.filters.push(Box::new(CommonFilter {
                filter: TagFilter(PREMIUM_TAG.to_owned()),
                invert: !is_premium,
            }))
        }

        if let Some(image_size) = size {
            filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "media_subkind".to_owned(),
                    value: image_size.to_str().to_owned(),
                },
                invert: false,
            }))
        };

        filters_for_ids_or(&mut filters.filters, "styles", styles);
        filters_for_ids_or(&mut filters.filters, "age_ranges", age_ranges);
        filters_for_ids_or(&mut filters.filters, "affiliations", affiliations);
        filters_for_ids_or(&mut filters.filters, "categories", categories);
        filters_for_ints_or(&mut filters.filters, "image_tags", tags);

        let optional_filters = scored_int_filtering(
            "image_tags",
            &tags_priority
                .iter()
                .map(|it| it.0 as i64)
                .collect::<Vec<i64>>(),
        );

        if is_english {
            let params = ext::SearchParams {
                query: query.to_owned(),
                page,
                hits_per_page: Some(page_limit),
                filters: Some(filters.to_string()),
                optional_filters: optional_filters.iter().map(|it| it.to_string()).collect(),
                sum_or_filters_scores: true,
                restrict_searchable_attributes: ENGLISH_MEDIA_ATTRIBUTES.to_vec(),
                ..Default::default()
            };
            if let Some(found) = self
                .search_english::<EnglishHit>(&self.media_index, &params)
                .await
            {
                let ids = found
                    .hits
                    .into_iter()
                    .map(|hit| hit.object_id.parse())
                    .collect::<Result<Vec<_>, _>>()?;
                return Ok(Some((ids, found.page_count, found.hit_count)));
            }
        }

        let results: SearchResponse = self
            .inner
            .search(
                &self.media_index,
                SearchQuery {
                    query: Some(query),
                    page,
                    get_ranking_info: true,
                    filters: Some(filters),
                    optional_filters: Some(optional_filters),
                    hits_per_page: Some(page_limit as u16),
                    sum_or_filters_scores: true,
                },
            )
            .await?;

        let pages = results.page_count.try_into()?;
        let total_hits = results.hit_count as u64;

        let results = results
            .hits
            .into_iter()
            .map(|hit| hit.object_id.parse())
            .collect::<Result<Vec<_>, _>>()?;

        Ok(Some((results, pages, total_hits)))
    }

    #[instrument(skip_all)]
    pub async fn search_jig(
        &self,
        query: &str,
        page: Option<u32>,
        language: Option<String>,
        age_ranges: &[AgeRangeId],
        affiliations: &[AffiliationId],
        resource_types: &[ResourceTypeId],
        categories: &[CategoryId],
        author_id: Option<UserId>,
        author_name: Option<String>,
        other_keywords: Option<String>,
        translated_keywords: Option<String>,
        privacy_level: &[PrivacyLevel],
        page_limit: u32,
        blocked: Option<bool>,
        is_rated: Option<bool>,
        first: JigsToPutFirst,
        // `db::search_language`
        is_english: bool,
    ) -> anyhow::Result<Option<JigSearchResults>> {
        let mut and_filters = algolia::filter::AndFilter { filters: vec![] };

        if let Some(author_id) = author_id {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: TagFilter(HAS_AUTHOR_TAG.to_owned()),
                invert: false,
            }));

            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "author_id".to_owned(),
                    value: author_id.0.to_string(),
                },
                invert: false,
            }))
        }

        if let Some(author_name) = author_name {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "author_name".to_owned(),
                    value: author_name,
                },
                invert: false,
            }))
        }

        // Searcher's language (decision Q5), before `language` moves into the filter.
        let query_languages = content::query_languages(language.as_deref(), query);

        if let Some(language) = language {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "language".to_owned(),
                    value: language,
                },
                invert: false,
            }))
        }

        if let Some(other_keywords) = other_keywords {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "other_keywords".to_owned(),
                    value: other_keywords,
                },
                invert: false,
            }))
        }
        if let Some(translated_keywords) = translated_keywords {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "translated_keywords".to_owned(),
                    value: translated_keywords,
                },
                invert: false,
            }))
        }

        if let Some(blocked) = blocked {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "blocked".to_owned(),
                    value: blocked.to_string(),
                },
                invert: false,
            }))
        }

        if let Some(is_rated) = is_rated {
            match is_rated {
                true => {
                    and_filters.filters.push(Box::new(CommonFilter {
                        filter: TagFilter(HAS_RATING_TAG.to_owned()),
                        invert: false,
                    }));
                }
                false => {
                    and_filters.filters.push(Box::new(CommonFilter {
                        filter: TagFilter(HAS_NO_RATING_TAG.to_owned()),
                        invert: false,
                    }));
                }
            }
        }

        filters_for_privacy(&mut and_filters.filters, privacy_level);
        filters_for_ids_or(&mut and_filters.filters, "age_ranges", age_ranges);
        filters_for_ids_or(&mut and_filters.filters, "affiliations", affiliations);
        filters_for_ids_or(&mut and_filters.filters, "resource_types", resource_types);
        filters_for_ids_or(&mut and_filters.filters, "categories", categories);

        // Niqqud is ignored in both directions (decision Q6): the index holds
        // niqqud-free variants, and the query is sent without niqqud.
        let query = strip_niqqud(query);

        let filters = and_filters.to_string();

        let params = ext::SearchParams {
            query: query.clone(),
            page,
            hits_per_page: Some(page_limit),
            filters: Some(filters).filter(|f| !f.is_empty()),
            optional_filters: first.optional_filters(),
            get_ranking_info: false,
            query_languages,
            // Activity text is searched and snippeted, never retrieved.
            attributes_to_retrieve: vec!["content_modules"],
            // Only the existing fields: tells whether they explain the match.
            attributes_to_highlight: JIG_HIGHLIGHT_ATTRIBUTES.to_vec(),
            // A one-word snippet of the variant fields is enough for their match level.
            attributes_to_snippet: vec![
                "content_text:20",
                "translated_content_text:20",
                "content_he_variants:1",
                "translated_content_he_variants:1",
            ],
            // Algolia doesn't escape snippet text, so it highlights with
            // characters that can't be confused with content; the snippet is
            // escaped and given our tags afterwards (`content::render_snippet`).
            highlight_pre_tag: content::QUERY_PRE_TAG,
            highlight_post_tag: content::QUERY_POST_TAG,
            snippet_ellipsis_text: "…",
            ..Default::default()
        };

        let in_english = if is_english {
            let params = ext::SearchParams {
                restrict_searchable_attributes: ENGLISH_JIG_ATTRIBUTES.to_vec(),
                ..params.clone()
            };
            self.search_english(&self.jig_index, &params).await
        } else {
            None
        };
        let answer = match in_english {
            Some(found) => Ok(found),
            None => {
                self.ext
                    .search(&self.jig_index, &params)
                    .instrument(tracing::info_span!("perform algolia search"))
                    .await
            }
        };

        let results: ext::SearchResponse<content::JigHit> = match answer {
            Ok(results) => results,
            Err(error) => {
                // Safety net: if the extended request is rejected, search the
                // way we did before (no snippets) rather than failing.
                log::error!(
                    "extended jig search failed, falling back to a plain search: {:?}",
                    error
                );
                let results: SearchResponse = self
                    .inner
                    .search(
                        &self.jig_index,
                        SearchQuery::<'_, String, AndFilter> {
                            query: Some(&query),
                            page,
                            get_ranking_info: true,
                            filters: Some(and_filters),
                            optional_filters: None,
                            hits_per_page: Some(page_limit as u16),
                            sum_or_filters_scores: false,
                        },
                    )
                    .await?;

                return Ok(Some(JigSearchResults {
                    ids: results
                        .hits
                        .into_iter()
                        .map(|hit| hit.object_id.parse())
                        .collect::<Result<Vec<_>, _>>()?,
                    pages: results.page_count.try_into()?,
                    total_hits: results.hit_count as u64,
                    matches: HashMap::new(),
                }));
            }
        };

        let mut ids = Vec::with_capacity(results.hits.len());
        let mut matches = HashMap::new();

        for hit in results.hits {
            let id: JigId = hit.object_id.parse()?;
            if let Some(found) = content::select_match(&hit, &query) {
                matches.insert(id, found);
            }
            ids.push(id);
        }

        Ok(Some(JigSearchResults {
            ids,
            pages: results.page_count,
            total_hits: results.hit_count,
            matches,
        }))
    }

    #[instrument(skip_all)]
    pub async fn search_resource(
        &self,
        query: &str,
        page: Option<u32>,
        language: Option<String>,
        age_ranges: &[AgeRangeId],
        affiliations: &[AffiliationId],
        resource_types: &[ResourceTypeId],
        categories: &[CategoryId],
        author_id: Option<UserId>,
        author_name: Option<String>,
        other_keywords: Option<String>,
        translated_keywords: Option<String>,
        privacy_level: &[PrivacyLevel],
        page_limit: u32,
        blocked: Option<bool>,
        is_rated: Option<bool>,
    ) -> anyhow::Result<Option<(Vec<ResourceId>, u32, u64)>> {
        let mut and_filters = algolia::filter::AndFilter { filters: vec![] };

        if let Some(author_id) = author_id {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: TagFilter(HAS_AUTHOR_TAG.to_owned()),
                invert: false,
            }));

            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "author_id".to_owned(),
                    value: author_id.0.to_string(),
                },
                invert: false,
            }))
        }

        if let Some(author_name) = author_name {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "author_name".to_owned(),
                    value: author_name,
                },
                invert: false,
            }))
        }

        if let Some(language) = language {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "language".to_owned(),
                    value: language,
                },
                invert: false,
            }))
        }

        if let Some(other_keywords) = other_keywords {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "other_keywords".to_owned(),
                    value: other_keywords,
                },
                invert: false,
            }))
        }
        if let Some(translated_keywords) = translated_keywords {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "translated_keywords".to_owned(),
                    value: translated_keywords,
                },
                invert: false,
            }))
        }

        if let Some(blocked) = blocked {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "blocked".to_owned(),
                    value: blocked.to_string(),
                },
                invert: false,
            }))
        }

        if let Some(is_rated) = is_rated {
            match is_rated {
                true => {
                    and_filters.filters.push(Box::new(CommonFilter {
                        filter: TagFilter(HAS_RATING_TAG.to_owned()),
                        invert: false,
                    }));
                }
                false => {
                    and_filters.filters.push(Box::new(CommonFilter {
                        filter: TagFilter(HAS_NO_RATING_TAG.to_owned()),
                        invert: false,
                    }));
                }
            }
        }

        filters_for_privacy(&mut and_filters.filters, privacy_level);
        filters_for_ids_or(&mut and_filters.filters, "age_ranges", age_ranges);
        filters_for_ids_or(&mut and_filters.filters, "affiliations", affiliations);
        filters_for_ids_or(&mut and_filters.filters, "resource_types", resource_types);
        filters_for_ids_or(&mut and_filters.filters, "categories", categories);

        let results: SearchResponse = self
            .inner
            .search(
                &self.resource_index,
                SearchQuery::<'_, String, AndFilter> {
                    query: Some(query),
                    page,
                    get_ranking_info: true,
                    filters: Some(and_filters),
                    optional_filters: None,
                    hits_per_page: Some(page_limit as u16),
                    sum_or_filters_scores: false,
                },
            )
            .instrument(tracing::info_span!("perform algolia search"))
            .await?;

        let pages = results.page_count.try_into()?;
        let total_hits = results.hit_count as u64;

        let results = results
            .hits
            .into_iter()
            .map(|hit| hit.object_id.parse())
            .collect::<Result<Vec<_>, _>>()?;

        Ok(Some((results, pages, total_hits)))
    }

    #[instrument(skip_all)]
    pub async fn search_playlist(
        &self,
        query: &str,
        page: Option<u32>,
        language: Option<String>,
        age_ranges: &[AgeRangeId],
        affiliations: &[AffiliationId],
        resource_types: &[ResourceTypeId],
        categories: &[CategoryId],
        items: &[JigId],
        author_id: Option<UserId>,
        author_name: Option<String>,
        other_keywords: Option<String>,
        translated_keywords: Option<String>,
        privacy_level: &[PrivacyLevel],
        page_limit: u32,
        is_rated: Option<bool>,
    ) -> anyhow::Result<Option<(Vec<PlaylistId>, u32, u64)>> {
        let mut and_filters = algolia::filter::AndFilter { filters: vec![] };

        if let Some(author_id) = author_id {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: TagFilter(HAS_AUTHOR_TAG.to_owned()),
                invert: false,
            }));

            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "author_id".to_owned(),
                    value: author_id.0.to_string(),
                },
                invert: false,
            }))
        }

        if let Some(author_name) = author_name {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "author_name".to_owned(),
                    value: author_name,
                },
                invert: false,
            }))
        }

        if let Some(language) = language {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "language".to_owned(),
                    value: language,
                },
                invert: false,
            }))
        }

        if let Some(other_keywords) = other_keywords {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "other_keywords".to_owned(),
                    value: other_keywords,
                },
                invert: false,
            }))
        }
        if let Some(translated_keywords) = translated_keywords {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "translated_keywords".to_owned(),
                    value: translated_keywords,
                },
                invert: false,
            }))
        }

        if let Some(is_rated) = is_rated {
            match is_rated {
                true => {
                    and_filters.filters.push(Box::new(CommonFilter {
                        filter: TagFilter(HAS_RATING_TAG.to_owned()),
                        invert: false,
                    }));
                }
                false => {
                    and_filters.filters.push(Box::new(CommonFilter {
                        filter: TagFilter(HAS_NO_RATING_TAG.to_owned()),
                        invert: false,
                    }));
                }
            }
        }

        filters_for_privacy(&mut and_filters.filters, privacy_level);
        filters_for_ids_or(&mut and_filters.filters, "age_ranges", age_ranges);
        filters_for_ids_or(&mut and_filters.filters, "affiliations", affiliations);
        filters_for_ids_or(&mut and_filters.filters, "resource_types", resource_types);
        filters_for_ids_or(&mut and_filters.filters, "categories", categories);
        filters_for_ids_or(&mut and_filters.filters, "items", items);

        let results: SearchResponse = self
            .inner
            .search(
                &self.playlist_index,
                SearchQuery::<'_, String, AndFilter> {
                    query: Some(query),
                    page,
                    get_ranking_info: true,
                    filters: Some(and_filters),
                    optional_filters: None,
                    hits_per_page: Some(page_limit as u16),
                    sum_or_filters_scores: false,
                },
            )
            .instrument(tracing::info_span!("perform algolia search"))
            .await?;

        let pages = results.page_count.try_into()?;
        let total_hits = results.hit_count as u64;

        let results = results
            .hits
            .into_iter()
            .map(|hit| hit.object_id.parse())
            .collect::<Result<Vec<_>, _>>()?;

        Ok(Some((results, pages, total_hits)))
    }

    #[instrument(skip_all)]
    pub async fn search_circle(
        &self,
        query: &str,
        creator_id: Option<UserId>,
        creator_name: Option<String>,
        page_limit: u32,
        page: Option<u32>,
    ) -> anyhow::Result<Option<(Vec<Uuid>, u32, u64)>> {
        let mut and_filters = algolia::filter::AndFilter { filters: vec![] };

        if let Some(creator_id) = creator_id {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "creator_id".to_owned(),
                    value: creator_id.0.to_string(),
                },
                invert: false,
            }))
        }

        if let Some(creator_name) = creator_name {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "creator_name".to_owned(),
                    value: creator_name,
                },
                invert: false,
            }))
        }

        let results: SearchResponse = self
            .inner
            .search(
                &self.circle_index,
                SearchQuery::<'_, String, AndFilter> {
                    query: Some(query),
                    page,
                    get_ranking_info: true,
                    filters: Some(and_filters),
                    optional_filters: None,
                    hits_per_page: Some(page_limit as u16),
                    sum_or_filters_scores: false,
                },
            )
            .instrument(tracing::info_span!("perform algolia search"))
            .await?;

        let pages = results.page_count.try_into()?;
        let total_hits = results.hit_count as u64;

        let results = results
            .hits
            .into_iter()
            .map(|hit| hit.object_id.parse())
            .collect::<Result<Vec<_>, _>>()?;

        Ok(Some((results, pages, total_hits)))
    }

    #[instrument(skip_all)]
    pub async fn search_public_user(
        &self,
        query: &str,
        username: Option<String>,
        name: Option<String>,
        user_id: Option<UserId>,
        languages_spoken: Option<Vec<String>>,
        organization: Option<String>,
        bio: Option<String>,
        persona: Option<Vec<String>>,
        page_limit: u32,
        page: Option<u32>,
    ) -> anyhow::Result<Option<(Vec<Uuid>, u32, u64)>> {
        let mut and_filters = algolia::filter::AndFilter { filters: vec![] };

        // Always filter out blocked users
        and_filters.filters.push(Box::new(CommonFilter {
            filter: FacetFilter {
                facet_name: "blocked".to_owned(),
                value: "false".to_owned(),
            },
            invert: false,
        }));

        if let Some(user_id) = user_id {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "user_id".to_owned(),
                    value: user_id.to_string(),
                },
                invert: false,
            }))
        }

        if let Some(name) = name {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "name".to_owned(),
                    value: name.to_string(),
                },
                invert: false,
            }))
        }

        if let Some(username) = username {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "username".to_owned(),
                    value: username,
                },
                invert: false,
            }))
        }

        if let Some(organization) = organization {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "organization".to_owned(),
                    value: organization,
                },
                invert: false,
            }))
        }

        if let Some(bio) = bio {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "bio".to_owned(),
                    value: bio,
                },
                invert: false,
            }))
        }

        if let Some(languages_spoken) = languages_spoken {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "languages_spoken".to_owned(),
                    value: languages_spoken.into_iter().map(|x| x).collect(),
                },
                invert: false,
            }))
        }

        if let Some(persona) = persona {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "persona".to_owned(),
                    value: persona.into_iter().map(|x| x).collect(),
                },
                invert: false,
            }))
        }

        let results: SearchResponse = self
            .inner
            .search(
                &self.public_user_index,
                SearchQuery::<'_, String, AndFilter> {
                    query: Some(query),
                    page,
                    get_ranking_info: true,
                    filters: Some(and_filters),
                    optional_filters: None,
                    hits_per_page: Some(page_limit as u16),
                    sum_or_filters_scores: false,
                },
            )
            .instrument(tracing::info_span!("perform algolia search"))
            .await?;

        let pages = results.page_count.try_into()?;
        let total_hits = results.hit_count as u64;

        let results = results
            .hits
            .into_iter()
            .map(|hit| hit.object_id.parse())
            .collect::<Result<Vec<_>, _>>()?;

        Ok(Some((results, pages, total_hits)))
    }

    #[instrument(skip_all)]
    pub async fn search_user(
        &self,
        query: &str,
        user_id: Option<UserId>,
        page_limit: u32,
        page: Option<u32>,
        blocked: Option<bool>,
        flagged: Option<bool>,
    ) -> anyhow::Result<Option<(Vec<Uuid>, u32, u64)>> {
        let mut and_filters = algolia::filter::AndFilter { filters: vec![] };

        if let Some(user_id) = user_id {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "user_id".to_owned(),
                    value: user_id.to_string(),
                },
                invert: false,
            }))
        }

        if let Some(blocked) = blocked {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "blocked".to_owned(),
                    value: blocked.to_string(),
                },
                invert: false,
            }));
        }

        if let Some(flagged) = flagged {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "flagged".to_owned(),
                    value: flagged.to_string(),
                },
                invert: false,
            }));
        }

        let results: SearchResponse = self
            .inner
            .search(
                &self.user_index,
                SearchQuery::<'_, String, AndFilter> {
                    query: Some(query),
                    page,
                    get_ranking_info: true,
                    filters: Some(and_filters),
                    optional_filters: None,
                    hits_per_page: Some(page_limit as u16),
                    sum_or_filters_scores: false,
                },
            )
            .instrument(tracing::info_span!("perform algolia search"))
            .await?;

        let pages = results.page_count.try_into()?;
        let total_hits = results.hit_count as u64;

        let results = results
            .hits
            .into_iter()
            .map(|hit| hit.object_id.parse())
            .collect::<Result<Vec<_>, _>>()?;

        Ok(Some((results, pages, total_hits)))
    }

    #[instrument(skip_all)]
    pub async fn search_course(
        &self,
        query: &str,
        page: Option<u32>,
        language: Option<String>,
        resource_types: &[ResourceTypeId],
        categories: &[CategoryId],
        author_id: Option<UserId>,
        author_name: Option<String>,
        other_keywords: Option<String>,
        translated_keywords: Option<String>,
        privacy_level: &[PrivacyLevel],
        page_limit: u32,
        blocked: Option<bool>,
    ) -> anyhow::Result<Option<(Vec<Uuid>, u32, u64)>> {
        let mut and_filters = algolia::filter::AndFilter { filters: vec![] };

        if let Some(author_id) = author_id {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: TagFilter(HAS_AUTHOR_TAG.to_owned()),
                invert: false,
            }));

            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "author_id".to_owned(),
                    value: author_id.0.to_string(),
                },
                invert: false,
            }))
        }

        if let Some(author_name) = author_name {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "author_name".to_owned(),
                    value: author_name,
                },
                invert: false,
            }))
        }

        if let Some(language) = language {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "language".to_owned(),
                    value: language,
                },
                invert: false,
            }))
        }

        if let Some(other_keywords) = other_keywords {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "other_keywords".to_owned(),
                    value: other_keywords,
                },
                invert: false,
            }))
        }
        if let Some(translated_keywords) = translated_keywords {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "translated_keywords".to_owned(),
                    value: translated_keywords,
                },
                invert: false,
            }))
        }

        if let Some(blocked) = blocked {
            and_filters.filters.push(Box::new(CommonFilter {
                filter: FacetFilter {
                    facet_name: "blocked".to_owned(),
                    value: blocked.to_string(),
                },
                invert: false,
            }))
        }

        filters_for_privacy(&mut and_filters.filters, privacy_level);
        filters_for_ids_or(&mut and_filters.filters, "resource_types", resource_types);
        filters_for_ids_or(&mut and_filters.filters, "categories", categories);

        let results: SearchResponse = self
            .inner
            .search(
                &self.course_index,
                SearchQuery::<'_, String, AndFilter> {
                    query: Some(query),
                    page,
                    get_ranking_info: true,
                    filters: Some(and_filters),
                    optional_filters: None,
                    hits_per_page: Some(page_limit as u16),
                    sum_or_filters_scores: false,
                },
            )
            .instrument(tracing::info_span!("perform algolia search"))
            .await?;

        let pages = results.page_count.try_into()?;
        let total_hits = results.hit_count as u64;

        let results = results
            .hits
            .into_iter()
            .map(|hit| hit.object_id.parse())
            .collect::<Result<Vec<_>, _>>()?;

        Ok(Some((results, pages, total_hits)))
    }

    pub fn application_id(&self) -> &str {
        &self.application_id
    }

    pub fn jig_index(&self) -> &str {
        &self.jig_index
    }

    pub fn search_key(&self) -> &str {
        &self.search_key
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn english_texts_leaves_the_other_languages_out() {
        let name = HashMap::from([("sv".to_owned(), "monster".to_owned())]);
        let description = HashMap::from([
            ("sv".to_owned(), "monster".to_owned()),
            ("en".to_owned(), "pattern".to_owned()),
        ]);
        assert_eq!(english_texts(&name, &description), ["pattern"]);
    }

    #[test]
    fn exact_names_come_before_own_jigs() {
        let first = JigsToPutFirst {
            same_name: vec![JigId(Uuid::nil())],
            searcher: Some(UserId(Uuid::nil())),
        };
        assert_eq!(
            first.optional_filters(),
            [
                "objectID:00000000-0000-0000-0000-000000000000<score=2>",
                "author_id:00000000-0000-0000-0000-000000000000<score=1>",
            ]
        );
    }
}
