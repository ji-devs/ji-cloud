//! What admins hide from everybody else. The rules are in `db/visibility.rs`.

use actix_web::web::{Data, Json, ServiceConfig};
use ji_core::settings::RuntimeSettings;
use shared::{
    api::{endpoints::visibility as api, ApiEndpoint, PathParts},
    domain::visibility::{AdminVisibilityResponse, HiddenItems, VisibilityItem},
};
use sqlx::PgPool;

use crate::{
    db::visibility as db,
    error,
    extractor::{get_user_id, ScopeAdmin, TokenUser, TokenUserWithScope},
};

async fn get_hidden(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: Option<TokenUser>,
) -> Result<Json<HiddenItems>, error::Server> {
    let hidden = db::hidden_from(&db, settings.remote_target(), get_user_id(&auth)).await?;
    Ok(Json(hidden))
}

async fn admin_get(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    _auth: TokenUserWithScope<ScopeAdmin>,
) -> Result<Json<AdminVisibilityResponse>, error::Server> {
    let items = db::all(&db, settings.remote_target()).await?;
    Ok(Json(AdminVisibilityResponse { items }))
}

async fn admin_update(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    _auth: TokenUserWithScope<ScopeAdmin>,
    req: Json<<api::AdminUpdate as ApiEndpoint>::Req>,
) -> Result<Json<AdminVisibilityResponse>, error::NotFound> {
    let target = settings.remote_target();
    let is_known = VisibilityItem::all().any(|item| item == req.item);
    if !is_known || !req.item.is_available(target) {
        return Err(error::NotFound::BadRequest);
    }
    db::set(&db, req.item, req.is_visible).await?;
    let items = db::all(&db, target).await?;
    Ok(Json(AdminVisibilityResponse { items }))
}

pub fn configure(cfg: &mut ServiceConfig) {
    cfg.route(
        <api::GetHidden as ApiEndpoint>::Path::PATH,
        api::GetHidden::METHOD.route().to(get_hidden),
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
