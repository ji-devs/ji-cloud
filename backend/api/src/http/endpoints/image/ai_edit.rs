//! "Edit a copy with AI" (admin images): thin wrappers over [`crate::service::image_ai_edit`].
//!
//! Every handler takes the `ManageImage` scope first (so 401/403 win), then the S3 client as an
//! `Option` (a plain `ServiceData` would answer 501 on its own), then checks the services with
//! [`ai_edit_services`]: S3, the Claude key and the Gemini key, in that order (501 when any is
//! missing). The Recraft key is optional: without it the assistant can't generate a brand-new
//! picture, only edit.

use actix_web::{
    web::{self, Data, Json, Path, Query, ServiceConfig},
    HttpResponse,
};
use ji_core::settings::RuntimeSettings;
use shared::{
    api::{endpoints::image::ai_edit, ApiEndpoint, PathParts},
    domain::image::{
        ai_edit::{ImageAiRunId, ImageAiSaveResponse, ImageAiSessionId, ImageAiVariationId},
        ImageId,
    },
    error::ServiceKindError,
};
use sqlx::PgPool;

use crate::{
    error::ImageAiEdit as Error,
    extractor::{ScopeManageImage, TokenUserWithScope},
    service::{
        claude_tools::ClaudeTools,
        gemini::Gemini,
        image_ai_edit::{self as service, Services, TURN_DEADLINE},
        recraft::Recraft,
        s3,
        storage::{Bucket, FileStore},
        ServiceData,
    },
};

/// The `message` body carries a mask PNG as base64, over the global JSON limit.
pub const MESSAGE_BODY_LIMIT: usize = 8 * 1024 * 1024;

type S3 = Option<ServiceData<s3::Client>>;

/// What the AI-edit routes use: S3, Claude (the assistant), Gemini (edits) and, when its key is
/// configured, Recraft (brand-new pictures).
pub struct AiEditServices<'a> {
    /// Files
    pub s3: &'a s3::Client,
    /// The assistant, which dispatches each change
    pub claude: ClaudeTools,
    /// Edits the picture
    pub gemini: Gemini,
    /// Generates a brand-new picture; `None` without `RECRAFT_API_KEY`
    pub recraft: Option<Recraft>,
}

/// The services the AI-edit routes need, checked in order: S3, the Claude key, the Gemini key.
/// Any missing one is a 501. Recraft is optional.
pub fn ai_edit_services<'a>(
    settings: &RuntimeSettings,
    s3: Option<&'a s3::Client>,
) -> Result<AiEditServices<'a>, ServiceKindError> {
    let s3 = s3.ok_or(ServiceKindError::S3)?;
    let claude = ClaudeTools::from_settings(settings).ok_or(ServiceKindError::Claude)?;
    let gemini = Gemini::from_settings(settings).ok_or(ServiceKindError::Gemini)?;
    Ok(AiEditServices {
        s3,
        claude,
        gemini,
        recraft: Recraft::from_settings(settings),
    })
}

fn services<'a>(
    settings: &RuntimeSettings,
    s3: &'a S3,
) -> Result<(Store<'a>, AiEditServices<'a>), Error> {
    let services = ai_edit_services(settings, s3.as_ref().map(|data| &***data))
        .map_err(Error::DisabledService)?;
    let store = Store {
        s3: services.s3,
        uploads_url: settings.remote_target().uploads_url(),
    };
    Ok((store, services))
}

/// The S3 client, plus the public uploads URL of the media bucket: the library original is
/// handed to the image services (and shown) by that URL, never copied.
struct Store<'a> {
    s3: &'a s3::Client,
    uploads_url: String,
}

impl FileStore for Store<'_> {
    async fn get(&self, bucket: Bucket, key: &str) -> anyhow::Result<Vec<u8>> {
        self.s3.get(bucket, key).await
    }

    async fn size(&self, bucket: Bucket, key: &str) -> anyhow::Result<u64> {
        self.s3.size(bucket, key).await
    }

    async fn get_prefix(&self, bucket: Bucket, key: &str, len: u64) -> anyhow::Result<Vec<u8>> {
        self.s3.get_prefix(bucket, key, len).await
    }

    async fn put(
        &self,
        bucket: Bucket,
        key: &str,
        bytes: Vec<u8>,
        content_type: &str,
    ) -> anyhow::Result<()> {
        self.s3.put(bucket, key, bytes, content_type).await
    }

    async fn delete(&self, bucket: Bucket, key: &str) -> anyhow::Result<()> {
        self.s3.delete(bucket, key).await
    }

    async fn presign_get(
        &self,
        bucket: Bucket,
        key: &str,
        expires: std::time::Duration,
        content_disposition: Option<String>,
    ) -> anyhow::Result<String> {
        self.s3
            .presign_get(bucket, key, expires, content_disposition)
            .await
    }

    fn public_url(&self, bucket: Bucket, key: &str) -> Option<String> {
        (bucket == Bucket::Media).then(|| format!("{}/{key}", self.uploads_url))
    }
}

