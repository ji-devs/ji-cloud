//! "Generate with AI" in the image picker: thin wrappers over
//! [`crate::service::image_generate`]. Open to every signed-in user, like web image search.

use actix_web::{
    web::{Data, Json, Path, Query, ServiceConfig},
    HttpResponse,
};
use ji_core::settings::RuntimeSettings;
use shared::{
    api::{endpoints::image::generate, ApiEndpoint, PathParts},
    domain::{
        image::{
            generate::{GeneratedImageListResponse, ImageGenerationId},
            ImageId,
        },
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
        image_dispatch::ImageDispatch, image_generate as service, s3, upload as upload_service,
        ServiceData,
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
    let images = ImageDispatch::from_settings(&settings);
    let services = images.services();
    let made = service::generate(&db, &services, &claude, claims.user_id(), &req);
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
    let generation = path.into_inner();
    let recraft = ImageDispatch::from_settings(&settings)
        .recraft
        .ok_or(Error::DisabledService(ServiceKindError::Recraft))?;
    let (picture, size) =
        service::option_picture(&db, &recraft, user, generation, req.option).await?;

    let id: ImageId = db::image::user::create(&db, &user, size).await?;
    let mut txn = db.begin().await?;
    db::image::generation::link_image(&mut txn, id, generation).await?;
    upload_service::process_user_image_bytes(&mut txn, &s3, id.0, size, picture.png)
        .await
        .map_err(|err| anyhow::anyhow!("couldn't store a generated picture: {err:?}"))?;
    txn.commit().await?;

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
