use crate::error;
use chrono::{DateTime, Utc};
use shared::{
    domain::{
        image::{
            recent::{RecentImageUse, UserRecentImageResponse},
            ImageFileKind, ImageId,
        },
        user::UserId,
    },
    media::MediaLibrary,
};
use sqlx::PgPool;

pub async fn upsert(
    db: &PgPool,
    user_id: UserId,
    image_id: ImageId,
    library: MediaLibrary,
    kind: ImageFileKind,
    used_as: Option<RecentImageUse>,
) -> anyhow::Result<
    (ImageId, MediaLibrary, ImageFileKind, DateTime<Utc>, bool),
    error::UserRecentImage,
> {
    let mut txn = db.begin().await?;

    let exists = sqlx::query!(
        r#"
select exists(select 1 from user_recent_image where user_id = $1 and image_id = $2) as "exists!"
            "#,
        user_id.0,
        image_id.0,
    )
    .fetch_one(&mut *txn)
    .await?
    .exists;

    let res = sqlx::query!(
        // language=SQL
        r#"
insert into user_recent_image (user_id, image_id, media_library, kind, used_as_picture, used_as_background)
values ($1, $2, $3, $4, $5, $6)
ON CONFLICT (user_id, image_id) DO UPDATE
  SET user_id = $1,
    image_id = $2,
    media_library = $3,
    kind = $4,
    used_as_picture = user_recent_image.used_as_picture or $5,
    used_as_background = user_recent_image.used_as_background or $6,
    last_used = now()
returning image_id as "id: ImageId", media_library as "library: MediaLibrary", kind as "kind: ImageFileKind", last_used as "last_used: DateTime<Utc>";
        "#,
        user_id.0,
        image_id.0,
        library as i16,
        kind as i16,
        used_as == Some(RecentImageUse::Picture),
        used_as == Some(RecentImageUse::Background),
    )
    .fetch_one(&mut *txn)
    .await?;

    txn.commit().await?;

    return Ok((res.id, res.library, res.kind, res.last_used, exists));
}

pub async fn delete(db: &PgPool, user_id: UserId, image_id: ImageId) -> sqlx::Result<()> {
    sqlx::query!(
        r#"
delete from user_recent_image
where user_id = $1 and image_id = $2
            "#,
        user_id.0,
        image_id.0
    )
    .execute(db)
    .await?;

    Ok(())
}

pub async fn list(
    db: &PgPool,
    user_id: UserId,
    limit: Option<i64>,
    used_as: Option<RecentImageUse>,
) -> sqlx::Result<Vec<UserRecentImageResponse>> {
    // if let Some(limit) = limit { assert!(limit >= 0); }

    sqlx::query_as!(
            UserRecentImageResponse,
            r#"
select image_id as "id: ImageId", media_library as "library: MediaLibrary", kind as "kind: ImageFileKind", last_used as "last_used: DateTime<Utc>"
from user_recent_image
where user_id = $1
  and case
          when $3 then used_as_picture or not used_as_background
          when $4 then used_as_background or not used_as_picture
          else true
      end
order by last_used desc
limit $2
            "#,
            user_id.0,
            limit,
            used_as == Some(RecentImageUse::Picture),
            used_as == Some(RecentImageUse::Background),
        )
        .fetch_all(db)
        .await
}
