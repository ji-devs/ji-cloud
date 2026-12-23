use crate::db::{
    asset_allows_unsigned_play, get_course_metadata, get_jig_metadata, get_playlist_metadata,
    jig_is_not_embeddable, AssetMetadata,
};
use actix_web::{
    error::{ErrorForbidden, ErrorInternalServerError},
    http::header::{HeaderName, HeaderValue},
    web::{Data, Path},
    HttpRequest, HttpResponse,
};
use ji_core::{settings::RuntimeSettings, url_signature::verify_signed_url};
use paseto::TimeBackend;
use reqwest::Url;
use serde::Deserialize;
use shared::{
    config::RemoteTarget,
    domain::{
        asset::AssetId,
        course::CourseId,
        jig::JigId,
        playlist::PlaylistId,
        session::auth_cookie_name,
        user::{UserId, UserScope},
    },
};
use sqlx::PgPool;
use std::borrow::Cow;
use std::str::FromStr;

use askama::Template;

const DEFAULT_DESCRIPTION: &str = "Jigzi is a game-creation tool and crowd-sourcing platform which currently holds thousands of educational activities that teach children about Judaism, Hebrew, Israel and their culture in an engaging and interactive way. Educators can use current games, as well as create their own to complement their curriculum at any level and any language. The creation tool includes a huge collection of educational clipart that updates constantly.";
const DEFAULT_KEYWORDS: &str = "Jigzi, Judaism, Hebrew, educational, teaching, interactive";
const AUTHORIZED_FOOTER: &str = "authorized";

#[derive(Deserialize)]
struct AuthorizedTokenClaims {
    sub: String,
}

#[derive(Debug, Clone, PartialEq, Copy, Eq, serde::Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum ModuleAssetPageKind {
    Edit,
    Play,
}

impl ModuleAssetPageKind {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Edit => "edit",
            Self::Play => "play",
        }
    }
}

#[derive(Eq, PartialEq, Clone)]
pub enum SpaPage {
    Home,
    User,
    Community,
    Admin,
    Kids,
    Classroom,
    Asset(ModuleAssetPageKind),
    Module(String, ModuleAssetPageKind),
    Dev(String),
    LegacyJig,
}

impl SpaPage {
    pub fn as_str(&self) -> Cow<'static, str> {
        match self {
            Self::Home => Cow::Borrowed("home"),
            Self::User => Cow::Borrowed("user"),
            Self::Community => Cow::Borrowed("community"),
            Self::Admin => Cow::Borrowed("admin"),
            Self::Kids => Cow::Borrowed("kids"),
            Self::Classroom => Cow::Borrowed("classroom"),
            Self::Asset(page_kind) => Cow::Owned(format!("asset/{}", page_kind.as_str())),
            Self::Module(kind, page_kind) => {
                Cow::Owned(format!("module/{}/{}", kind, page_kind.as_str()))
            }
            Self::Dev(path) => Cow::Owned(format!("dev/{}", path)),
            Self::LegacyJig => Cow::Borrowed("legacy/play"),
        }
    }
}

#[derive(Template)]
#[template(path = "spa.html")]
struct SpaPageInfo {
    app_js: String,
    app_css: String,
    app_favicon: String,
    app_custom_elements_js: String,
    metadata: Option<Metadata>,
    firebase: bool,
    google_maps_url: Option<String>,
    local_dev: bool,
    include_hubspot: bool,
    /// Whether outside services may measure visits. Never on the students' pages, which show
    /// children's names and open with a card's secret in the address.
    tracking: bool,
    is_release: bool,
}

pub struct Metadata {
    title: String,
    description: String,
    keywords: String,
    url: String,
    image_url: Option<String>,
}

/// Optional override for the base URL the app bundles load from, for a pages
/// service that serves a different frontend build (e.g. from a prefix in the
/// frontend bucket). Unset or empty means the target's own frontend URL.
const ENV_FRONTEND_URL: &str = "PAGES_FRONTEND_URL";

fn spa_bundle_url(settings: &RuntimeSettings, app: &str, path: &str) -> String {
    match std::env::var(ENV_FRONTEND_URL) {
        Ok(base) if !base.trim().is_empty() => {
            format!("{}/{}/{}", base.trim().trim_end_matches('/'), app, path)
        }
        _ => settings.remote_target().spa_url(app, path),
    }
}

fn spa_template(
    settings: &RuntimeSettings,
    spa: SpaPage,
    metadata: Option<Metadata>,
) -> actix_web::Result<HttpResponse> {
    let tracking = spa != SpaPage::Kids;
    spa_template_with(settings, spa, metadata, tracking)
}

