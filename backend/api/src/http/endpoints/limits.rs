//! The limits that admins set. What they can be is in `shared::domain::limits`.

use actix_web::web::{Data, Json, ServiceConfig};
use shared::{
    api::{endpoints::limits as api, ApiEndpoint, PathParts},
    domain::limits::{AdminLimitsResponse, LimitName, LimitsResponse},
};
use sqlx::PgPool;

use crate::{
    db::limits as db,
    error,
    extractor::{ScopeAdmin, TokenUserWithScope},
};

async fn get(db: Data<PgPool>) -> Result<Json<LimitsResponse>, error::Server> {
    let now = db::all(&**db).await?;
    let public = LimitName::ALL.into_iter().filter(|name| name.is_public());
    let limits = public.map(|name| (name, now.most(name))).collect();
    Ok(Json(LimitsResponse { limits }))
}

async fn admin_get(
    db: Data<PgPool>,
    _auth: TokenUserWithScope<ScopeAdmin>,
) -> Result<Json<AdminLimitsResponse>, error::Server> {
    let limits = db::for_admins(&db).await?;
    Ok(Json(AdminLimitsResponse { limits }))
}

async fn admin_update(
    db: Data<PgPool>,
    _auth: TokenUserWithScope<ScopeAdmin>,
    req: Json<<api::AdminUpdate as ApiEndpoint>::Req>,
) -> Result<Json<AdminLimitsResponse>, error::NotFound> {
    if !req.limits.iter().all(|it| it.name.allows(it.value)) {
        return Err(error::NotFound::BadRequest);
    }
    db::update(&db, &req.limits).await?;
    let limits = db::for_admins(&db).await?;
    Ok(Json(AdminLimitsResponse { limits }))
}

pub fn configure(cfg: &mut ServiceConfig) {
    cfg.route(
        <api::Get as ApiEndpoint>::Path::PATH,
        api::Get::METHOD.route().to(get),
    )
    .route(
        <api::AdminGet as ApiEndpoint>::Path::PATH,
        api::AdminGet::METHOD.route().to(admin_get),
    )
    .route(
        <api::AdminUpdate as ApiEndpoint>::Path::PATH,
        api::AdminUpdate::METHOD.route().to(admin_update),
    );
}
