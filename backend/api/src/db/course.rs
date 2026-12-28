use crate::translate::translate_text;
use anyhow::Context;
use serde_json::value::Value;
use shared::domain::course::{CourseAdminData, CourseRating, CourseUpdateAdminDataRequest};
use shared::domain::{
    additional_resource::{AdditionalResource, AdditionalResourceId as AddId, ResourceContent},
    asset::{DraftOrLive, PrivacyLevel},
    category::CategoryId,
    course::{
        unit::{CourseUnit, CourseUnitId, CourseUnitValue},
        CourseData, CourseId, CourseResponse, OrderBy,
    },
    meta::ResourceTypeId as TypeId,
    module::{LiteModule, ModuleId, ModuleKind, StableModuleId},
    user::{UserId, UserScope},
};
use sqlx::{types::Json, PgConnection, PgPool};
use std::collections::HashMap;
use tracing::{instrument, Instrument};
use uuid::Uuid;

use crate::error;

pub(crate) mod additional_resource;
pub(crate) mod module;
pub(crate) mod unit;

pub async fn create(
    pool: &PgPool,
    display_name: &str,
    categories: &[CategoryId],
    creator_id: UserId,
    language: &str,
    description: &str,
) -> Result<CourseId, CreateCourseError> {
    let mut txn = pool.begin().await?;

    let draft_id = create_course_data(
        &mut txn,
        display_name,
        categories,
        language,
        description,
        DraftOrLive::Draft,
    )
    .await?;

    let live_id = create_course_data(
        &mut txn,
        display_name,
        categories,
        language,
        description,
        DraftOrLive::Live,
    )
    .await?;

    let course = sqlx::query!(
        //language=SQL
        r#"insert into course (creator_id, author_id, live_id, draft_id) values ($1, $1, $2, $3) returning id"#,
        creator_id.0,
        live_id,
        draft_id,
    )
    .fetch_one(&mut *txn)
    .await?;

    txn.commit().await?;

    Ok(CourseId(course.id))
}

pub async fn create_course_data(
    txn: &mut PgConnection,
    display_name: &str,
    categories: &[CategoryId],
    language: &str,
    description: &str,
    draft_or_live: DraftOrLive,
) -> Result<Uuid, CreateCourseError> {
    log::warn!("description: {}", description);

    let course_data = sqlx::query!(
        // language=SQL
        r#"
insert into course_data
   (display_name, language, description, draft_or_live)
values ($1, $2, $3, $4)
returning id
"#,
        display_name,
        language,
        description,
        draft_or_live as i16,
    )
    .fetch_one(&mut *txn)
    .await?;

    super::recycle_metadata(&mut *txn, "course_data", course_data.id, categories).await?;

    Ok(course_data.id)
}

pub enum CreateCourseError {
    Sqlx(sqlx::Error),
    InternalServerError(anyhow::Error),
}

impl From<sqlx::Error> for CreateCourseError {
    fn from(e: sqlx::Error) -> Self {
        Self::Sqlx(e)
    }
}

impl From<anyhow::Error> for CreateCourseError {
    fn from(e: anyhow::Error) -> Self {
        Self::InternalServerError(e)
    }
}