/// Whether a page plays a JIG that a student made. Only those are opened as a draft for a student:
/// play codes always open the live copy.
fn is_students_jig(req: &HttpRequest) -> bool {
    let has = |wanted| req.query_string().split('&').any(|param| param == wanted);
    has("is_student=true") && has("draft_or_live=draft")
}

fn spa_template_with(
    settings: &RuntimeSettings,
    spa: SpaPage,
    metadata: Option<Metadata>,
    tracking: bool,
) -> actix_web::Result<HttpResponse> {
    let google_maps_url = match spa {
        // todo: `Cow::borrowed` ('static)
        SpaPage::User | SpaPage::Community => {
            Some(settings.remote_target().google_maps_url().to_owned())
        }
        _ => None,
    };

    let info = SpaPageInfo {
        app_js: spa_bundle_url(settings, &spa.as_str(), "js/index.js"),
        app_css: settings.remote_target().static_url("head.css"),
        app_favicon: settings.remote_target().static_url("favicon.ico"),
        app_custom_elements_js: spa_bundle_url(
            settings,
            &spa.as_str(),
            "elements/custom-elements.js",
        ),
        metadata,
        firebase: matches!(spa, SpaPage::User),
        google_maps_url,
        local_dev: settings.is_local(),
        is_release: matches!(settings.remote_target(), RemoteTarget::Release),
        tracking,
        include_hubspot: match spa {
            SpaPage::Asset(ModuleAssetPageKind::Play) => false,
            SpaPage::Module(_, _) => false,
            SpaPage::LegacyJig => false,
            _ => true,
        },
    };

    let info = info.render().map_err(ErrorInternalServerError)?;

    let mut response = HttpResponse::Ok();

    if matches!(spa, SpaPage::Asset(_) | SpaPage::Module(_, _)) {
        response.append_header(("Vary", "Sec-Fetch-Dest, Referer"));
    }

    Ok(response.body(info))
}

pub async fn home_template(settings: Data<RuntimeSettings>) -> actix_web::Result<HttpResponse> {
    spa_template(&settings, SpaPage::Home, None)
}

pub async fn user_template(settings: Data<RuntimeSettings>) -> actix_web::Result<HttpResponse> {
    spa_template(&settings, SpaPage::User, None)
}

pub async fn community_template(
    settings: Data<RuntimeSettings>,
) -> actix_web::Result<HttpResponse> {
    spa_template(&settings, SpaPage::Community, None)
}

pub async fn kids_template(settings: Data<RuntimeSettings>) -> actix_web::Result<HttpResponse> {
    spa_template(&settings, SpaPage::Kids, None)
}

/// A student's JIG, for their family. The link's secret is after the `#`, so it isn't seen here.
pub async fn family_template(settings: Data<RuntimeSettings>) -> actix_web::Result<HttpResponse> {
    let mut page = spa_template(&settings, SpaPage::Kids, None)?;
    page.headers_mut().insert(
        HeaderName::from_static("x-robots-tag"),
        HeaderValue::from_static("noindex"),
    );
    Ok(page)
}

pub async fn classroom_template(
    settings: Data<RuntimeSettings>,
) -> actix_web::Result<HttpResponse> {
    spa_template(&settings, SpaPage::Classroom, None)
}

pub async fn admin_template(settings: Data<RuntimeSettings>) -> actix_web::Result<HttpResponse> {
    spa_template(&settings, SpaPage::Admin, None)
}

pub async fn asset_template(
    settings: Data<RuntimeSettings>,
    db: Data<PgPool>,
    req: HttpRequest,
    path: Path<(ModuleAssetPageKind, String)>,
) -> actix_web::Result<HttpResponse> {
    let (page_kind, asset_path) = path.into_inner();

    if let Some(AssetId::JigId(jig_id)) = asset_id_from_asset_path(&asset_path) {
        if is_iframe(&req)
            && !has_same_host_referrer(&req)
            && jig_is_not_embeddable(&db, jig_id)
                .await
                .map_err(ErrorInternalServerError)?
        {
            return Err(ErrorForbidden("Embedding this JIG is not allowed"));
        }
    }

    let metadata = load_asset_spa_metadata(&settings, &db, &req, page_kind, &asset_path).await;

    let debug = req
        .query_string()
        .split('&')
        .any(|param| param == "debug=1");

    if (settings.enable_url_signature_verification || debug)
        && page_kind == ModuleAssetPageKind::Play
    {
        let path_and_query = req
            .uri()
            .path_and_query()
            .map(|pq| pq.as_str())
            .unwrap_or(req.uri().path());
        let path_and_query = if debug {
            // Manually added debug flags are not part of the signed URL.
            let query = req
                .query_string()
                .split('&')
                .filter(|param| *param != "debug=1")
                .collect::<Vec<_>>()
                .join("&");
            Cow::Owned(if query.is_empty() {
                req.uri().path().to_owned()
            } else {
                format!("{}?{}", req.uri().path(), query)
            })
        } else {
            Cow::Borrowed(path_and_query)
        };

        if verify_signed_url(&path_and_query, &settings.token_secret).is_none()
            && !can_view_unsigned_play_url(&settings, &db, &req, &asset_path).await
        {
            return Err(ErrorForbidden("Invalid or missing signature"));
        }
    }

    spa_template_with(
        &settings,
        SpaPage::Asset(page_kind),
        metadata,
        !is_students_jig(&req),
    )
}

