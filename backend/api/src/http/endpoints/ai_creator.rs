//! AI Creator: the chat, sources, suggestions and the build (`service::ai_creator`), plus the
//! question bank's regenerate and shorten.
//!
//! - Not configured (no `ANTHROPIC_API_KEY`), or hidden by an admin: 501 after the auth check, and the frontend hides
//!   the entry points. `AI_CREATOR_MOCK=1` uses scripted answers instead.
//! - The AI fails or times out: 502.
//! - One user made too many chat calls that reach the model (regenerate and shorten included),
//!   builds, or source uploads and link fetches in the last hour: 429. The counters are in memory,
//!   per instance.
//! - Uploaded PDFs are parsed on a blocking thread; a parser panic is `unreadable` (422).

use actix_web::{
    web::{Bytes, Data, Json, Path, Payload, Query, ServiceConfig},
    HttpResponse,
};
use futures::StreamExt;
use ji_core::settings::RuntimeSettings;
use shared::{
    api::{endpoints::ai_creator, ApiEndpoint, PathParts},
    domain::{
        ai_creator::{AiCreatorJobId, SourceFileQuery, SourceResponse, SuggestionsResponse},
        jig::{assess_review::SourceKind, JigId},
        limits::LimitName,
        module::ModuleKind,
        user::UserId,
        visibility::SiteFeature,
    },
    error::ServiceKindError,
};
use sqlx::PgPool;
use std::{
    sync::LazyLock,
    time::{Duration, Instant},
};

use crate::{
    db,
    error::AiCreator as Error,
    extractor::TokenUser,
    http::endpoints::word_puzzles::RateLimiter,
    service::ai_creator::{
        self as service, hebcal,
        sources::{self, SourceError},
        Models,
    },
};

const WINDOW: Duration = Duration::from_hours(1);

/// AI chat calls (regenerate and shorten count too)
static CHAT_LIMITER: LazyLock<RateLimiter> = LazyLock::new(|| RateLimiter::new(WINDOW));
static BUILD_LIMITER: LazyLock<RateLimiter> = LazyLock::new(|| RateLimiter::new(WINDOW));
/// Source uploads and link fetches
static SOURCE_LIMITER: LazyLock<RateLimiter> = LazyLock::new(|| RateLimiter::new(WINDOW));

fn limit(limiter: &RateLimiter, user: UserId, most: usize) -> Result<(), Error> {
    if limiter.allow(user, Instant::now(), most) {
        Ok(())
    } else {
        Err(Error::TooManyRequests)
    }
}

/// The activities that are hidden from this person; 501 when the whole AI Creator is.
///
/// Only what starts something new asks this. A build that is under way goes on, and the questions of
/// a finished JIG can still be changed.
async fn require_visible(
    db: &PgPool,
    settings: &RuntimeSettings,
    user: UserId,
) -> Result<Vec<ModuleKind>, Error> {
    let hidden = db::visibility::hidden_from(db, settings.remote_target(), Some(user)).await?;
    if hidden.features.contains(&SiteFeature::AiCreator) {
        return Err(Error::DisabledService(ServiceKindError::Claude));
    }
    Ok(hidden.modules)
}

/// 501 when the AI isn't configured (and not mocked)
fn require_configured(settings: &RuntimeSettings) -> Result<(), Error> {
    Models::from_settings(settings).map(|_| ())
}

async fn chat(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
    req: Json<<ai_creator::Chat as ApiEndpoint>::Req>,
) -> Result<Json<<ai_creator::Chat as ApiEndpoint>::Res>, Error> {
    let models = Models::from_settings(&settings)?;
    let user = auth.user_id();
    let hidden = require_visible(&db, &settings, user).await?;
    let most = db::limits::all(&**db)
        .await?
        .count(LimitName::CreatorMessagesPerHour);
    // counted only when the turn reaches the model (typed text, the estimate, the theme pick)
    let res = service::chat(&db, &models, user, &hidden, req.into_inner(), || {
        limit(&CHAT_LIMITER, user, most)
    })
    .await?;
    Ok(Json(res))
}

async fn suggestions(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
) -> Result<Json<SuggestionsResponse>, Error> {
    require_configured(&settings)?;
    require_visible(&db, &settings, auth.user_id()).await?;
    if service::is_mock(&settings) {
        return Ok(Json(hebcal::sample(chrono::Utc::now().date_naive())));
    }
    Ok(Json(hebcal::suggestions().await))
}

