//! Assess & Review JIGs: the question bank, the settings and the theme.
//!
//! The bank is the source of truth. Saving it rewrites every activity module of the draft
//! (`db::jig::assess_review`); module saves can't change the questions (`db::jig::module`).

use actix_web::{
    web::{Data, Json, Path, ServiceConfig},
    HttpResponse,
};
use shared::{
    api::{endpoints::ai_creator, ApiEndpoint, PathParts},
    domain::{asset::DraftOrLive, jig::JigId},
};
use sqlx::PgPool;

use crate::{
    db::{self, jig::assess_review::SaveBank},
    error::AiCreator as Error,
    extractor::TokenUser,
};

async fn get_bank(
    db: &PgPool,
    auth: Option<TokenUser>,
    jig_id: JigId,
    draft_or_live: DraftOrLive,
) -> Result<Json<<ai_creator::QuestionBankGetDraft as ApiEndpoint>::Res>, Error> {
    let mut conn = db.acquire().await?;
    if db::jig::is_gated(&mut conn, jig_id).await? {
        return Err(Error::NotFound);
    }
    let row = db::jig::assess_review::get(&mut conn, jig_id, draft_or_live)
        .await?
        .ok_or(Error::NotFound)?;
    let settings = row.settings.ok_or(Error::NotFound)?;
    let activities = db::jig::assess_review::activities(&mut conn, row.jig_data_id).await?;
    drop(conn);

    let mut bank = row.bank.unwrap_or_default();
    let owner = match auth {
        Some(auth) => db::jig::authz(db, auth.user_id(), Some(jig_id))
            .await
            .is_ok()
            .then(|| auth.user_id()),
        None => None,
    };
    let unfinished_job = if let Some(user_id) = owner {
        db::ai_creator::unfinished_job(db, user_id, jig_id).await?
    } else {
        bank.sources = Vec::new();
        bank.brief = Default::default();
        None
    };

    Ok(Json(
        shared::domain::jig::assess_review::QuestionBankResponse {
            bank,
            settings,
            activities,
            unfinished_job,
        },
    ))
}

async fn get_draft(
    db: Data<PgPool>,
    auth: Option<TokenUser>,
    path: Path<JigId>,
) -> Result<Json<<ai_creator::QuestionBankGetDraft as ApiEndpoint>::Res>, Error> {
    get_bank(&db, auth, path.into_inner(), DraftOrLive::Draft).await
}

async fn get_live(
    db: Data<PgPool>,
    auth: Option<TokenUser>,
    path: Path<JigId>,
) -> Result<Json<<ai_creator::QuestionBankGetLive as ApiEndpoint>::Res>, Error> {
    get_bank(&db, auth, path.into_inner(), DraftOrLive::Live).await
}

async fn update_bank(
    db: Data<PgPool>,
    auth: TokenUser,
    path: Path<JigId>,
    req: Json<<ai_creator::QuestionBankUpdate as ApiEndpoint>::Req>,
) -> Result<Json<<ai_creator::QuestionBankUpdate as ApiEndpoint>::Res>, Error> {
    let jig_id = path.into_inner();
    db::jig::authz(&db, auth.user_id(), Some(jig_id)).await?;
    let req = req.into_inner();
    db::jig::assess_review::validate_questions(&req.questions).map_err(Error::BadRequest)?;
    match db::jig::assess_review::save_bank(&db, jig_id, req.questions).await? {
        SaveBank::Saved(bank) => Ok(Json(*bank)),
        SaveBank::NotFound => Err(Error::NotFound),
    }
}

async fn update_settings(
    db: Data<PgPool>,
    auth: TokenUser,
    path: Path<JigId>,
    req: Json<<ai_creator::AssessReviewUpdate as ApiEndpoint>::Req>,
) -> Result<Json<<ai_creator::AssessReviewUpdate as ApiEndpoint>::Res>, Error> {
    let jig_id = path.into_inner();
    db::jig::authz(&db, auth.user_id(), Some(jig_id)).await?;
    let settings =
        db::jig::assess_review::update_settings(&db, jig_id, req.into_inner().reshuffle_every_play)
            .await?
            .ok_or(Error::NotFound)?;
    Ok(Json(settings))
}

async fn update_theme(
    db: Data<PgPool>,
    auth: TokenUser,
    path: Path<JigId>,
    req: Json<<ai_creator::AssessReviewTheme as ApiEndpoint>::Req>,
) -> Result<HttpResponse, Error> {
    let jig_id = path.into_inner();
    db::jig::authz(&db, auth.user_id(), Some(jig_id)).await?;
    let req = req.into_inner();
    if !db::jig::assess_review::set_theme(&db, jig_id, req.theme, req.module_ids).await? {
        return Err(Error::NotFound);
    }
    Ok(HttpResponse::NoContent().finish())
}

pub fn configure(cfg: &mut ServiceConfig) {
    cfg.route(
        <ai_creator::QuestionBankGetDraft as ApiEndpoint>::Path::PATH,
        ai_creator::QuestionBankGetDraft::METHOD
            .route()
            .to(get_draft),
    )
    .route(
        <ai_creator::QuestionBankGetLive as ApiEndpoint>::Path::PATH,
        ai_creator::QuestionBankGetLive::METHOD.route().to(get_live),
    )
    .route(
        <ai_creator::QuestionBankUpdate as ApiEndpoint>::Path::PATH,
        ai_creator::QuestionBankUpdate::METHOD
            .route()
            .to(update_bank),
    )
    .route(
        <ai_creator::AssessReviewUpdate as ApiEndpoint>::Path::PATH,
        ai_creator::AssessReviewUpdate::METHOD
            .route()
            .to(update_settings),
    )
    .route(
        <ai_creator::AssessReviewTheme as ApiEndpoint>::Path::PATH,
        ai_creator::AssessReviewTheme::METHOD
            .route()
            .to(update_theme),
    );
}