pub async fn legacy_template(
    settings: Data<RuntimeSettings>,
    _path: Path<String>, // (jig_id)
) -> actix_web::Result<HttpResponse> {
    spa_template(&settings, SpaPage::LegacyJig, None)
}

pub async fn legacy_template_with_module(
    settings: Data<RuntimeSettings>,
    _path: Path<(String, String)>, // (_jig_id, _module_id)
) -> actix_web::Result<HttpResponse> {
    spa_template(&settings, SpaPage::LegacyJig, None)
}

pub async fn module_template(
    settings: Data<RuntimeSettings>,
    req: HttpRequest,
    path: Path<(String, ModuleAssetPageKind, String)>,
) -> actix_web::Result<HttpResponse> {
    let (module_kind, page_kind, asset_path) = path.into_inner();

    if asset_path.starts_with("jig/") && is_iframe(&req) && !has_same_host_referrer(&req) {
        return Err(ErrorForbidden(
            "JIG modules must be embedded on the same host",
        ));
    }

    spa_template_with(
        &settings,
        SpaPage::Module(module_kind, page_kind),
        None,
        !is_students_jig(&req),
    )
}

fn is_iframe(req: &HttpRequest) -> bool {
    req.headers()
        .get("sec-fetch-dest")
        .map_or(false, |value| value == "iframe")
}

fn has_same_host_referrer(req: &HttpRequest) -> bool {
    let Some(referrer) = req
        .headers()
        .get("referer")
        .and_then(|value| value.to_str().ok())
        .and_then(|value| Url::parse(value).ok())
    else {
        return false;
    };

    let Ok(pages_url) = Url::parse(&format!("https://{}", req.connection_info().host())) else {
        return false;
    };

    referrer.host_str().is_some() && referrer.host_str() == pages_url.host_str()
}

async fn can_view_unsigned_play_url(
    settings: &RuntimeSettings,
    db: &PgPool,
    req: &HttpRequest,
    asset_path: &str,
) -> bool {
    if let Some(asset_id) = asset_id_from_asset_path(asset_path) {
        if asset_allows_unsigned_play(db, asset_id)
            .await
            .unwrap_or(false)
        {
            return true;
        }
    }

    let Some(user_id) = auth_user_id(settings, db, req).await else {
        return false;
    };

    let Ok(is_admin) = user_has_admin_asset_access(db, user_id).await else {
        return false;
    };

    if is_admin {
        return true;
    }

    let Some(asset_id) = asset_id_from_asset_path(asset_path) else {
        return false;
    };

    user_owns_asset(db, asset_id, user_id)
        .await
        .unwrap_or(false)
}

async fn auth_user_id(
    settings: &RuntimeSettings,
    db: &PgPool,
    req: &HttpRequest,
) -> Option<UserId> {
    let token_string = req
        .cookie(auth_cookie_name(settings.remote_target()))?
        .value()
        .to_owned();
    let token = paseto::validate_local_token(
        &token_string,
        Some(AUTHORIZED_FOOTER),
        settings.token_secret.as_ref(),
        &TimeBackend::Chrono,
    )
    .ok()?;
    let claims: AuthorizedTokenClaims = serde_json::from_value(token).ok()?;

    let session_info = sqlx::query!(
        r#"
select user_id as "user_id: UserId"
from session
where token = $1
  and expires_at < now() is not true
  and (scope_mask & $2) = $2
  and (
      impersonator_id is null
      or exists(select 1 from user_scope where user_scope.user_id = impersonator_id and user_scope.scope = $3)
  )
"#,
        &claims.sub,
        1i16,
        UserScope::Admin as i16,
    )
    .fetch_optional(db)
    .await
    .ok()??;

    Some(session_info.user_id)
}

