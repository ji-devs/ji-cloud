//! Custom Activities: uploading a folder of web files, its check, and the admin side.
//!
//! - Not configured (no storage, no `ANTHROPIC_API_KEY`, or not switched on for this site): 501.
//! - `/v1/html-package/{id}/run` is for the Cloud Tasks queue. It needs no sign-in, because it only does what the
//!   package's uploader already asked for, once: it does nothing for any other package.

use std::time::Duration;

use actix_web::{
    web::{self, Data, Json, Path, Query, ServiceConfig},
    HttpResponse,
};
use anyhow::Context;
use ji_core::settings::RuntimeSettings;
use serde_json::json;
use shared::{
    api::{endpoints::html_package as api, ApiEndpoint, PathParts},
    config::RemoteTarget,
    domain::{
        html_package::{
            AdminHtmlPackageListResponse, HtmlPackageCreateResponse, HtmlPackageId,
            HtmlPackagePromptResponse, HtmlPackageResponse, HtmlPackageStatus, MAX_PROMPT_CHARS,
        },
        user::UserId,
    },
};
use sqlx::PgPool;

use crate::{
    db::{
        html_package::{self as db, Package},
        tracing_alphabet::is_admin,
    },
    error::HtmlPackage as Error,
    extractor::{ScopeAdmin, TokenUser, TokenUserWithScope},
    service::{
        ai_creator::AI_CREATOR_FAST_MODEL,
        claude_tools::ClaudeTools,
        html_package::{
            self as service, browser::CloudBrowser, review::Reviewers, review::DEFAULT_PROMPT,
            Checker,
        },
        s3, GcpAccessKeyStore, ServiceData,
    },
};

/// How long the queue waits for a check
const RUN_DEADLINE: Duration = Duration::from_mins(5);

/// What the routes need, or 501.
pub(super) struct Services {
    remote_target: RemoteTarget,
    s3: ServiceData<s3::Client>,
    reviewers: Reviewers<ClaudeTools>,
}

impl Services {
    pub(super) fn new(
        settings: &RuntimeSettings,
        s3: Option<ServiceData<s3::Client>>,
    ) -> Result<Self, Error> {
        let remote_target = settings.remote_target();
        let key = settings.anthropic_api_key.as_deref();
        let reader = ClaudeTools::new(key, AI_CREATOR_FAST_MODEL);
        let judge = ClaudeTools::from_settings(settings);
        match (s3, reader, judge) {
            (Some(s3), Some(reader), Some(judge)) if remote_target.html_packages_enabled() => {
                Ok(Self {
                    remote_target,
                    s3,
                    reviewers: Reviewers { reader, judge },
                })
            }
            _ => Err(Error::DisabledService),
        }
    }

    pub(super) fn store(&self) -> &s3::Client {
        &self.s3
    }

    async fn run(&self, db: &PgPool, id: HtmlPackageId) -> Result<(), Error> {
        let browser = CloudBrowser::new(self.remote_target);
        let store: &s3::Client = &self.s3;
        let checker = Checker {
            db,
            store,
            browser: &browser,
            reviewers: &self.reviewers,
        };
        checker.run(id).await
    }
}

/// Have the queue send the package to the route that checks it.
async fn enqueue(
    queue: &str,
    remote_target: RemoteTarget,
    token: &str,
    id: HtmlPackageId,
) -> anyhow::Result<()> {
    let path = format!("/v1/html-package/{}/run", id.0);
    let task = json!({
        "task": {
            "httpRequest": {
                "httpMethod": "POST",
                "url": format!("{}{path}", remote_target.api_assigned_url()),
            },
            "dispatchDeadline": format!("{}s", RUN_DEADLINE.as_secs()),
        }
    });
    let response = reqwest::Client::new()
        .post(format!(
            "https://cloudtasks.googleapis.com/v2/{queue}/tasks"
        ))
        .bearer_auth(token)
        .json(&task)
        .timeout(Duration::from_secs(20))
        .send()
        .await?;
    let status = response.status();
    anyhow::ensure!(status.is_success(), "Cloud Tasks answered {status}");
    Ok(())
}

