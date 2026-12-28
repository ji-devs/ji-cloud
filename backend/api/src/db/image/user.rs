use shared::domain::{
    image::{
        user::{UserImage, UserImageListQuery},
        ImageFileKind, ImageId, ImageSize,
    },
    user::UserId,
};
use sqlx::{PgConnection, PgPool};
use tracing::{instrument, Instrument};

use crate::error;

mod uses;

pub use uses::uses;

#[instrument(skip(pool))]
pub async fn create(
    pool: &PgPool,
    user_id: &UserId,
    size: ImageSize,
    name: &str,
) -> sqlx::Result<ImageId> {
    let mut txn = pool.begin().await?;
    let id: ImageId = sqlx::query!(
        //language=SQL
        r#"
insert into user_image_library (user_id, size, name)
values ($1, $2, $3)
returning id as "id: ImageId"
"#,
        user_id.0,
        size as i16,
        name,
    )
    .fetch_one(&mut *txn)
    .instrument(tracing::info_span!("inser user_image_library"))
    .await?
    .id;

    sqlx::query!("insert into user_image_upload (image_id) values ($1)", id.0)
        .execute(&mut *txn)
        .instrument(tracing::info_span!("inser user_image_upload"))
        .await?;

    txn.commit().await?;

    Ok(id)
}

/// Delete a picture that isn't used anywhere. Its files have to be deleted after that.
pub async fn delete(db: &PgPool, user_id: UserId, image_id: ImageId) -> Result<(), error::Delete> {
    let mut txn = db.begin().await?;
    if !lock(&mut txn, user_id, image_id).await? {
        return Err(error::Delete::ResourceNotFound);
    }
    let found = uses(&mut txn, user_id, image_id).await?;
    if !found.uses.is_empty() || found.used_by_others > 0 {
        return Err(error::Delete::Conflict);
    }
    sqlx::query!(
        "delete from user_recent_image where image_id = $1",
        image_id.0
    )
    .execute(&mut *txn)
    .await?;
    sqlx::query!("delete from user_image_library where id = $1", image_id.0)
        .execute(&mut *txn)
        .await?;
    txn.commit().await?;
    Ok(())
}

/// Whether the user has this picture. Until the transaction ends, nothing with a foreign key to it can
/// start using it: profiles and schools point to the picture, and circles to its upload. That matters,
/// because deleting the picture would delete such a circle or profile.
pub async fn lock(txn: &mut PgConnection, user: UserId, image: ImageId) -> sqlx::Result<bool> {
    let found = sqlx::query_scalar!(
        "select id from user_image_library where user_id = $1 and id = $2 for update",
        user.0,
        image.0
    )
    .fetch_optional(&mut *txn)
    .await?;
    sqlx::query_scalar!(
        "select image_id from user_image_upload where image_id = $1 for update",
        image.0
    )
    .fetch_optional(txn)
    .await?;
    Ok(found.is_some())
}

pub async fn get(
    db: &PgPool,
    user_id: UserId,
    image_id: ImageId,
) -> sqlx::Result<Option<UserImage>> {
    sqlx::query_as!(
        UserImage,
        // language=SQL
        r#"
select library.id as "id: ImageId", library.size as "size: ImageSize", upload.kind as "kind: ImageFileKind",
       coalesce(prompt, name) as "name!"
from user_image_library library
         inner join user_image_upload upload on library.id = upload.image_id
         left join image_generation on image_generation.id = generation_id
where library.user_id = $1
  and library.id = $2
  and processing_result is true
        "#,
        user_id.0,
        image_id.0,
    )
    .fetch_optional(db)
    .await
}

/// The user's own pictures, newest first, and whether there are more: those that the query asks for,
/// at most `limit`.
pub async fn list(
    db: &PgPool,
    user_id: UserId,
    query: &UserImageListQuery,
    limit: u32,
) -> sqlx::Result<(Vec<UserImage>, bool)> {
    let limit = limit as usize;
    let mut images = sqlx::query_as!(
        UserImage,
        // language=SQL
        r#"
select library.id as "id: ImageId", library.size as "size: ImageSize", upload.kind as "kind: ImageFileKind",
       coalesce(prompt, name) as "name!"
from user_image_library library
         join user_image_upload upload on library.id = upload.image_id
         left join image_generation on image_generation.id = generation_id
where library.user_id = $1
  and processing_result is true
  and case when $2::int2 is null then library.size <> $3 else library.size = $2 end
  and strpos(lower(coalesce(prompt, name)), lower($4)) > 0
  and ($5::uuid is null or (library.created_at, library.id)
       < (select last.created_at, last.id from user_image_library last where last.id = $5 and last.user_id = $1))
order by library.created_at desc, library.id desc
limit $6
"#,
        user_id.0,
        query.kind.map(|it| it as i16),
        ImageSize::UserProfile as i16,
        query.q.as_deref().unwrap_or_default().trim(),
        query.after.map(|it| it.0),
        limit as i64 + 1,
    )
    .fetch_all(db)
    .await?;
    let has_more = images.len() > limit;
    images.truncate(limit);
    Ok((images, has_more))
}

/// checks if the user owns the image requested.
///
/// Returns ResourceNotFound even if the image exists but the user does not h
pub async fn auth_user_image(
    txn: &mut PgConnection,
    user_id: &UserId,
    image_id: &ImageId,
) -> anyhow::Result<(), crate::error::Upload> {
    let exists = sqlx::query!(
        //language=SQL
        r#"
select exists(select 1 from user_image_library where user_id = $1 and id = $2) as "exists!"
    "#,
        user_id.0,
        image_id.0
    )
    .fetch_one(txn)
    .await?
    .exists;

    if !exists {
        return Err(crate::error::Upload::ResourceNotFound);
    }

    Ok(())
}

/// How many pictures the user got in the last day.
pub async fn count_today(db: &PgPool, user: UserId) -> sqlx::Result<i64> {
    sqlx::query_scalar!(
        //language=SQL
        r#"
select count(*) as "count!" from user_image_library
where user_id = $1 and created_at > now() - interval '1 day'
"#,
        user.0,
    )
    .fetch_one(db)
    .await
}
