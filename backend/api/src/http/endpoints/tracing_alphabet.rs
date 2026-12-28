//! Tracing alphabets: languages added by teachers for the Tracing module, shared with every
//! teacher. Anyone signed in can add one and use any visible one; only the creator or an admin
//! can change it; admins can hide one.

use actix_web::{
    web::{self, Data, Json, Path, Query, ServiceConfig},
    HttpResponse,
};
use shared::{
    api::{endpoints::tracing_alphabet, ApiEndpoint, PathParts},
    domain::{
        tracing_alphabet::{
            validate_alphabet_name, TracingAlphabetId, TracingAlphabetListQuery,
            TracingAlphabetListResponse, TracingAlphabetResponse,
        },
        user::UserId,
        CreateResponse,
    },
};
use sqlx::{postgres::PgDatabaseError, PgPool};

use crate::{
    db,
    error::TracingAlphabet as Error,
    extractor::{ScopeAdmin, TokenUser, TokenUserWithScope},
};

/// Largest request body for creating an alphabet or setting a glyph's strokes.
const BODY_LIMIT: usize = 2 * 1024 * 1024;

/// A unique-index violation on the visible name becomes a 409.
fn map_conflict(err: sqlx::Error) -> Error {
    match err {
        sqlx::Error::Database(e)
            if e.downcast_ref::<PgDatabaseError>().constraint()
                == Some("tracing_alphabet_name_visible") =>
        {
            Error::Conflict
        }
        _ => Error::InternalServerError(err.into()),
    }
}

/// The creator or an admin may change an alphabet. Hidden alphabets are found only by admins.
async fn check_can_edit(db: &PgPool, id: TracingAlphabetId, user_id: UserId) -> Result<(), Error> {
    let (created_by, hidden) = db::tracing_alphabet::owner(db, id)
        .await?
        .ok_or(Error::NotFound)?;
    let is_admin = db::tracing_alphabet::is_admin(db, user_id).await?;
    if hidden && !is_admin {
        return Err(Error::NotFound);
    }
    if created_by != user_id && !is_admin {
        return Err(Error::Forbidden);
    }
    Ok(())
}

/// List visible alphabets (admins may include hidden ones).
async fn list(
    db: Data<PgPool>,
    claims: TokenUser,
    query: Option<Query<TracingAlphabetListQuery>>,
) -> Result<Json<<tracing_alphabet::List as ApiEndpoint>::Res>, Error> {
    let user_id = claims.user_id();
    let is_admin = db::tracing_alphabet::is_admin(&db, user_id).await?;
    let include_hidden = is_admin && query.map_or(false, |q| q.include_hidden);
    let alphabets = db::tracing_alphabet::list(&db, user_id, is_admin, include_hidden).await?;
    Ok(Json(TracingAlphabetListResponse { alphabets }))
}

/// Get one alphabet with its glyphs.
async fn get_one(
    db: Data<PgPool>,
    claims: TokenUser,
    path: Path<TracingAlphabetId>,
) -> Result<Json<<tracing_alphabet::Get as ApiEndpoint>::Res>, Error> {
    let user_id = claims.user_id();
    let alphabet = db::tracing_alphabet::get(&db, path.into_inner())
        .await?
        .ok_or(Error::NotFound)?;
    let is_admin = db::tracing_alphabet::is_admin(&db, user_id).await?;
    if alphabet.hidden && !is_admin {
        return Err(Error::NotFound);
    }
    let can_edit = is_admin || alphabet.created_by == user_id;
    Ok(Json(TracingAlphabetResponse { alphabet, can_edit }))
}

/// Create an alphabet; its glyphs start without strokes.
async fn create(
    db: Data<PgPool>,
    claims: TokenUser,
    req: Json<<tracing_alphabet::Create as ApiEndpoint>::Req>,
) -> Result<HttpResponse, Error> {
    let req = req.into_inner();
    req.validate()
        .map_err(|e| Error::BadRequest(e.to_string()))?;

    let mut txn = db.begin().await?;
    let id = db::tracing_alphabet::create(&mut txn, claims.user_id(), &req)
        .await
        .map_err(map_conflict)?;
    txn.commit().await?;

    Ok(HttpResponse::Created().json(CreateResponse { id }))
}