async fn list_sessions(
    _claims: TokenUserWithScope<ScopeManageImage>,
    s3: S3,
    settings: Data<RuntimeSettings>,
    db: Data<PgPool>,
    query: Query<<ai_edit::ListSessions as ApiEndpoint>::Req>,
) -> Result<Json<<ai_edit::ListSessions as ApiEndpoint>::Res>, Error> {
    services(&settings, &s3)?;
    Ok(Json(service::list(&db, query.source_image_id).await?))
}

async fn create_session(
    claims: TokenUserWithScope<ScopeManageImage>,
    s3: S3,
    settings: Data<RuntimeSettings>,
    db: Data<PgPool>,
    path: Path<ImageId>,
) -> Result<HttpResponse, Error> {
    let (store, _) = services(&settings, &s3)?;
    let session =
        service::start_session(&db, &store, path.into_inner(), claims.claims.user_id).await?;
    Ok(HttpResponse::Created().json(session))
}

async fn get_session(
    _claims: TokenUserWithScope<ScopeManageImage>,
    s3: S3,
    settings: Data<RuntimeSettings>,
    db: Data<PgPool>,
    path: Path<(ImageId, ImageAiSessionId)>,
) -> Result<Json<<ai_edit::GetSession as ApiEndpoint>::Res>, Error> {
    let (store, _) = services(&settings, &s3)?;
    let (image, session) = path.into_inner();
    Ok(Json(
        service::get_session(&db, &store, image, session).await?,
    ))
}

async fn message(
    claims: TokenUserWithScope<ScopeManageImage>,
    s3: S3,
    settings: Data<RuntimeSettings>,
    db: Data<PgPool>,
    path: Path<(ImageId, ImageAiSessionId)>,
    req: Json<<ai_edit::SendMessage as ApiEndpoint>::Req>,
) -> Result<Json<<ai_edit::SendMessage as ApiEndpoint>::Res>, Error> {
    let (store, ai) = services(&settings, &s3)?;
    let (image, session) = path.into_inner();
    Ok(Json(
        service::send_message(
            &db,
            &store,
            &Services {
                gemini: &ai.gemini,
                recraft: ai.recraft.as_ref(),
            },
            &ai.claude,
            image,
            session,
            claims.claims.user_id,
            &req,
            TURN_DEADLINE,
        )
        .await?,
    ))
}

async fn get_run(
    _claims: TokenUserWithScope<ScopeManageImage>,
    s3: S3,
    settings: Data<RuntimeSettings>,
    db: Data<PgPool>,
    path: Path<(ImageId, ImageAiSessionId, ImageAiRunId)>,
) -> Result<Json<<ai_edit::GetRun as ApiEndpoint>::Res>, Error> {
    services(&settings, &s3)?;
    let (image, session, run) = path.into_inner();
    Ok(Json(service::run_status(&db, image, session, run).await?))
}

async fn cancel_run(
    _claims: TokenUserWithScope<ScopeManageImage>,
    s3: S3,
    settings: Data<RuntimeSettings>,
    db: Data<PgPool>,
    path: Path<(ImageId, ImageAiSessionId, ImageAiRunId)>,
) -> Result<HttpResponse, Error> {
    services(&settings, &s3)?;
    let (image, session, run) = path.into_inner();
    service::cancel_run(&db, image, session, run).await?;
    Ok(HttpResponse::NoContent().finish())
}

async fn set_current(
    _claims: TokenUserWithScope<ScopeManageImage>,
    s3: S3,
    settings: Data<RuntimeSettings>,
    db: Data<PgPool>,
    path: Path<(ImageId, ImageAiSessionId)>,
    req: Json<<ai_edit::SetCurrent as ApiEndpoint>::Req>,
) -> Result<HttpResponse, Error> {
    services(&settings, &s3)?;
    let (image, session) = path.into_inner();
    service::set_current(&db, image, session, req.variation_id).await?;
    Ok(HttpResponse::NoContent().finish())
}

async fn delete_variation(
    _claims: TokenUserWithScope<ScopeManageImage>,
    s3: S3,
    settings: Data<RuntimeSettings>,
    db: Data<PgPool>,
    path: Path<(ImageId, ImageAiSessionId, ImageAiVariationId)>,
) -> Result<HttpResponse, Error> {
    let (store, _) = services(&settings, &s3)?;
    let (image, session, variation) = path.into_inner();
    service::remove_variation(&db, &store, image, session, variation).await?;
    Ok(HttpResponse::NoContent().finish())
}