/// Start the check of a package that is waiting for it.
async fn start(
    db: &Data<PgPool>,
    services: Services,
    gcp: Option<ServiceData<GcpAccessKeyStore>>,
    id: HtmlPackageId,
) -> Result<(), Error> {
    let remote_target = services.remote_target;
    let Some(queue) = remote_target.html_packages_queue() else {
        let db = db.clone();
        actix_web::rt::spawn(async move {
            if let Err(err) = services.run(&db, id).await {
                log::error!("the check of a package failed: {err:?}");
            }
        });
        return Ok(());
    };
    let enqueued = async {
        let token = gcp.context("no Google Cloud token")?.fetch_token().await?;
        enqueue(queue, remote_target, &token, id).await
    }
    .await;
    if let Err(err) = enqueued {
        service::check_not_started(db, id).await?;
        return Err(err.into());
    }
    Ok(())
}

/// Ask for the check of a package, unless it has one.
pub(super) async fn start_check(
    db: &Data<PgPool>,
    services: Services,
    gcp: Option<ServiceData<GcpAccessKeyStore>>,
    id: HtmlPackageId,
) -> Result<(), Error> {
    if service::request_check(db, id).await? {
        start(db, services, gcp, id).await?;
    }
    Ok(())
}

/// The package, if it is the user's. For anyone else it doesn't exist, except for admins.
async fn package_of(db: &PgPool, user: UserId, id: HtmlPackageId) -> Result<Package, Error> {
    let package = db::get(db, id).await?.ok_or(Error::NotFound)?;
    if package.author_id == Some(user) || is_admin(db, user).await? {
        Ok(package)
    } else {
        Err(Error::NotFound)
    }
}

pub(super) fn response(package: Package) -> HtmlPackageResponse {
    let is_rejected = package.status == HtmlPackageStatus::Rejected;
    HtmlPackageResponse {
        id: package.id,
        name: package.name,
        status: package.status,
        reasons: if is_rejected {
            package.report.reasons
        } else {
            Vec::new()
        },
    }
}

async fn create(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    s3: Option<ServiceData<s3::Client>>,
    auth: TokenUser,
    req: Json<<api::Create as ApiEndpoint>::Req>,
) -> Result<Json<HtmlPackageCreateResponse>, Error> {
    let services = Services::new(&settings, s3)?;
    let user = auth.user_id();
    let is_admin = is_admin(&db, user).await?;
    let store: &s3::Client = &services.s3;
    let created = service::create(&db, store, user, is_admin, req.into_inner()).await?;
    Ok(Json(created))
}

async fn get(
    db: Data<PgPool>,
    auth: TokenUser,
    id: Path<HtmlPackageId>,
) -> Result<Json<HtmlPackageResponse>, Error> {
    let package = package_of(&db, auth.user_id(), id.into_inner()).await?;
    Ok(Json(response(package)))
}

async fn check(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    s3: Option<ServiceData<s3::Client>>,
    gcp: Option<ServiceData<GcpAccessKeyStore>>,
    auth: TokenUser,
    id: Path<HtmlPackageId>,
) -> Result<Json<HtmlPackageResponse>, Error> {
    let services = Services::new(&settings, s3)?;
    let id = id.into_inner();
    package_of(&db, auth.user_id(), id).await?;
    start_check(&db, services, gcp, id).await?;
    let package = db::get(&db, id).await?.ok_or(Error::NotFound)?;
    Ok(Json(response(package)))
}

async fn run(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    s3: Option<ServiceData<s3::Client>>,
    id: Path<HtmlPackageId>,
) -> Result<HttpResponse, Error> {
    let services = Services::new(&settings, s3)?;
    services.run(&db, id.into_inner()).await?;
    Ok(HttpResponse::NoContent().finish())
}

async fn admin_list(
    db: Data<PgPool>,
    _auth: TokenUserWithScope<ScopeAdmin>,
    query: Query<<api::AdminList as ApiEndpoint>::Req>,
) -> Result<Json<AdminHtmlPackageListResponse>, Error> {
    let query = query.into_inner();
    let (packages, pages) = db::list(&db, query.status, query.page.unwrap_or(0)).await?;
    Ok(Json(AdminHtmlPackageListResponse { packages, pages }))
}