fn source_error(err: SourceError) -> Error {
    match err {
        SourceError::UnsupportedType => Error::UnsupportedType,
        SourceError::Unreadable => Error::Unreadable("unreadable".into()),
        SourceError::UnreadableLink(why) | SourceError::BadUrl(why) => {
            Error::Unreadable(format!("unreadable_link: {why}"))
        }
    }
}

fn clean_name(name: &str) -> String {
    let name = name.rsplit(['/', '\\']).next().unwrap_or(name).trim();
    let name: String = name.chars().filter(|c| !c.is_control()).take(200).collect();
    if name.is_empty() {
        "Lesson".to_owned()
    } else {
        name
    }
}

async fn source_file(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
    query: Query<SourceFileQuery>,
    mut payload: Payload,
) -> Result<Json<SourceResponse>, Error> {
    require_configured(&settings)?;
    require_visible(&db, &settings, auth.user_id()).await?;
    let limits = db::limits::all(&**db).await?;
    let most = limits.count(LimitName::CreatorSourcesPerHour);
    limit(&SOURCE_LIMITER, auth.user_id(), most)?;
    let query = query.into_inner();
    if !matches!(query.kind.as_str(), "pdf" | "text") {
        return Err(Error::UnsupportedType);
    }
    let mut bytes = Vec::new();
    while let Some(chunk) = payload.next().await {
        let chunk: Bytes = chunk.map_err(|e| Error::BadRequest(e.to_string()))?;
        if bytes.len() + chunk.len() > limits.bytes(LimitName::CreatorSourceMb) {
            return Err(Error::FileTooLarge);
        }
        bytes.extend_from_slice(&chunk);
    }
    let name = clean_name(&query.name);
    // untrusted PDFs are parsed off the async threads; a panic in the parser is "unreadable"
    let (read, bytes) = tokio::task::spawn_blocking(move || {
        let read = sources::read_file(&name, &bytes);
        (read, bytes)
    })
    .await
    .map_err(|err| {
        log::warn!("AI Creator: reading a file panicked: {err}");
        Error::Unreadable("unreadable".into())
    })?;
    let read = read.map_err(source_error)?;
    let stored_bytes = (read.kind == SourceKind::Pdf).then_some(&bytes[..]);
    let source_id = db::ai_creator::insert_source(
        &db,
        auth.user_id(),
        &read.name,
        read.kind.as_str(),
        read.mime,
        stored_bytes,
        &read.text,
        read.pages.map(|p| p as i32),
    )
    .await?;
    Ok(Json(SourceResponse {
        source_id,
        name: read.name,
        kind: read.kind,
        pages: read.pages,
        chars: read.text.chars().count() as u32,
    }))
}

async fn source_link(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
    req: Json<<ai_creator::SourceLink as ApiEndpoint>::Req>,
) -> Result<Json<SourceResponse>, Error> {
    require_configured(&settings)?;
    require_visible(&db, &settings, auth.user_id()).await?;
    let limits = db::limits::all(&**db).await?;
    let most = limits.count(LimitName::CreatorSourcesPerHour);
    limit(&SOURCE_LIMITER, auth.user_id(), most)?;
    let url = req.into_inner().url;
    let read = sources::read_link(&url, limits.bytes(LimitName::CreatorSourceMb))
        .await
        .map_err(source_error)?;
    let host = sources::link_host(&url).unwrap_or_default();
    // the host goes with the text, so questions can cite it
    let text = format!("Web page: {host}\n\n{}", read.text);
    let source_id = db::ai_creator::insert_source(
        &db,
        auth.user_id(),
        &read.name,
        "link",
        read.mime,
        None,
        &text,
        None,
    )
    .await?;
    Ok(Json(SourceResponse {
        source_id,
        name: read.name,
        kind: SourceKind::Link,
        pages: None,
        chars: read.text.chars().count() as u32,
    }))
}

async fn build(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
    req: Json<<ai_creator::Build as ApiEndpoint>::Req>,
) -> Result<Json<<ai_creator::Build as ApiEndpoint>::Res>, Error> {
    require_configured(&settings)?;
    let user = auth.user_id();
    let hidden = require_visible(&db, &settings, user).await?;
    let most = db::limits::all(&**db)
        .await?
        .count(LimitName::CreatorBuildsPerHour);
    limit(&BUILD_LIMITER, user, most)?;
    let res = service::build(&db, user, &hidden, req.into_inner()).await?;
    Ok(Json(res))
}

