//! Letting an AI app into an account: the app's side of [`crate::service::connected_app`].
//!
//! OAuth decides what these look like (RFC 6749, 7591 and 8414), so they aren't in the shared
//! list of routes. `exchange` is for our MCP server. None of them read cookies.

use actix_web::{
    http::{header, StatusCode},
    web::{self, Data, Form, Json, ServiceConfig},
    HttpRequest, HttpResponse,
};
use ji_core::settings::RuntimeSettings;
use serde::Deserialize;
use serde_json::json;
use sqlx::PgPool;

use crate::{
    error::Agent as Error,
    extractor::token_from_header,
    service::connected_app::{self as service, Tokens, ACCESS_SECONDS, AGENT_SECONDS, SCOPE},
};

async fn metadata(settings: Data<RuntimeSettings>) -> HttpResponse {
    let target = settings.remote_target();
    let api = target.api_url();
    HttpResponse::Ok().json(json!({
        "issuer": api,
        "authorization_endpoint": format!("{}/user/connect-app", target.pages_url()),
        "token_endpoint": format!("{api}/v1/oauth/token"),
        "registration_endpoint": format!("{api}/v1/oauth/register"),
        "scopes_supported": [SCOPE],
        "response_types_supported": ["code"],
        "response_modes_supported": ["query"],
        "grant_types_supported": ["authorization_code", "refresh_token"],
        "code_challenge_methods_supported": ["S256"],
        "token_endpoint_auth_methods_supported": ["none"],
        "authorization_response_iss_parameter_supported": true,
    }))
}

/// OAuth's own form of an error.
fn refuse(error: &str, description: &str) -> HttpResponse {
    HttpResponse::BadRequest()
        .insert_header((header::CACHE_CONTROL, "no-store"))
        .json(json!({ "error": error, "error_description": description }))
}

#[derive(Deserialize)]
struct Registration {
    #[serde(default)]
    client_name: Option<String>,
    #[serde(default)]
    redirect_uris: Vec<String>,
}

async fn register(
    settings: Data<RuntimeSettings>,
    req: Json<Registration>,
) -> Result<HttpResponse, Error> {
    let Registration {
        client_name,
        redirect_uris,
    } = req.into_inner();
    let registered = service::register(
        &settings.token_secret,
        client_name.as_deref(),
        redirect_uris,
    )?;
    let Some((client_id, client)) = registered else {
        return Ok(refuse(
            "invalid_redirect_uri",
            "Each redirect_uri has to be an https address, or one on the person's own computer",
        ));
    };
    Ok(HttpResponse::Created()
        .insert_header((header::CACHE_CONTROL, "no-store"))
        .json(json!({
            "client_id": client_id,
            "client_name": client.name,
            "redirect_uris": client.redirect_uris,
            "grant_types": ["authorization_code", "refresh_token"],
            "response_types": ["code"],
            "token_endpoint_auth_method": "none",
            "scope": SCOPE,
        })))
}

#[derive(Deserialize)]
struct TokenRequest {
    grant_type: String,
    client_id: Option<String>,
    code: Option<String>,
    redirect_uri: Option<String>,
    code_verifier: Option<String>,
    refresh_token: Option<String>,
    resource: Option<String>,
}

async fn token(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    req: Form<TokenRequest>,
) -> Result<HttpResponse, Error> {
    let req = req.into_inner();
    let key = &settings.token_secret;
    let is_ours = |resource: &String| service::is_our_mcp(settings.remote_target(), resource);
    if !req.resource.as_ref().is_none_or(is_ours) {
        return Ok(refuse("invalid_target", "Not a server of Jigzi's"));
    }
    let Some(client_id) = req.client_id else {
        return Ok(refuse("invalid_request", "client_id is missing"));
    };
    let tokens = match req.grant_type.as_str() {
        "authorization_code" => {
            let (Some(code), Some(redirect_uri), Some(verifier)) =
                (req.code, req.redirect_uri, req.code_verifier)
            else {
                return Ok(refuse(
                    "invalid_request",
                    "code, redirect_uri or code_verifier is missing",
                ));
            };
            service::redeem_code(&db, key, &client_id, &code, &redirect_uri, &verifier).await?
        }
        "refresh_token" => {
            let Some(old) = req.refresh_token else {
                return Ok(refuse("invalid_request", "refresh_token is missing"));
            };
            service::refresh(&db, key, &client_id, &old).await?
        }
        _ => {
            return Ok(refuse(
                "unsupported_grant_type",
                "Not a grant that is used here",
            ))
        }
    };
    let Some(Tokens { access, refresh }) = tokens else {
        return Ok(refuse(
            "invalid_grant",
            "The access has ended. The person has to connect the app again",
        ));
    };
    Ok(HttpResponse::Ok()
        .insert_header((header::CACHE_CONTROL, "no-store"))
        .json(json!({
            "access_token": access,
            "token_type": "Bearer",
            "expires_in": ACCESS_SECONDS,
            "refresh_token": refresh,
            "scope": SCOPE,
        })))
}

async fn exchange(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    req: HttpRequest,
) -> Result<HttpResponse, Error> {
    let agent = match token_from_header(req.headers()) {
        Some(access) => service::exchange(&db, &settings.token_secret, &access).await?,
        None => None,
    };
    let Some(agent) = agent else {
        return Ok(HttpResponse::build(StatusCode::UNAUTHORIZED).finish());
    };
    Ok(HttpResponse::Ok()
        .insert_header((header::CACHE_CONTROL, "no-store"))
        .json(json!({ "token": agent, "expires_in": AGENT_SECONDS })))
}

pub fn configure(cfg: &mut ServiceConfig) {
    cfg.route(
        "/.well-known/oauth-authorization-server",
        web::get().to(metadata),
    )
    .route("/v1/oauth/register", web::post().to(register))
    .route("/v1/oauth/token", web::post().to(token))
    .route("/v1/oauth/exchange", web::post().to(exchange));
}