/// Change an alphabet's name, direction or case.
async fn update(
    db: Data<PgPool>,
    claims: TokenUser,
    path: Path<TracingAlphabetId>,
    req: Json<<tracing_alphabet::Update as ApiEndpoint>::Req>,
) -> Result<HttpResponse, Error> {
    let id = path.into_inner();
    let req = req.into_inner();
    if let Some(name) = &req.name {
        validate_alphabet_name(name).map_err(|e| Error::BadRequest(e.to_string()))?;
    }
    check_can_edit(&db, id, claims.user_id()).await?;
    if !db::tracing_alphabet::update(&db, id, &req)
        .await
        .map_err(map_conflict)?
    {
        return Err(Error::NotFound);
    }
    Ok(HttpResponse::NoContent().finish())
}

/// Set one glyph's strokes and lane width.
async fn update_glyph(
    db: Data<PgPool>,
    claims: TokenUser,
    path: Path<(TracingAlphabetId, u16)>,
    req: Json<<tracing_alphabet::UpdateGlyph as ApiEndpoint>::Req>,
) -> Result<HttpResponse, Error> {
    let (id, idx) = path.into_inner();
    let req = req.into_inner();
    req.validate(idx as usize)
        .map_err(|e| Error::BadRequest(e.to_string()))?;
    check_can_edit(&db, id, claims.user_id()).await?;
    if !db::tracing_alphabet::update_glyph(&db, id, idx, &req.strokes, req.lane_width).await? {
        return Err(Error::NotFound);
    }
    Ok(HttpResponse::NoContent().finish())
}

/// Delete an alphabet. Saved activities keep their own copy of the strokes.
async fn delete(
    db: Data<PgPool>,
    claims: TokenUser,
    path: Path<TracingAlphabetId>,
) -> Result<HttpResponse, Error> {
    let id = path.into_inner();
    check_can_edit(&db, id, claims.user_id()).await?;
    db::tracing_alphabet::delete(&db, id).await?;
    Ok(HttpResponse::NoContent().finish())
}

/// Hide an alphabet for everyone (admins).
async fn hide(
    db: Data<PgPool>,
    _claims: TokenUserWithScope<ScopeAdmin>,
    path: Path<TracingAlphabetId>,
) -> Result<HttpResponse, Error> {
    if !db::tracing_alphabet::set_hidden(&db, path.into_inner(), true).await? {
        return Err(Error::NotFound);
    }
    Ok(HttpResponse::NoContent().finish())
}

/// Show a hidden alphabet again (admins). 409 if a visible alphabet already has its name.
async fn unhide(
    db: Data<PgPool>,
    _claims: TokenUserWithScope<ScopeAdmin>,
    path: Path<TracingAlphabetId>,
) -> Result<HttpResponse, Error> {
    if !db::tracing_alphabet::set_hidden(&db, path.into_inner(), false)
        .await
        .map_err(map_conflict)?
    {
        return Err(Error::NotFound);
    }
    Ok(HttpResponse::NoContent().finish())
}

fn json_config() -> web::JsonConfig {
    web::JsonConfig::default()
        .limit(BODY_LIMIT)
        .error_handler(crate::http::config_error_handler)
}

pub fn configure(cfg: &mut ServiceConfig) {
    // List and Create share a path; Get, Update and Delete share another
    cfg.service(
        web::resource(<tracing_alphabet::List as ApiEndpoint>::Path::PATH)
            .app_data(json_config())
            .route(tracing_alphabet::List::METHOD.route().to(list))
            .route(tracing_alphabet::Create::METHOD.route().to(create)),
    )
    .service(
        web::resource(<tracing_alphabet::Get as ApiEndpoint>::Path::PATH)
            .route(tracing_alphabet::Get::METHOD.route().to(get_one))
            .route(tracing_alphabet::Update::METHOD.route().to(update))
            .route(tracing_alphabet::Delete::METHOD.route().to(delete)),
    )
    .service(
        web::resource(<tracing_alphabet::UpdateGlyph as ApiEndpoint>::Path::PATH)
            .app_data(json_config())
            .route(
                tracing_alphabet::UpdateGlyph::METHOD
                    .route()
                    .to(update_glyph),
            ),
    )
    .route(
        <tracing_alphabet::Hide as ApiEndpoint>::Path::PATH,
        tracing_alphabet::Hide::METHOD.route().to(hide),
    )
    .route(
        <tracing_alphabet::Unhide as ApiEndpoint>::Path::PATH,
        tracing_alphabet::Unhide::METHOD.route().to(unhide),
    );
}