pub async fn get_one(
    pool: &PgPool,
    id: CourseId,
    draft_or_live: DraftOrLive,
) -> anyhow::Result<Option<CourseResponse>> {
    let res = sqlx::query!( //language=SQL
        r#"
with cte as (
    select id      as "course_id",
           creator_id,
           author_id,
           likes,
           plays,
           live_up_to_date,
           case
               when $2 = 0 then course.draft_id
               when $2 = 1 then course.live_id
               end as "draft_or_live_id",
           published_at,
           rating,
           blocked,
           curated,
           is_premium,
           requires_signature
    from course
    left join course_admin_data "admin" on admin.course_id = course.id
    where id = $1
)
select cte.course_id                                          as "course_id: CourseId",
       display_name,
       creator_id                                             as "creator_id?: UserId",
       author_id                                              as "author_id?: UserId",
       (select given_name || ' '::text || family_name
        from user_profile
        where user_profile.user_id = author_id)            as "author_name",
       published_at,
       updated_at,
       privacy_level                                       as "privacy_level!: PrivacyLevel",
       language,
       description,
       translated_description                              as "translated_description!: Json<HashMap<String, String>>",
       likes,
       plays,
       live_up_to_date,
       other_keywords,
       translated_keywords,
       duration,
       rating                                               as "rating?: CourseRating",
       blocked                                              as "blocked!",
       curated                                              as "curated!",
       is_premium                                           as "premium!",
       requires_signature as "requires_signature!",
       (
            select row(course_data_module.id, course_data_module.stable_id, kind, is_complete)
            from course_data_module
            where course_data_id = cte.draft_or_live_id and "index" = 0
            order by "index"
        )                                                   as "cover?: (ModuleId, StableModuleId, ModuleKind, bool)",
       array(select row (category_id)
             from course_data_category
             where course_data_id = cte.draft_or_live_id)     as "categories!: Vec<(CategoryId,)>",
       array(
             select row (pddr.id, pddr.display_name, resource_type_id, resource_content)
             from course_data_resource "pddr"
             where pddr.course_data_id = cte.draft_or_live_id
       )                                                    as "additional_resource!: Vec<(AddId, String, TypeId, Value)>",
       array(
            select row(pddu.unit_id, pddu.display_name, pddu.description, pddu.value)
            from course_data_unit "pddu"
            where pddu.course_data_id = course_data.id
            order by "index"
    )                                                     as "units!: Vec<(CourseUnitId, String, String, Value)>"
from course_data
         inner join cte on cte.draft_or_live_id = course_data.id
"#,
        id.0,
        draft_or_live as i16,
    )
        .fetch_optional(pool).await?;

    let course = res.map(|row| CourseResponse {
        id: row.course_id,
        published_at: row.published_at,
        creator_id: row.creator_id,
        author_id: row.author_id,
        author_name: row.author_name,
        likes: row.likes,
        plays: row.plays,
        live_up_to_date: row.live_up_to_date,
        course_data: CourseData {
            draft_or_live,
            display_name: row.display_name,
            language: row.language,
            categories: row.categories.into_iter().map(|(it,)| it).collect(),
            last_edited: row.updated_at,
            description: row.description,
            duration: row.duration.map(|x| x as u32),
            cover: row
                .cover
                .map(|(id, stable_id, kind, is_complete)| LiteModule {
                    id,
                    stable_id,
                    kind,
                    is_complete,
                }),
            additional_resources: row
                .additional_resource
                .into_iter()
                .map(
                    |(id, display_name, resource_type_id, resource_content)| AdditionalResource {
                        id,
                        display_name,
                        resource_type_id,
                        resource_content: serde_json::from_value::<ResourceContent>(
                            resource_content,
                        )
                        .unwrap(),
                    },
                )
                .collect(),
            privacy_level: row.privacy_level,
            other_keywords: row.other_keywords,
            translated_keywords: row.translated_keywords,
            translated_description: row.translated_description.0,
            units: row
                .units
                .into_iter()
                .map(|(id, display_name, description, value)| CourseUnit {
                    id,
                    display_name,
                    description,
                    value: serde_json::from_value::<CourseUnitValue>(value).unwrap(),
                })
                .collect(),
        },
        admin_data: CourseAdminData {
            rating: row.rating,
            blocked: row.blocked,
            curated: row.curated,
            premium: row.premium,
            requires_signature: row.requires_signature,
        },
        share_url: String::new(),
        student_share_url: String::new(),
    });

    Ok(course)
}

