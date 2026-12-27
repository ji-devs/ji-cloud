use super::{recycle_metadata, recycle_tags};
use chrono::{DateTime, Utc};
use futures::stream::BoxStream;
use shared::domain::{
    category::CategoryId,
    image::{ImageFileKind, ImageId, ImageMetadata, ImageSize},
    meta::{AffiliationId, AgeRangeId, ImageStyleId, ImageTagIndex},
    user::UserId,
};
use sqlx::{PgConnection, PgPool};
use uuid::Uuid;

use crate::service::html_package::library::Picture;

pub mod generation;
pub mod recent;
pub mod tag;
pub mod user;

pub async fn create(
    conn: &mut PgConnection,
    name: &str,
    description: &str,
    is_premium: bool,
    publish_at: Option<DateTime<Utc>>,
    size: ImageSize,
) -> sqlx::Result<ImageId> {
    let id: ImageId = sqlx::query!(
        r#"
insert into image_metadata (name, description, is_premium, publish_at, size) values ($1, $2, $3, $4, $5)
returning id as "id: ImageId"
        "#,
        name,
        description,
        is_premium,
        publish_at,
        size as i16,
    )
    .fetch_one(&mut *conn)
    .await?
    .id;

    sqlx::query!("insert into image_upload (image_id) values($1)", id.0)
        .execute(&mut *conn)
        .await?;

    Ok(id)
}

pub async fn update_metadata(
    conn: &mut PgConnection,
    image: ImageId,
    affiliations: Option<&[AffiliationId]>,
    age_ranges: Option<&[AgeRangeId]>,
    image_styles: Option<&[ImageStyleId]>,
    categories: Option<&[CategoryId]>,
    image_tags: Option<&[ImageTagIndex]>,
) -> sqlx::Result<()> {
    const TABLE: &str = "image";

    if let Some(affiliations) = affiliations {
        recycle_metadata(&mut *conn, TABLE, image.0, affiliations).await?;
    }

    if let Some(age_ranges) = age_ranges {
        recycle_metadata(&mut *conn, TABLE, image.0, age_ranges).await?;
    }

    if let Some(styles) = image_styles {
        recycle_metadata(&mut *conn, TABLE, image.0, styles).await?;
    }

    if let Some(tags) = image_tags {
        recycle_tags(&mut *conn, TABLE, image.0, tags).await?;
    }

    if let Some(categories) = categories {
        recycle_metadata(&mut *conn, TABLE, image.0, categories).await?;
    }

    Ok(())
}

pub async fn update(
    conn: &mut PgConnection,
    id: ImageId,
    name: Option<&str>,
    description: Option<&str>,
    is_premium: Option<bool>,
    publish_at: Option<Option<DateTime<Utc>>>,
) -> anyhow::Result<bool> {
    if !sqlx::query!(
        r#"select exists(select 1 from image_metadata where id = $1) as "exists!""#,
        id.0
    )
    .fetch_one(&mut *conn)
    .await?
    .exists
    {
        return Ok(false);
    }

    if let Some(publish_at) = publish_at {
        sqlx::query!(
            r#"
update image_metadata
set publish_at = $2, updated_at = now()
where id = $1 and $2 is distinct from publish_at"#,
            id.0,
            publish_at
        )
        .execute(&mut *conn)
        .await?;
    }

    if let Some(description) = description {
        sqlx::query!(
            r#"
update image_metadata
set description = $2,
    translated_description = '{}',
    updated_at = now()
where id = $1 and $2 is distinct from description"#,
            id.0,
            description,
        )
        .execute(&mut *conn)
        .await?;
    }

    if let Some(name) = name {
        sqlx::query!(
            r#"
update image_metadata
set name = $2,
    translated_name = '{}',
    updated_at = now()
where id = $1 and $2 is distinct from name"#,
            id.0,
            name,
        )
        .execute(&mut *conn)
        .await?;
    }

    sqlx::query!(
        //language=SQL
        r#"
update image_metadata
set is_premium  = coalesce($2, is_premium),
    updated_at  = now()
where id = $1
  and ($2::boolean is not null and $2 is distinct from is_premium)"#,
        id.0,
        is_premium,
    )
    .execute(conn)
    .await?;

    Ok(true)
}

