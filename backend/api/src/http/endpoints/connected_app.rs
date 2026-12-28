//! Letting an AI app into an account: the person's side of [`crate::service::connected_app`].

use actix_web::{
    web::{Data, Json, Path, ServiceConfig},
    HttpResponse,
};
use ji_core::settings::RuntimeSettings;
use shared::{
    api::{endpoints::connected_app as api, ApiEndpoint, PathParts},
    domain::connected_app::{
        ConnectedAppApproveResponse, ConnectedAppId, ConnectedAppListResponse,
        ConnectedAppRequestResponse,
    },
};
use sqlx::PgPool;

use crate::{
    db::connected_app as db, error::Agent as Error, extractor::TokenUser,
    service::connected_app as service,
};

async fn request(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
    req: Json<<api::Request as ApiEndpoint>::Req>,
) -> Result<Json<ConnectedAppRequestResponse>, Error> {
    let target = settings.remote_target();
    service::check_visible(&db, target, auth.user_id()).await?;
    let checked = service::check(&settings.token_secret, target, &req).map_err(Error::bad)?;
    Ok(Json(ConnectedAppRequestResponse {
        deny_url: checked.deny_url(target, req.state.as_deref()),
        name: checked.client.name,
        site: checked.site,
    }))
}

async fn approve(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
    req: Json<<api::Approve as ApiEndpoint>::Req>,
) -> Result<Json<ConnectedAppApproveResponse>, Error> {
    if auth.0.impersonated {
        return Err(Error::bad(
            "You are signed in as someone else, so you can't let an app into this account.",
        ));
    }
    let target = settings.remote_target();
    service::check_visible(&db, target, auth.user_id()).await?;
    let checked = service::check(&settings.token_secret, target, &req).map_err(Error::bad)?;
    let url = service::approve(&db, target, auth.user_id(), &req, &checked).await?;
    Ok(Json(ConnectedAppApproveResponse { url }))
}

async fn list(db: Data<PgPool>, auth: TokenUser) -> Result<Json<ConnectedAppListResponse>, Error> {
    let apps = db::list(&db, auth.user_id()).await?;
    Ok(Json(ConnectedAppListResponse { apps }))
}

async fn delete(
    db: Data<PgPool>,
    auth: TokenUser,
    id: Path<ConnectedAppId>,
) -> Result<HttpResponse, Error> {
    if !db::delete(&db, auth.user_id(), id.into_inner()).await? {
        return Err(Error::NotFound);
    }
    Ok(HttpResponse::NoContent().finish())
}

pub fn configure(cfg: &mut ServiceConfig) {
    cfg.route(
        <api::Request as ApiEndpoint>::Path::PATH,
        api::Request::METHOD.route().to(request),
    )
    .route(
        <api::Approve as ApiEndpoint>::Path::PATH,
        api::Approve::METHOD.route().to(approve),
    )
    .route(
        <api::List as ApiEndpoint>::Path::PATH,
        api::List::METHOD.route().to(list),
    )
    .route(
        <api::Delete as ApiEndpoint>::Path::PATH,
        api::Delete::METHOD.route().to(delete),
    );
}