pub async fn get_by_ids(
    db: &PgPool,
    ids: &[Uuid],
    draft_or_live: DraftOrLive,
) -> sqlx::Result<Vec<CourseResponse>> {
    let mut txn = db.begin().await?;

    let course = sqlx::query!(
        //language=SQL
        r#"
select course.id                               as "id!: CourseId",
       creator_id                               as "creator_id?: UserId",
       author_id                                as "author_id?: UserId",
       (select given_name || ' '::text || family_name
        from user_profile
        where user_profile.user_id = author_id) as "author_name",
       live_id                                  as "live_id!",
       draft_id                                 as "draft_id!",
       published_at,
       likes                                    as "likes!",
       plays                                    as "plays!",
       live_up_to_date                          as "live_up_to_date!",
       rating                                   as "rating?: CourseRating",
       blocked                                  as "blocked!",
       curated                                  as "curated!",
       is_premium                               as "premium!",
       requires_signature as "requires_signature!"
from course
inner join unnest($1::uuid[])
    with ordinality t(id, ord) using (id)
inner join course_admin_data "admin" on admin.course_id = course.id
order by ord asc
    "#,
        ids,
    )
    .fetch_all(&mut *txn)
    .await?;

    let course_data_ids: Vec<Uuid> = match draft_or_live {
        DraftOrLive::Draft => course.iter().map(|it| it.draft_id).collect(),
        DraftOrLive::Live => course.iter().map(|it| it.live_id).collect(),
    };

    let course_data = sqlx::query!(
        //language=SQL
        r#"
select  id,
        display_name                                       as "display_name!",
        updated_at,
        privacy_level                                      as "privacy_level!: PrivacyLevel",
        language                                           as "language!",
        description                                         as "description!",
        translated_description                              as "translated_description!: Json<HashMap<String, String>>",
        duration                                           as "duration",
        other_keywords                             as "other_keywords!",
        translated_keywords                        as "translated_keywords!",
        (
            select row(course_data_module.id, course_data_module.stable_id, kind, is_complete)
            from course_data_module
            where course_data_id = course_data.id and "index" = 0
            order by "index"
        )                                                   as "cover?: (ModuleId, StableModuleId, ModuleKind, bool)",
        array(select row (category_id)
            from course_data_category
            where course_data_id = course_data.id)     as "categories!: Vec<(CategoryId,)>",
        array(
            select row (pddr.id, pddr.display_name, resource_type_id, resource_content)
            from course_data_resource "pddr"
            where pddr.course_data_id = course_data.id
        )                                                    as "additional_resource!: Vec<(AddId, String, TypeId, Value)>",
        array(
            select row(pddu.unit_id, pddu.display_name, pddu.description, pddu.value)
            from course_data_unit "pddu"
            where pddu.course_data_id = course_data.id
            order by "index"
        )                                                     as "units!: Vec<(CourseUnitId, String, String, Value)>"
from course_data
inner join unnest($1::uuid[])
    with ordinality t(id, ord) using (id)
order by ord asc
"#,
        &course_data_ids
    )
        .fetch_all(&mut *txn)
        .await?;

    let v = course
        .into_iter()
        .zip(course_data.into_iter())
        .map(|(course_row, course_data_row)| CourseResponse {
            id: course_row.id,
            published_at: course_row.published_at,
            creator_id: course_row.creator_id,
            author_id: course_row.author_id,
            author_name: course_row.author_name,
            likes: course_row.likes,
            plays: course_row.plays,
            live_up_to_date: course_row.live_up_to_date,
            course_data: CourseData {
                draft_or_live,
                display_name: course_data_row.display_name,
                language: course_data_row.language,
                duration: course_data_row.duration.map(|x| x as u32),
                cover: course_data_row
                    .cover
                    .map(|(id, stable_id, kind, is_complete)| LiteModule {
                        id,
                        stable_id,
                        kind,
                        is_complete,
                    }),
                categories: course_data_row
                    .categories
                    .into_iter()
                    .map(|(it,)| it)
                    .collect(),
                last_edited: course_data_row.updated_at,
                description: course_data_row.description,
                additional_resources: course_data_row
                    .additional_resource
                    .into_iter()
                    .map(|(id, display_name, resource_type_id, resource_content)| {
                        AdditionalResource {
                            id,
                            display_name,
                            resource_type_id,
                            resource_content: serde_json::from_value::<ResourceContent>(
                                resource_content,
                            )
                            .unwrap(),
                        }
                    })
                    .collect(),
                privacy_level: course_data_row.privacy_level,
                other_keywords: course_data_row.other_keywords,
                translated_keywords: course_data_row.translated_keywords,
                translated_description: course_data_row.translated_description.0,
                units: course_data_row
                    .units
                    .into_iter()
                    .map(|(id, display_name, description, value)| CourseUnit {
                        id,
                        display_name,
                        description,
                        value: serde_json::from_value::<CourseUnitValue>(value).unwrap(),
                    })
                    .collect(),
            },
            admin_data: CourseAdminData {
                rating: course_row.rating,
                blocked: course_row.blocked,
                curated: course_row.curated,
                premium: course_row.premium,
                requires_signature: course_row.requires_signature,
            },
            share_url: String::new(),
            student_share_url: String::new(),
        })
        .collect();

    txn.rollback().await?;

    Ok(v)
}

