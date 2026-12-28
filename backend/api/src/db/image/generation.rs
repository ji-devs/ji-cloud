//! "Generate with AI" in the image picker: its settings, each generation, and the pictures kept.

use shared::domain::{
    admin::{ImageGenerationSettingsResponse, UpdateImageGenerationSettingsRequest},
    image::{
        generate::{ImageGenerateRequest, ImageGenerationId, ImageGenerationModel},
        ImageId,
    },
    user::UserId,
};
use sqlx::{PgConnection, PgPool};

/// The model that draws new pictures (the default if the settings row is missing).
pub async fn model(db: &PgPool) -> sqlx::Result<ImageGenerationModel> {
    let model = sqlx::query_scalar!(
        r#"select model as "model: ImageGenerationModel" from image_generation_settings where singleton"#
    )
    .fetch_optional(db)
    .await?;

    Ok(model.unwrap_or_default())
}

/// The limits of a day, which admins set.
pub struct Limits {
    /// How often one user can generate; `None` for no limit
    pub per_user: Option<u32>,
    /// What everybody's pictures together may cost, in dollars
    pub total_dollars: u32,
}

/// The limits of a day.
pub async fn limits(db: &PgPool) -> sqlx::Result<Limits> {
    sqlx::query!(
        "select max_per_day, max_total_dollars from image_generation_settings where singleton"
    )
    .fetch_one(db)
    .await
    .map(|row| Limits {
        // The table has no numbers below 0
        per_user: row.max_per_day.map(i32::unsigned_abs),
        total_dollars: row.max_total_dollars.unsigned_abs(),
    })
}

/// The settings, and the recent use.
pub async fn settings(db: &PgPool) -> sqlx::Result<ImageGenerationSettingsResponse> {
    let model = model(db).await?;
    let limits = limits(db).await?;
    let day_cost_micro_usd = cost_today(db).await?;
    let recent = sqlx::query!(
        r#"
select count(*)                               as "count!",
       coalesce(sum(cost_micro_usd), 0)::int8 as "cost_micro_usd!"
from image_generation
where created_at > now() - interval '30 days'
"#
    )
    .fetch_one(db)
    .await?;

    Ok(ImageGenerationSettingsResponse {
        model,
        max_per_day: limits.per_user,
        max_total_dollars: limits.total_dollars,
        day_cost_micro_usd,
        recent_count: recent.count,
        recent_cost_micro_usd: recent.cost_micro_usd,
    })
}

/// Change the settings that the request names.
pub async fn update_settings(
    db: &PgPool,
    req: &UpdateImageGenerationSettingsRequest,
) -> sqlx::Result<()> {
    sqlx::query!(
        r#"
update image_generation_settings
set model             = coalesce($1, model),
    max_per_day       = case when $2 then $3 else max_per_day end,
    max_total_dollars = coalesce($4, max_total_dollars),
    updated_at        = now()
where singleton
"#,
        req.model.map(|model| model as i16),
        req.max_per_day.is_some(),
        req.max_per_day.flatten().map(u32::cast_signed),
        req.max_total_dollars.map(u32::cast_signed),
    )
    .execute(db)
    .await?;

    Ok(())
}

/// Record a generation as it starts, at its listed price.
pub async fn start(
    db: &PgPool,
    user: UserId,
    prompt: &str,
    req: &ImageGenerateRequest,
    model: ImageGenerationModel,
    cost_micro_usd: i64,
) -> sqlx::Result<ImageGenerationId> {
    let id = sqlx::query_scalar!(
        r#"
insert into image_generation (user_id, prompt, style, shape, transparent, model, cost_micro_usd)
values ($1, $2, $3, $4, $5, $6, $7)
returning id
"#,
        user.0,
        prompt,
        req.style.to_string(),
        req.shape.to_string(),
        req.transparent,
        model as i16,
        cost_micro_usd,
    )
    .fetch_one(db)
    .await?;

    Ok(ImageGenerationId(id))
}

/// How many generations the user started in the last day.
pub async fn count_today(db: &PgPool, user: UserId) -> sqlx::Result<i64> {
    sqlx::query_scalar!(
        r#"
select count(*) as "count!"
from image_generation
where user_id = $1 and created_at > now() - interval '1 day'
"#,
        user.0,
    )
    .fetch_one(db)
    .await
}

/// What everybody's generations of the last day cost, in micro-dollars.
pub async fn cost_today(db: &PgPool) -> sqlx::Result<i64> {
    sqlx::query_scalar!(
        r#"
select coalesce(sum(cost_micro_usd), 0)::int8 as "cost!"
from image_generation
where created_at > now() - interval '1 day'
"#
    )
    .fetch_one(db)
    .await
}

/// Record what a generation cost.
pub async fn set_cost(db: &PgPool, id: ImageGenerationId, cost_micro_usd: i64) -> sqlx::Result<()> {
    sqlx::query!(
        "update image_generation set cost_micro_usd = $2 where id = $1",
        id.0,
        cost_micro_usd,
    )
    .execute(db)
    .await?;

    Ok(())
}

/// Record the options the user may choose from.
pub async fn set_options(
    db: &PgPool,
    id: ImageGenerationId,
    options: &[String],
) -> sqlx::Result<()> {
    sqlx::query!(
        "update image_generation set options = $2 where id = $1",
        id.0,
        options,
    )
    .execute(db)
    .await?;

    Ok(())
}

/// The options and shape of one of the user's own generations.
pub async fn get(
    db: &PgPool,
    user: UserId,
    id: ImageGenerationId,
) -> sqlx::Result<Option<(Vec<String>, String)>> {
    let row = sqlx::query!(
        "select options, shape from image_generation where id = $1 and user_id = $2",
        id.0,
        user.0,
    )
    .fetch_optional(db)
    .await?;

    Ok(row.map(|row| (row.options, row.shape)))
}

/// Mark a picture in the user's library as made by a generation.
pub async fn link_image(
    conn: &mut PgConnection,
    image: ImageId,
    id: ImageGenerationId,
) -> sqlx::Result<()> {
    sqlx::query!(
        "update user_image_library set generation_id = $2 where id = $1",
        image.0,
        id.0,
    )
    .execute(conn)
    .await?;

    Ok(())
}

/// The user's kept pictures, newest first; with `q`, those whose description contains it.
pub async fn list(db: &PgPool, user: UserId, q: &str) -> sqlx::Result<Vec<ImageId>> {
    sqlx::query_scalar!(
        r#"
select library.id as "id: ImageId"
from user_image_library library
         join image_generation generation on generation.id = library.generation_id
         join user_image_upload upload on upload.image_id = library.id
where library.user_id = $1
  and upload.processing_result is true
  and strpos(lower(generation.prompt), lower($2)) > 0
order by library.created_at desc
"#,
        user.0,
        q.trim(),
    )
    .fetch_all(db)
    .await
}