async fn admin_update(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    s3: Option<ServiceData<s3::Client>>,
    _auth: TokenUserWithScope<ScopeAdmin>,
    id: Path<HtmlPackageId>,
    req: Json<<api::AdminUpdate as ApiEndpoint>::Req>,
) -> Result<HttpResponse, Error> {
    let services = Services::new(&settings, s3)?;
    let store: &s3::Client = &services.s3;
    service::set_disabled(&db, store, id.into_inner(), req.disabled).await?;
    Ok(HttpResponse::NoContent().finish())
}

async fn admin_recheck(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    s3: Option<ServiceData<s3::Client>>,
    gcp: Option<ServiceData<GcpAccessKeyStore>>,
    _auth: TokenUserWithScope<ScopeAdmin>,
    id: Path<HtmlPackageId>,
) -> Result<HttpResponse, Error> {
    let services = Services::new(&settings, s3)?;
    let id = id.into_inner();
    let store: &s3::Client = &services.s3;
    service::request_recheck(&db, store, id).await?;
    start(&db, services, gcp, id).await?;
    Ok(HttpResponse::NoContent().finish())
}

async fn prompt_response(db: &PgPool) -> Result<HtmlPackagePromptResponse, Error> {
    let versions = db::prompts(db).await?;
    Ok(HtmlPackagePromptResponse {
        text: versions
            .first()
            .map_or_else(|| DEFAULT_PROMPT.to_owned(), |version| version.text.clone()),
        default_text: DEFAULT_PROMPT.to_owned(),
        versions,
    })
}

async fn get_prompt(
    db: Data<PgPool>,
    _auth: TokenUserWithScope<ScopeAdmin>,
) -> Result<Json<HtmlPackagePromptResponse>, Error> {
    Ok(Json(prompt_response(&db).await?))
}

async fn update_prompt(
    db: Data<PgPool>,
    auth: TokenUserWithScope<ScopeAdmin>,
    req: Json<<api::UpdatePrompt as ApiEndpoint>::Req>,
) -> Result<Json<HtmlPackagePromptResponse>, Error> {
    let text = req.into_inner().text;
    if text.trim().is_empty() {
        return Err(Error::BadRequest("The Safety Prompt can't be empty".into()));
    }
    if text.chars().count() > MAX_PROMPT_CHARS {
        return Err(Error::BadRequest(format!(
            "The Safety Prompt can have at most {MAX_PROMPT_CHARS} characters"
        )));
    }
    db::save_prompt(&db, &text, auth.claims.user_id).await?;
    Ok(Json(prompt_response(&db).await?))
}

pub fn configure(cfg: &mut ServiceConfig) {
    cfg.route(
        <api::Create as ApiEndpoint>::Path::PATH,
        api::Create::METHOD.route().to(create),
    )
    .route(
        <api::Get as ApiEndpoint>::Path::PATH,
        api::Get::METHOD.route().to(get),
    )
    .route(
        <api::Check as ApiEndpoint>::Path::PATH,
        api::Check::METHOD.route().to(check),
    )
    .route("/v1/html-package/{id}/run", web::post().to(run))
    .route(
        <api::AdminList as ApiEndpoint>::Path::PATH,
        api::AdminList::METHOD.route().to(admin_list),
    )
    .route(
        <api::AdminUpdate as ApiEndpoint>::Path::PATH,
        api::AdminUpdate::METHOD.route().to(admin_update),
    )
    .route(
        <api::AdminRecheck as ApiEndpoint>::Path::PATH,
        api::AdminRecheck::METHOD.route().to(admin_recheck),
    )
    .route(
        <api::GetPrompt as ApiEndpoint>::Path::PATH,
        api::GetPrompt::METHOD.route().to(get_prompt),
    )
    .route(
        <api::UpdatePrompt as ApiEndpoint>::Path::PATH,
        api::UpdatePrompt::METHOD.route().to(update_prompt),
    );
}