#[instrument(skip(db))]
pub async fn browse(
    db: &sqlx::Pool<sqlx::Postgres>,
    author_id: Option<UserId>,
    draft_or_live: Option<DraftOrLive>,
    is_published: Option<bool>,
    privacy_level: Vec<PrivacyLevel>,
    blocked: Option<bool>,
    page: i32,
    page_limit: u32,
    resource_types: Vec<Uuid>,
    order_by: Option<OrderBy>,
) -> sqlx::Result<Vec<CourseResponse>> {
    let mut txn = db.begin().await?;

    let privacy_level: Vec<i16> = privacy_level.iter().map(|x| *x as i16).collect();

    let course_data = sqlx::query!(
    //language=SQL
    r#"
with cte as (
    select (array_agg(pdd.id))[1]
    from course_data "pdd"
          left join course on (draft_id = pdd.id or (live_id = pdd.id and pdd.last_synced_at is not null and published_at is not null))
          left join course_admin_data "admin" on admin.course_id = course.id
          left join course_data_resource "resource" on pdd.id = resource.course_data_id
    where (author_id = $1 or $1 is null)
        and (pdd.draft_or_live = $2 or $2 is null)
        and (blocked = $8 or $8 is null)
        and ((published_at is not null) = $9 or $9 is null)
        and (pdd.privacy_level = any($3) or $3 = array[]::smallint[])
        and (resource.resource_type_id = any($4) or $4 = array[]::uuid[])
    group by coalesce(updated_at, created_at), plays
        order by case when $7 = 0 then plays
        else extract(epoch from coalesce(updated_at, created_at))
    end desc
),
cte1 as (
    select * from unnest(array(select cte.array_agg from cte)) with ordinality t(id
   , ord) order by ord
)
select course.id                                                                as "course_id: CourseId",
    privacy_level                                                               as "privacy_level: PrivacyLevel",
    creator_id                                                                  as "creator_id?: UserId",
    author_id                                                                   as "author_id?: UserId",
    (select given_name || ' '::text || family_name
     from user_profile
     where user_profile.user_id = author_id)                                     as "author_name",
    published_at,
    likes,
    plays,
    duration,
    live_up_to_date,
    display_name                                                                  as "display_name!",
    updated_at,
    language                                                                      as "language!",
    description                                                                   as "description!",
    translated_description                                                        as "translated_description!: Json<HashMap<String,String>>",
    draft_or_live                                                                 as "draft_or_live!: DraftOrLive",
    other_keywords                                                                as "other_keywords!",
    translated_keywords                                                           as "translated_keywords!",
    rating                                     as "rating?: CourseRating",
    blocked                                    as "blocked!",
    curated                                    as "curated!",
    is_premium                                 as "premium!",
    requires_signature as "requires_signature!",
    (
        select row(course_data_module.id, course_data_module.stable_id, kind, is_complete)
        from course_data_module
        where course_data_id = course_data.id and "index" = 0
        order by "index"
    )                                                   as "cover?: (ModuleId, StableModuleId, ModuleKind, bool)",
    array(select row (category_id)
            from course_data_category
            where course_data_id = course_data.id)     as "categories!: Vec<(CategoryId,)>",
    array(select row (id, display_name, resource_type_id, resource_content)
                from course_data_resource
                where course_data_id = course_data.id
          )                                          as "additional_resource!: Vec<(AddId, String, TypeId, Value)>",
    array(
            select row(pddu.unit_id, pddu.display_name, pddu.description, pddu.value)
            from course_data_unit "pddu"
            where pddu.course_data_id = course_data.id
            order by "index"
    )                                                     as "units!: Vec<(CourseUnitId, String, String, Value)>"
from cte1
inner join course_data on cte1.id = course_data.id
inner join course on (
    course_data.id = course.draft_id
    or (
        course_data.id = course.live_id
        and last_synced_at is not null
        and course.published_at is not null
    )
)
left join course_admin_data "admin" on admin.course_id = course.id
where ord > (1 * $5 * $6)
order by ord asc
limit $6
"#,
    author_id.map(|it| it.0),
    draft_or_live.map(|it| it as i16),
    &privacy_level[..],
    &resource_types[..],
    page,
    page_limit as i32,
    order_by.map(|it| it as i32),
    blocked,
        is_published,
    )
    .fetch_all(&mut *txn)
    .instrument(tracing::info_span!("query course_data"))
    .await?;

    let v: Vec<_> = course_data
        .into_iter()
        .map(|course_data_row| CourseResponse {
            id: course_data_row.course_id,
            published_at: course_data_row.published_at,
            creator_id: course_data_row.creator_id,
            author_id: course_data_row.author_id,
            author_name: course_data_row.author_name,
            likes: course_data_row.likes,
            plays: course_data_row.plays,
            live_up_to_date: course_data_row.live_up_to_date,
            course_data: CourseData {
                draft_or_live: course_data_row.draft_or_live,
                display_name: course_data_row.display_name,
                language: course_data_row.language,
                cover: course_data_row
                    .cover
                    .map(|(id, stable_id, kind, is_complete)| LiteModule {
                        id,
                        stable_id,
                        kind,
                        is_complete,
                    }),
                categories: course_data_row
                    .categories
                    .into_iter()
                    .map(|(it,)| it)
                    .collect(),
                last_edited: course_data_row.updated_at,
                description: course_data_row.description,
                duration: course_data_row.duration.map(|x| x as u32),
                additional_resources: course_data_row
                    .additional_resource
                    .into_iter()
                    .map(|(id, display_name, resource_type_id, resource_content)| {
                        AdditionalResource {
                            id,
                            display_name,
                            resource_type_id,
                            resource_content: serde_json::from_value::<ResourceContent>(
                                resource_content,
                            )
                            .unwrap(),
                        }
                    })
                    .collect(),
                privacy_level: course_data_row.privacy_level,
                other_keywords: course_data_row.other_keywords,
                translated_keywords: course_data_row.translated_keywords,
                translated_description: course_data_row.translated_description.0,
                units: course_data_row
                    .units
                    .into_iter()
                    .map(|(id, display_name, description, value)| CourseUnit {
                        id,
                        display_name,
                        description,
                        value: serde_json::from_value::<CourseUnitValue>(value).unwrap(),
                    })
                    .collect(),
            },
            admin_data: CourseAdminData {
                rating: course_data_row.rating,
                blocked: course_data_row.blocked,
                curated: course_data_row.curated,
                premium: course_data_row.premium,
                requires_signature: course_data_row.requires_signature,
            },
            share_url: String::new(),
            student_share_url: String::new(),
        })
        .collect();

    txn.rollback().await?;

    Ok(v)
}