async fn approve(
    db: Data<PgPool>,
    auth: TokenUser,
    path: Path<AiCreatorJobId>,
) -> Result<Json<<ai_creator::Approve as ApiEndpoint>::Res>, Error> {
    let res = service::approve(&db, auth.user_id(), path.into_inner()).await?;
    Ok(Json(res))
}

async fn cancel_build(
    db: Data<PgPool>,
    auth: TokenUser,
    path: Path<AiCreatorJobId>,
) -> Result<HttpResponse, Error> {
    service::cancel(&db, auth.user_id(), path.into_inner()).await?;
    Ok(HttpResponse::NoContent().finish())
}

async fn advance(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
    path: Path<AiCreatorJobId>,
) -> Result<Json<<ai_creator::Advance as ApiEndpoint>::Res>, Error> {
    let models = Models::from_settings(&settings)?;
    let res = service::advance(&db, &models, auth.user_id(), path.into_inner()).await?;
    Ok(Json(res))
}

async fn build_status(
    db: Data<PgPool>,
    auth: TokenUser,
    path: Path<AiCreatorJobId>,
) -> Result<Json<<ai_creator::GetBuildStatus as ApiEndpoint>::Res>, Error> {
    let res = service::get_status(&db, auth.user_id(), path.into_inner()).await?;
    Ok(Json(res))
}

async fn regenerate(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
    path: Path<JigId>,
    req: Json<<ai_creator::Regenerate as ApiEndpoint>::Req>,
) -> Result<Json<<ai_creator::Regenerate as ApiEndpoint>::Res>, Error> {
    let models = Models::from_settings(&settings)?;
    let user = auth.user_id();
    let most = db::limits::all(&**db)
        .await?
        .count(LimitName::CreatorMessagesPerHour);
    limit(&CHAT_LIMITER, user, most)?;
    let req = req.into_inner();
    let res = service::regenerate(
        &db,
        &models,
        user,
        path.into_inner(),
        req.question_id,
        req.questions,
    )
    .await?;
    Ok(Json(res))
}

async fn shorten(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
    path: Path<JigId>,
    req: Json<<ai_creator::Shorten as ApiEndpoint>::Req>,
) -> Result<Json<<ai_creator::Shorten as ApiEndpoint>::Res>, Error> {
    let models = Models::from_settings(&settings)?;
    let user = auth.user_id();
    let most = db::limits::all(&**db)
        .await?
        .count(LimitName::CreatorMessagesPerHour);
    limit(&CHAT_LIMITER, user, most)?;
    let res = service::shorten(
        &db,
        &models,
        user,
        path.into_inner(),
        req.into_inner().questions,
    )
    .await?;
    Ok(Json(res))
}

pub fn configure(cfg: &mut ServiceConfig) {
    cfg.route(
        <ai_creator::Chat as ApiEndpoint>::Path::PATH,
        ai_creator::Chat::METHOD.route().to(chat),
    )
    .route(
        <ai_creator::Suggestions as ApiEndpoint>::Path::PATH,
        ai_creator::Suggestions::METHOD.route().to(suggestions),
    )
    .route(
        <ai_creator::SourceFile as ApiEndpoint>::Path::PATH,
        ai_creator::SourceFile::METHOD.route().to(source_file),
    )
    .route(
        <ai_creator::SourceLink as ApiEndpoint>::Path::PATH,
        ai_creator::SourceLink::METHOD.route().to(source_link),
    )
    .route(
        <ai_creator::Build as ApiEndpoint>::Path::PATH,
        ai_creator::Build::METHOD.route().to(build),
    )
    .route(
        <ai_creator::Advance as ApiEndpoint>::Path::PATH,
        ai_creator::Advance::METHOD.route().to(advance),
    )
    .route(
        <ai_creator::Approve as ApiEndpoint>::Path::PATH,
        ai_creator::Approve::METHOD.route().to(approve),
    )
    .route(
        <ai_creator::CancelBuild as ApiEndpoint>::Path::PATH,
        ai_creator::CancelBuild::METHOD.route().to(cancel_build),
    )
    .route(
        <ai_creator::GetBuildStatus as ApiEndpoint>::Path::PATH,
        ai_creator::GetBuildStatus::METHOD.route().to(build_status),
    )
    .route(
        <ai_creator::Regenerate as ApiEndpoint>::Path::PATH,
        ai_creator::Regenerate::METHOD.route().to(regenerate),
    )
    .route(
        <ai_creator::Shorten as ApiEndpoint>::Path::PATH,
        ai_creator::Shorten::METHOD.route().to(shorten),
    );
}
