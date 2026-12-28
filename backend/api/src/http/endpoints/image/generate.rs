//! "Generate with AI" in the image picker: thin wrappers over
//! [`crate::service::image_generate`]. Open to every signed-in user, like web image
//! search, unless an admin hid it. Admins set how often a day.

use actix_web::{
    web::{Data, Json, Path, Query, ServiceConfig},
    HttpResponse,
};
use ji_core::settings::RuntimeSettings;
use shared::{
    api::{endpoints::image::generate, ApiEndpoint, PathParts},
    domain::{
        image::generate::{GeneratedImageListResponse, ImageGenerationId},
        visibility::SiteFeature,
        CreateResponse,
    },
    error::ServiceKindError,
};
use sqlx::PgPool;
use std::time::Duration;

use crate::{
    db,
    error::ImageGenerate as Error,
    extractor::TokenUser,
    service::{
        ai_creator::AI_CREATOR_FAST_MODEL, claude_tools::ClaudeTools,
        image_dispatch::ImageDispatch, image_generate as service, s3, ServiceData,
    },
};

/// How long one generation may take
const DEADLINE: Duration = Duration::from_secs(240);

async fn generate(
    claims: TokenUser,
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    req: Json<<generate::Generate as ApiEndpoint>::Req>,
) -> Result<Json<<generate::Generate as ApiEndpoint>::Res>, Error> {
    let claude = ClaudeTools::new(settings.anthropic_api_key.as_deref(), AI_CREATOR_FAST_MODEL)
        .ok_or(Error::DisabledService(ServiceKindError::Claude))?;
    let (target, user) = (settings.remote_target(), claims.user_id());
    if !db::visibility::has_feature(&db, target, user, SiteFeature::AiImages).await? {
        return Err(Error::DisabledService(ServiceKindError::Claude));
    }
    let images = ImageDispatch::from_settings(&settings);
    let services = images.services();
    let amount = service::Amount::editor(&db, user).await?;
    let made = service::generate(&db, &services, &claude, user, &req, amount);
    let made = tokio::time::timeout(DEADLINE, made)
        .await
        .map_err(|_| Error::BadGateway)??;
    Ok(Json(made))
}

async fn list(
    claims: TokenUser,
    db: Data<PgPool>,
    query: Query<<generate::ListGenerated as ApiEndpoint>::Req>,
) -> Result<Json<<generate::ListGenerated as ApiEndpoint>::Res>, Error> {
    let images = db::image::generation::list(&db, claims.user_id(), &query.q).await?;
    Ok(Json(GeneratedImageListResponse { images }))
}

async fn use_option(
    claims: TokenUser,
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    s3: ServiceData<s3::Client>,
    path: Path<ImageGenerationId>,
    req: Json<<generate::Use as ApiEndpoint>::Req>,
) -> Result<HttpResponse, Error> {
    let user = claims.user_id();
    let id = service::keep_option(&db, &settings, &s3, user, path.into_inner(), req.option).await?;

    Ok(HttpResponse::Created().json(CreateResponse { id }))
}

pub fn configure(cfg: &mut ServiceConfig) {
    cfg.route(
        <generate::Generate as ApiEndpoint>::Path::PATH,
        generate::Generate::METHOD.route().to(self::generate),
    )
    .route(
        <generate::ListGenerated as ApiEndpoint>::Path::PATH,
        generate::ListGenerated::METHOD.route().to(list),
    )
    .route(
        <generate::Use as ApiEndpoint>::Path::PATH,
        generate::Use::METHOD.route().to(use_option),
    );
}