pub async fn update_draft(
    pool: &PgPool,
    api_key: &Option<String>,
    id: CourseId,
    display_name: Option<&str>,
    categories: Option<&[CategoryId]>,
    language: Option<&str>,
    description: Option<&str>,
    duration: Option<u32>,
    privacy_level: Option<PrivacyLevel>,
    other_keywords: Option<String>,
) -> Result<(), error::UpdateWithMetadata> {
    let mut txn = pool.begin().await?;

    let draft_id = sqlx::query!(
        //language=SQL
        r#"
select draft_id from course join course_data on course.draft_id = course_data.id where course.id = $1 for update
"#,
        id.0
    )
    .fetch_optional(&mut *txn)
    .await?
    .ok_or(error::UpdateWithMetadata::ResourceNotFound)?
    .draft_id;

    if let Some(privacy_level) = privacy_level {
        sqlx::query!(
            //language=SQL
            r#"
update course_data
set privacy_level = coalesce($2, privacy_level),
    updated_at = now()
where id = $1
  and $2 is distinct from privacy_level
    "#,
            draft_id,
            privacy_level as i16,
        )
        .execute(&mut *txn)
        .await?;
    }

    if let Some(description) = description {
        sqlx::query!(
            r#"
update course_data
set description = $2,
    updated_at = now()
where id = $1 and $2 is distinct from description"#,
            draft_id,
            description,
        )
        .execute(&mut *txn)
        .await?;
    }

    if let Some(duration) = duration {
        // A duration of 0 takes it away.
        sqlx::query!(
            r#"
update course_data
set duration = nullif($2::bigint, 0),
    updated_at = now()
where id = $1 and nullif($2::bigint, 0) is distinct from duration"#,
            draft_id,
            i64::from(duration),
        )
        .execute(&mut *txn)
        .await?;
    }

    if let Some(other_keywords) = other_keywords {
        let translate_text = match &api_key {
            Some(key) => translate_text(&other_keywords, "he", "en", key)
                .await
                .context("could not translate text")?,
            None => None,
        };

        sqlx::query!(
            r#"
update course_data
set other_keywords = $2,
    translated_keywords = (case when ($3::text is not null) then $3::text else (translated_keywords) end),
    updated_at = now()
where id = $1 and $2 is distinct from other_keywords"#,
            draft_id,
            other_keywords,
            translate_text
        )
        .execute(&mut *txn)
        .await?;
    }

    if let Some(display_name) = display_name {
        sqlx::query!(
            r#"
update course_data
set display_name = $2,
    updated_at = now()
where id = $1 and $2 is distinct from display_name"#,
            draft_id,
            display_name,
        )
        .execute(&mut *txn)
        .await?;
    }

    // update trivial, not null fields
    sqlx::query!(
        //language=SQL
        r#"
update course_data
set language         = coalesce($2, language),
    updated_at = now()
where id = $1
  and ($2::text is not null and $2 is distinct from language)
"#,
        draft_id,
        language,
    )
    .execute(&mut *txn)
    .await?;

    if let Some(categories) = categories {
        super::recycle_metadata(&mut txn, "course_data", draft_id, categories)
            .await
            .map_err(super::meta::handle_metadata_err)?;
    }

    txn.commit().await?;

    Ok(())
}

