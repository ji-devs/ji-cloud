use actix_web::{
    web::{method, Data, ServiceConfig},
    HttpResponse,
};
use actix_web_httpauth::extractors::bearer::BearerAuth;
use sqlx::PgPool;

use crate::http::endpoints::scheduler::expired_emails::delete_expired_emails;
use crate::{
    algolia::Manager,
    db::student_media,
    error,
    extractor::UserAgent,
    jwk::{IdentityClaims, JwkVerifier},
    service::{s3, upload::cleaner::UploadCleaner, ServiceData},
    translate::GoogleTranslate,
};

pub(crate) mod expired_emails;

async fn batch_update(
    algolia_manager: ServiceData<Manager>,
    bearer_auth: BearerAuth,
    jwks: Data<JwkVerifier>,
    user_agent: UserAgent,
) -> Result<HttpResponse, error::ServiceSession> {
    if user_agent
        .0
        .map_or(true, |it| it != "Google-Cloud-Scheduler")
    {
        return Err(error::ServiceSession::Unauthorized);
    }

    let _claims: IdentityClaims = jwks
        .verify_iam_api_invoker_oauth(bearer_auth.token(), 3)
        .await?;

    algolia_manager.spawn_cron_jobs().await?;

    Ok(HttpResponse::Ok().finish())
}

async fn media_clean(
    media_upload_cleaner: ServiceData<UploadCleaner>,
    db: Data<PgPool>,
    s3: ServiceData<s3::Client>,
    bearer_auth: BearerAuth,
    jwks: Data<JwkVerifier>,
    user_agent: UserAgent,
) -> Result<HttpResponse, error::ServiceSession> {
    if user_agent
        .0
        .map_or(true, |it| it != "Google-Cloud-Scheduler")
    {
        return Err(error::ServiceSession::Unauthorized);
    }

    let _claims: IdentityClaims = jwks
        .verify_iam_api_invoker_oauth(bearer_auth.token(), 3)
        .await?;

    media_upload_cleaner.spawn_cron_jobs().await?;
    student_media::delete_unused(&db).await?;
    student_media::delete_files(&db, &s3).await?;

    Ok(HttpResponse::Ok().finish())
}

async fn translate_descriptions(
    google_translate_manager: ServiceData<GoogleTranslate>,
    bearer_auth: BearerAuth,
    jwks: Data<JwkVerifier>,
    user_agent: UserAgent,
) -> Result<HttpResponse, error::ServiceSession> {
    if user_agent
        .0
        .map_or(true, |it| it != "Google-Cloud-Scheduler")
    {
        return Err(error::ServiceSession::Unauthorized);
    }

    let _claims: IdentityClaims = jwks
        .verify_iam_api_invoker_oauth(bearer_auth.token(), 3)
        .await?;

    google_translate_manager.spawn_cron_jobs().await?;

    Ok(HttpResponse::Ok().finish())
}

async fn clean_expired_emails(
    bearer_auth: BearerAuth,
    jwks: Data<JwkVerifier>,
    db: Data<PgPool>,
    user_agent: UserAgent,
) -> Result<HttpResponse, error::ServiceSession> {
    if user_agent
        .0
        .map_or(true, |it| it != "Google-Cloud-Scheduler")
    {
        return Err(error::ServiceSession::Unauthorized);
    }

    let _claims: IdentityClaims = jwks
        .verify_iam_api_invoker_oauth(bearer_auth.token(), 3)
        .await?;

    delete_expired_emails(&*db).await?;

    Ok(HttpResponse::Ok().finish())
}

pub fn configure(cfg: &mut ServiceConfig) {
    cfg.route(
        "/v1/scheduler/update-algolia",
        method(http::Method::POST).to(batch_update),
    );
    cfg.route(
        "/v1/scheduler/media-clean",
        method(http::Method::POST).to(media_clean),
    );
    cfg.route(
        "/v1/scheduler/translate-descriptions",
        method(http::Method::POST).to(translate_descriptions),
    );
    cfg.route(
        "/v1/scheduler/expired-emails-clean",
        method(http::Method::POST).to(clean_expired_emails),
    );
}