async fn save(
    _claims: TokenUserWithScope<ScopeManageImage>,
    s3: S3,
    settings: Data<RuntimeSettings>,
    db: Data<PgPool>,
    path: Path<(ImageId, ImageAiSessionId)>,
    req: Json<<ai_edit::Save as ApiEndpoint>::Req>,
) -> Result<HttpResponse, Error> {
    let (store, _) = services(&settings, &s3)?;
    let (image, session) = path.into_inner();
    let id = service::save(&db, &store, image, session, &req).await?;
    Ok(HttpResponse::Created().json(ImageAiSaveResponse { id }))
}

async fn delete_session(
    _claims: TokenUserWithScope<ScopeManageImage>,
    s3: S3,
    settings: Data<RuntimeSettings>,
    db: Data<PgPool>,
    path: Path<(ImageId, ImageAiSessionId)>,
) -> Result<HttpResponse, Error> {
    let (store, _) = services(&settings, &s3)?;
    let (image, session) = path.into_inner();
    service::discard(&db, &store, image, session).await?;
    Ok(HttpResponse::NoContent().finish())
}

pub fn configure(cfg: &mut ServiceConfig) {
    cfg.route(
        <ai_edit::ListSessions as ApiEndpoint>::Path::PATH,
        ai_edit::ListSessions::METHOD.route().to(list_sessions),
    )
    .route(
        <ai_edit::CreateSession as ApiEndpoint>::Path::PATH,
        ai_edit::CreateSession::METHOD.route().to(create_session),
    )
    .route(
        <ai_edit::GetSession as ApiEndpoint>::Path::PATH,
        ai_edit::GetSession::METHOD.route().to(get_session),
    )
    .route(
        <ai_edit::DeleteSession as ApiEndpoint>::Path::PATH,
        ai_edit::DeleteSession::METHOD.route().to(delete_session),
    )
    .service(
        web::resource(<ai_edit::SendMessage as ApiEndpoint>::Path::PATH)
            .app_data(
                web::JsonConfig::default()
                    .limit(MESSAGE_BODY_LIMIT)
                    .error_handler(crate::http::config_error_handler),
            )
            .route(ai_edit::SendMessage::METHOD.route().to(message)),
    )
    .route(
        <ai_edit::GetRun as ApiEndpoint>::Path::PATH,
        ai_edit::GetRun::METHOD.route().to(get_run),
    )
    .route(
        <ai_edit::CancelRun as ApiEndpoint>::Path::PATH,
        ai_edit::CancelRun::METHOD.route().to(cancel_run),
    )
    .route(
        <ai_edit::SetCurrent as ApiEndpoint>::Path::PATH,
        ai_edit::SetCurrent::METHOD.route().to(set_current),
    )
    .route(
        <ai_edit::DeleteVariation as ApiEndpoint>::Path::PATH,
        ai_edit::DeleteVariation::METHOD
            .route()
            .to(delete_variation),
    )
    .route(
        <ai_edit::Save as ApiEndpoint>::Path::PATH,
        ai_edit::Save::METHOD.route().to(save),
    );
}

#[cfg(test)]
mod tests {
    use super::*;
    use ji_core::settings::S3Settings;
    use shared::config::RemoteTarget;

    fn settings(claude: bool, gemini: bool) -> RuntimeSettings {
        let mut settings = RuntimeSettings::new(
            RemoteTarget::Local,
            0,
            0,
            None,
            None,
            None,
            Box::new([0; 32]),
            None,
            None,
            None,
        );
        settings.anthropic_api_key = claude.then(|| "key".to_owned());
        settings.gemini_api_key = gemini.then(|| "key".to_owned());
        settings
    }

    #[test]
    fn services_checked_in_order() {
        let s3 = s3::Client::new(S3Settings {
            endpoint: "http://localhost:9000".into(),
            media_bucket: "media".into(),
            processing_bucket: "processing".into(),
            access_key_id: "id".into(),
            secret_access_key: "secret".into(),
        })
        .unwrap();
        let kind = |settings: &RuntimeSettings, s3: Option<&s3::Client>| {
            ai_edit_services(settings, s3)
                .err()
                .map(|kind| kind.to_string())
        };
        // S3 first, then Claude, then Gemini; Recraft is optional
        assert_eq!(kind(&settings(false, false), None).as_deref(), Some("S3"));
        assert_eq!(kind(&settings(true, true), None).as_deref(), Some("S3"));
        assert_eq!(
            kind(&settings(false, false), Some(&s3)).as_deref(),
            Some("Claude suggestions")
        );
        assert_eq!(
            kind(&settings(true, false), Some(&s3)).as_deref(),
            Some("Gemini")
        );
        assert_eq!(kind(&settings(true, true), Some(&s3)), None);
        let without_recraft = ai_edit_services(&settings(true, true), Some(&s3)).unwrap();
        assert!(without_recraft.recraft.is_none());
        let mut with_recraft = settings(true, true);
        with_recraft.recraft_api_key = Some("key".to_owned());
        assert!(ai_edit_services(&with_recraft, Some(&s3))
            .unwrap()
            .recraft
            .is_some());
    }
}