pub async fn delete(pool: &PgPool, id: CourseId) -> Result<(), error::Delete> {
    let mut txn = pool.begin().await?;

    let (draft_id, live_id) = get_draft_and_live_ids(&mut txn, id)
        .await
        .ok_or(error::Delete::ResourceNotFound)?;

    sqlx::query!(
        //language=SQL
        r#"
        update user_asset_data 
        set course_count = course_count - 1,
        total_asset_count = total_asset_count - 1
        from course
        where author_id = user_id and
              published_at is not null and 
              id = $1"#,
        id.0
    )
    .execute(&mut *txn)
    .await?;

    sqlx::query!(
        //language=SQL
        r#"
with del_data as (
    delete from course_data
        where id is not distinct from $1 or id is not distinct from $2)
delete
from course
where id is not distinct from $3

"#,
        draft_id,
        live_id,
        id.0,
    )
    .execute(&mut *txn)
    .await?;

    txn.commit().await?;

    Ok(())
}

// `None` here means do not filter.
#[instrument(skip(db))]
pub async fn filtered_count(
    db: &PgPool,
    privacy_level: Vec<PrivacyLevel>,
    blocked: Option<bool>,
    author_id: Option<UserId>,
    draft_or_live: Option<DraftOrLive>,
    is_published: Option<bool>,
    resource_types: Vec<Uuid>,
) -> sqlx::Result<(u64, u64)> {
    let privacy_level: Vec<i16> = privacy_level.iter().map(|x| *x as i16).collect();

    let course_data = sqlx::query!(
        //language=SQL
        r#"
        with cte as (
            select (array_agg(pdd.id))[1]
            from course_data "pdd"
                  inner join course on (draft_id = pdd.id or (live_id = pdd.id and pdd.last_synced_at is not null and published_at is not null))
                  left join course_admin_data "admin" on admin.course_id = course.id
                  left join course_data_resource "resource" on pdd.id = resource.course_data_id
            where (author_id = $1 or $1 is null)
                and (pdd.draft_or_live = $2 or $2 is null)
                and (blocked = $5 or $5 is null)
                and ((published_at is not null) = $6 or $6 is null)
                and (pdd.privacy_level = any($3) or $3 = array[]::smallint[])
                and (resource.resource_type_id = any($4) or $4 = array[]::uuid[])
            group by coalesce(updated_at, created_at)
        )
        select count(*) as "count!" from unnest(array(select cte.array_agg from cte)) with ordinality t(id, ord)
    "#,
        author_id.map(|it| it.0),
        draft_or_live.map(|it| it as i16),
        &privacy_level[..],
        &resource_types[..],
        blocked,
        is_published,
    )
    .fetch_one(db)
    .await?;

    let course = sqlx::query!(
        //language=SQL
        r#"
        with cte as (
            select (array_agg(course.id))[1]
            from course_data "cd"
                  inner join course on (draft_id = cd.id or (live_id = cd.id and cd.last_synced_at is not null and published_at is not null))
                  left join course_admin_data "admin" on admin.course_id = course.id
                  left join course_data_resource "resource" on cd.id = resource.course_data_id
            where (author_id = $1 or $1 is null)
                and (cd.draft_or_live = $2 or $2 is null)
                and (blocked = $5 or $5 is null)
                and ((published_at is not null) = $6 or $6 is null)
                and (cd.privacy_level = any($3) or $3 = array[]::smallint[])
                and (resource.resource_type_id = any($4) or $4 = array[]::uuid[])
            group by coalesce(updated_at, created_at)
        )
        select count(*) as "count!" from unnest(array(select cte.array_agg from cte)) with ordinality t(id, ord)
"#,
        author_id.map(|it| it.0),
        draft_or_live.map(|it| it as i16),
        &privacy_level[..],
        &resource_types[..],
        blocked,
        is_published,
    )
    .fetch_one(db)
    .await?;

    Ok((course.count as u64, course_data.count as u64))
}