async fn user_has_admin_asset_access(db: &PgPool, user_id: UserId) -> sqlx::Result<bool> {
    let res = sqlx::query!(
        r#"
select exists(
    select 1
    from user_scope
    where user_id = $1
      and scope = any($2)
) as "exists!"
"#,
        user_id.0,
        &[UserScope::Admin as i16, UserScope::AdminAsset as i16]
    )
    .fetch_one(db)
    .await?;

    Ok(res.exists)
}

async fn user_owns_asset(db: &PgPool, asset_id: AssetId, user_id: UserId) -> sqlx::Result<bool> {
    let user_id = user_id.0;

    match asset_id {
        AssetId::JigId(jig_id) => {
            let res = sqlx::query!(
                r#"
select exists(
    select 1
    from jig
    where id = $1
      and (creator_id = $2 or author_id = $2)
) as "exists!"
"#,
                jig_id.0,
                user_id,
            )
            .fetch_one(db)
            .await?;

            Ok(res.exists)
        }
        AssetId::PlaylistId(playlist_id) => {
            let res = sqlx::query!(
                r#"
select exists(
    select 1
    from playlist
    where id = $1
      and (creator_id = $2 or author_id = $2)
) as "exists!"
"#,
                playlist_id.0,
                user_id,
            )
            .fetch_one(db)
            .await?;

            Ok(res.exists)
        }
        AssetId::CourseId(course_id) => {
            let res = sqlx::query!(
                r#"
select exists(
    select 1
    from course
    where id = $1
      and (creator_id = $2 or author_id = $2)
) as "exists!"
"#,
                course_id.0,
                user_id,
            )
            .fetch_one(db)
            .await?;

            Ok(res.exists)
        }
        AssetId::ResourceId(_) => Ok(false),
    }
}

pub async fn dev_template(
    settings: Data<RuntimeSettings>,
    path: Path<String>,
) -> actix_web::Result<HttpResponse> {
    spa_template(&settings, SpaPage::Dev(path.into_inner()), None)
}

async fn load_asset_spa_metadata(
    settings: &RuntimeSettings,
    db: &PgPool,
    req: &HttpRequest,
    page_kind: ModuleAssetPageKind,
    asset_path: &str,
) -> Option<Metadata> {
    if page_kind != ModuleAssetPageKind::Play {
        return None;
    }

    let asset_id = asset_id_from_asset_path(asset_path)?;
    let metadata = match load_asset_metadata(db, asset_id).await {
        Ok(Some(metadata)) => metadata,
        Ok(None) => return None,
        Err(err) => {
            log::warn!("failed to load asset metadata for {:?}: {}", asset_id, err);
            return None;
        }
    };

    Some(Metadata {
        title: metadata.display_name,
        description: match metadata.description.trim() {
            "" => DEFAULT_DESCRIPTION.to_owned(),
            description => description.to_owned(),
        },
        keywords: match metadata.other_keywords.trim() {
            "" => DEFAULT_KEYWORDS.to_owned(),
            keywords => format!("{DEFAULT_KEYWORDS}, {keywords}"),
        },
        url: format!("{}{}", settings.remote_target().pages_url(), req.uri()),
        image_url: metadata.cover_module_id.map(|module_id| {
            format!(
                "{}/screenshot/{}/{}/full.jpg",
                settings.remote_target().uploads_url(),
                asset_id.uuid(),
                module_id,
            )
        }),
    })
}

fn asset_id_from_asset_path(asset_path: &str) -> Option<AssetId> {
    let mut parts = asset_path.split('/');

    match (parts.next(), parts.next()) {
        (Some("jig"), Some(jig_id)) => JigId::from_str(jig_id).ok().map(AssetId::JigId),
        (Some("playlist"), Some(playlist_id)) => PlaylistId::from_str(playlist_id)
            .ok()
            .map(AssetId::PlaylistId),
        (Some("course"), Some(course_id)) => {
            CourseId::from_str(course_id).ok().map(AssetId::CourseId)
        }
        _ => None,
    }
}

async fn load_asset_metadata(
    db: &PgPool,
    asset_id: AssetId,
) -> sqlx::Result<Option<AssetMetadata>> {
    match asset_id {
        AssetId::JigId(jig_id) => get_jig_metadata(db, jig_id).await,
        AssetId::PlaylistId(playlist_id) => get_playlist_metadata(db, playlist_id).await,
        AssetId::CourseId(course_id) => get_course_metadata(db, course_id).await,
        AssetId::ResourceId(_) => Ok(None),
    }
}