pub async fn get_one(db: &PgPool, id: ImageId) -> sqlx::Result<Option<ImageMetadata>> {
    sqlx::query_as(
r#"
select id,
       name,
       size,
       image_upload.kind,
       description,
       translated_description,
       is_premium,
       publish_at,
       created_at,
       updated_at,
       translated_description,
       array((select row (category_id) from image_category where image_id = id))       as categories,
       array((select row (style_id) from image_style where image_id = id))             as styles,
       array((select row (age_range_id) from image_age_range where image_id = id))     as age_ranges,
       array((select row (affiliation_id) from image_affiliation where image_id = id)) as affiliations,
       array((select row (tag_index) from image_tag_join where image_id = id))         as tags
from image_metadata
         join image_upload on id = image_id
where id = $1
  and processing_result is true
"#)
    .bind(id)
    .fetch_optional(db)
    .await
}

pub fn list(
    db: &PgPool,
    is_published: Option<bool>,
    size: Option<ImageSize>,
    page: i32,
    page_limit: u32,
) -> BoxStream<'_, sqlx::Result<ImageMetadata>> {
    sqlx::query_as(
r#"
select id,
       size,
       image_upload.kind,
       name,
       description,
       translated_description,
       is_premium,
       publish_at,
       created_at,
       updated_at,
       array((select row (category_id) from image_category where image_id = id))       as categories,
       array((select row (style_id) from image_style where image_id = id))             as styles,
       array((select row (age_range_id) from image_age_range where image_id = id))     as age_ranges,
       array((select row (affiliation_id) from image_affiliation where image_id = id)) as affiliations,
       array((select row (tag_index) from image_tag_join where image_id = id))         as tags
from (image_metadata
         inner join image_upload on image_id = id)
where processing_result is not distinct from true 
    and (publish_at < now() is not distinct from $1 or $1 is null)
    and (size is not distinct from $3 or $3 is null) 
order by id
limit $4 offset ($4 * $2)
"#)
    .bind(is_published)
    .bind(page)
    .bind(size.map(|it| it as i16))
    .bind(page_limit as i16)
    .fetch(db)
}

pub async fn filtered_count(
    db: &PgPool,
    is_published: Option<bool>,
    size: Option<ImageSize>,
) -> sqlx::Result<u64> {
    sqlx::query!(
        r#"
select count(*) as "count!: i64" 
from image_metadata
        inner join image_upload on image_id = id 
where processing_result is not distinct from true 
    and (publish_at < now() is not distinct from $1 or $1 is null)
    and (size is not distinct from $2 or $2 is null)"#,
        is_published,
        size.map(|it| it as i16),
    )
    .fetch_one(db)
    .await
    .map(|it| it.count as u64)
}

pub fn get<'a>(db: &'a PgPool, ids: &'a [Uuid]) -> BoxStream<'a, sqlx::Result<ImageMetadata>> {
    sqlx::query_as(
r#"
select id,
       size,
       image_upload.kind,
       name,
       description,
       translated_description,
       is_premium,
       publish_at,
       created_at,
       updated_at,
       array((select row (category_id) from image_category where image_id = id))       as categories,
       array((select row (style_id) from image_style where image_id = id))             as styles,
       array((select row (age_range_id) from image_age_range where image_id = id))     as age_ranges,
       array((select row (affiliation_id) from image_affiliation where image_id = id)) as affiliations,
       array((select row (tag_index) from image_tag_join where image_id = id))         as tags
from image_metadata
         inner join image_upload on image_id = id
         inner join unnest($1::uuid[])
    with ordinality t(id, ord) USING (id)
where processing_result is not distinct from true
order by ord
"#)
    .bind(ids)
    .fetch(db)
}

pub async fn add_usage(db: &PgPool, id: ImageId) -> sqlx::Result<()> {
    sqlx::query!(
        r#"
update image_metadata 
set usage = usage + 1
where id = $1
"#,
        id.0,
    )
    .execute(db)
    .await?;

    Ok(())
}

pub async fn delete(db: &PgPool, image: ImageId) -> sqlx::Result<()> {
    let mut conn = db.begin().await?;

    // first, clear any metadata it might have.
    update_metadata(
        &mut conn,
        image,
        Some(&[]),
        Some(&[]),
        Some(&[]),
        Some(&[]),
        Some(&[]),
    )
    .await?;

    sqlx::query!("delete from image_upload where image_id = $1", image.0)
        .execute(&mut *conn)
        .await?;

    // then drop.
    sqlx::query!("delete from image_metadata where id = $1", image.0)
        .execute(&mut *conn)
        .await?;

    conn.commit().await
}

/// Those of the pictures that this person may use: published ones of the library, and their own.
pub async fn usable(
    db: &PgPool,
    user: Option<UserId>,
    pictures: &[Picture],
) -> sqlx::Result<Vec<Picture>> {
    let ids: Vec<Uuid> = pictures.iter().map(|picture| picture.id).collect();
    let found = sqlx::query!(
        //language=SQL
        r#"
select id as "id!", false as "is_own!", kind as "kind!: ImageFileKind"
from image_metadata
         join image_upload on image_id = id
where id = any ($1) and publish_at < now() and processing_result is true
union all
select id, true, kind
from user_image_library
         join user_image_upload on image_id = id
where id = any ($1) and user_id = $2 and processing_result is true
"#,
        &ids,
        user.map(|it| it.0),
    )
    .fetch_all(db)
    .await?;
    let found = found
        .into_iter()
        .map(|row| Picture::new(row.is_own, row.id, row.kind))
        .filter(|picture| pictures.contains(picture))
        .collect();
    Ok(found)
}