pub async fn get_draft_and_live_ids(
    txn: &mut PgConnection,
    course_id: CourseId,
) -> Option<(Uuid, Uuid)> {
    sqlx::query!(
        //language=SQL
        r#"
select draft_id, live_id from course where id = $1
"#,
        course_id.0,
    )
    .fetch_optional(&mut *txn)
    .await
    .ok()?
    .map(|it| (it.draft_id, it.live_id))
}

/// Clones a copy of the course data and unitss
pub async fn clone_data(
    txn: &mut PgConnection,
    from_data_id: &Uuid,
    draft_or_live: DraftOrLive,
) -> Result<Uuid, error::CloneDraft> {
    let new_id = sqlx::query!(
        //language=SQL
        r#"
insert into course_data
(display_name, created_at, updated_at, language, last_synced_at, description, duration, privacy_level, other_keywords, translated_keywords, translated_description)
select display_name,
       created_at,
       updated_at,
       language,
       last_synced_at,
       description,
       duration,
       privacy_level,
       other_keywords,
       translated_keywords,
       translated_description::jsonb
from course_data
where id = $1
returning id
        "#,
        from_data_id,
    )
    .fetch_one(&mut *txn)
    .await?
    .id;

    update_draft_or_live(txn, new_id, draft_or_live).await?;

    sqlx::query!(
        //language=SQL
        r#"
 insert into course_data_module ("index", course_data_id, kind, is_complete, contents)
 select "index", $2 as "course_id", kind, is_complete, contents
 from course_data_module
 where course_data_id = $1
            "#,
        from_data_id,
        new_id,
    )
    .execute(&mut *txn)
    .await?;

    sqlx::query!(
        //language=SQL
        r#"
insert into course_data_resource(course_data_id, resource_type_id, display_name, resource_content)
select $2, resource_type_id, display_name, resource_content
from course_data_resource
where course_data_id = $1
        "#,
        from_data_id,
        new_id,
    )
    .execute(&mut *txn)
    .await?;

    sqlx::query!(
        //language=SQL
        r#"
insert into course_data_category(course_data_id, category_id)
select $2, category_id
from course_data_category
where course_data_id = $1
        "#,
        from_data_id,
        new_id,
    )
    .execute(&mut *txn)
    .await?;

    sqlx::query!(
        //language=SQL
        r#"
    insert into course_data_unit(course_data_id, display_name, description, index, value)
    select $2, display_name, description, index, value
    from course_data_unit
    where course_data_id = $1
            "#,
        from_data_id,
        new_id,
    )
    .execute(&mut *txn)
    .await?;

    Ok(new_id)
}

pub async fn clone_course(
    db: &PgPool,
    parent: CourseId,
    user_id: UserId,
) -> Result<CourseId, error::CloneDraft> {
    let mut txn = db.begin().await?;

    let (draft_id, live_id) = get_draft_and_live_ids(&mut *txn, parent)
        .await
        .ok_or(error::CloneDraft::ResourceNotFound)?;

    let new_draft_id = clone_data(&mut txn, &draft_id, DraftOrLive::Draft).await?;
    update_timestamps(&mut txn, new_draft_id).await?;

    let new_live_id = clone_data(&mut txn, &live_id, DraftOrLive::Live).await?;
    update_timestamps(&mut txn, new_live_id).await?;

    let new_course = sqlx::query!(
        //language=SQL
        r#"
insert into course(creator_id, author_id, parents, live_id, draft_id)
select creator_id, $2, array_append(parents, $1), $3, $4
from course
where id = $1
returning id as "id!: CourseId"
"#,
        parent.0,
        user_id.0,
        new_live_id,
        new_draft_id,
    )
    .fetch_one(&mut *txn)
    .await?;

    txn.commit().await?;

    Ok(new_course.id)
}

pub async fn update_timestamps(
    txn: &mut PgConnection,
    data_id: Uuid,
) -> Result<(), error::CloneDraft> {
    sqlx::query!(
        //language=SQL
        r#"
update course_data
set created_at = now()
where id = $1
"#,
        data_id,
    )
    .execute(&mut *txn)
    .await?;

    sqlx::query!(
        //language=SQL
        r#"
update course_data
set updated_at = null
where id = $1
"#,
        data_id,
    )
    .execute(&mut *txn)
    .await?;

    Ok(())
}

pub async fn authz(
    db: &PgPool,
    user_id: UserId,
    course_id: Option<CourseId>,
) -> Result<(), error::Auth> {
    let authed = match course_id {
        None => {
            sqlx::query!(
                r#"
select exists(select 1 from user_scope where user_id = $1 and scope = any($2)) as "authed!"
"#,
                user_id.0,
                &[
                    UserScope::Admin as i16,
                    UserScope::AdminAsset as i16,
                    UserScope::ManageSelfAsset as i16,
                ][..],
            )
            .fetch_one(db)
            .await?
            .authed
        }
        Some(id) => {
            sqlx::query!(
                //language=SQL
                r#"
select exists (
    select 1 from user_scope where user_id = $1 and scope = any($2)
) or (
    exists (select 1 from user_scope where user_id = $1 and scope = $3) and
    not exists (select 1 from course where course.id = $4 and course.author_id <> $1)
) as "authed!"
"#,
                user_id.0,
                &[UserScope::Admin as i16, UserScope::AdminAsset as i16,][..],
                UserScope::ManageSelfAsset as i16,
                id.0
            )
            .fetch_one(db)
            .await?
            .authed
        }
    };

    if !authed {
        return Err(error::Auth::Forbidden);
    }

    Ok(())
}

pub async fn course_play(db: &PgPool, id: CourseId) -> anyhow::Result<()> {
    let mut txn = db.begin().await?;

    let course = sqlx::query!(
        // language=SQL
        r#"
select published_at as "published_at?"
from course
where id = $1
    "#,
        id.0
    )
    .fetch_one(&mut *txn)
    .await?;

    //check if course has been published and playable
    if course.published_at == None {
        return Err(anyhow::anyhow!("Course has not been published"));
    };

    //update Jig play count
    sqlx::query!(
        // language=SQL
        r#"
update course
set plays = plays + 1
where id = $1;
            "#,
        id.0,
    )
    .execute(db)
    .await?;

    txn.commit().await?;

    Ok(())
}

async fn update_draft_or_live(
    conn: &mut PgConnection,
    course_data_id: Uuid,
    draft_or_live: DraftOrLive,
) -> sqlx::Result<()> {
    sqlx::query!(
        //language=SQL
        r#"
update course_data
set draft_or_live = $2
where id = $1
            "#,
        course_data_id,
        draft_or_live as i16
    )
    .execute(&mut *conn)
    .await?;

    Ok(())
}

pub async fn update_admin_data(
    pool: &PgPool,
    course_id: CourseId,
    admin_data: CourseUpdateAdminDataRequest,
) -> Result<(), error::NotFound> {
    let mut txn = pool.begin().await?;

    let rating_changes = !admin_data.rating.is_keep();
    let blocked = admin_data.blocked.into_option();

    sqlx::query!(
        // language=SQL
        r#"
update course_admin_data
set
    rating = case when $7 then $2 else rating end,
    blocked = coalesce($3, blocked),
    curated = coalesce($4, curated),
    is_premium = coalesce($5, is_premium),
    requires_signature = coalesce($6, requires_signature)
where course_id = $1
"#,
        course_id.0,
        admin_data.rating.into_option() as Option<CourseRating>,
        blocked,
        admin_data.curated.into_option(),
        admin_data.premium.into_option(),
        admin_data.requires_signature.into_option(),
        rating_changes,
    )
    .execute(&mut *txn)
    .await?;

    if blocked.is_some() {
        sqlx::query!(
            //language=SQL
            r#"
update course_data
set updated_at = now()
from course
where course.id = $1 and course_data.id = course.live_id
            "#,
            course_id.0,
        )
        .execute(&mut *txn)
        .await?;
    }

    txn.commit().await?;

    Ok(())
}
