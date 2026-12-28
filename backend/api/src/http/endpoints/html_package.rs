//! Custom Activities: uploading a folder of web files, its check, and the admin side.
//!
//! - Not configured (no storage or no `ANTHROPIC_API_KEY`): 501.
//! - `/v1/html-package/{id}/run` is for the Cloud Tasks queue. It needs no sign-in, because it only does what the
//!   package's uploader already asked for, once: it does nothing for any other package.
//! - The source of an activity is reached only through its JIG, by who can edit that. Its check has a route of its own
//!   for the queue, so that a version of this API that doesn't know sources never checks one as an activity.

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
            HtmlPackageLimitsResponse, HtmlPackagePromptResponse, HtmlPackageResponse,
            HtmlPackageSource, HtmlPackageSourceDownloadResponse, HtmlPackageSourceResponse,
            HtmlPackageStatus, MAX_DOLLAR_LIMIT, MAX_PROMPT_CHARS, MAX_UPLOAD_LIMIT,
        },
        jig::JigId,
        module::{ModuleId, ModuleKind},
        user::UserId,
    },
};
use sqlx::PgPool;

use crate::{
    db::{
        html_package::{
            self as db,
            source::{self, Activity},
            Package, PackageKind,
        },
        tracing_alphabet::is_admin,
        visibility,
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
/// How long the address of a source works
const DOWNLOAD_TIME: Duration = Duration::from_mins(5);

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
            (Some(s3), Some(reader), Some(judge)) => Ok(Self {
                remote_target,
                s3,
                reviewers: Reviewers { reader, judge },
            }),
            _ => Err(Error::DisabledService),
        }
    }

    pub(super) fn store(&self) -> &s3::Client {
        &self.s3
    }

    /// An upload costs money, so hiding Custom Activities stops it too. A source needs no such
    /// question: it belongs to an activity that is there.
    pub(super) async fn check_can_upload(&self, db: &PgPool, user: UserId) -> Result<(), Error> {
        let kind = ModuleKind::HtmlPackage;
        if visibility::can_make(db, self.remote_target, user, kind).await? {
            return Ok(());
        }
        let message = "Custom Activities aren't available right now";
        Err(Error::Conflict(message.to_owned()))
    }

    async fn run(&self, db: &PgPool, id: HtmlPackageId, kind: PackageKind) -> Result<(), Error> {
        let browser = CloudBrowser::new(self.remote_target);
        let store: &s3::Client = &self.s3;
        let checker = Checker {
            db,
            store,
            browser: &browser,
            reviewers: &self.reviewers,
        };
        checker.run(id, kind).await
    }
}

/// Have the queue send the package to the route that checks it.
async fn enqueue(
    queue: &str,
    remote_target: RemoteTarget,
    token: &str,
    id: HtmlPackageId,
    kind: PackageKind,
) -> anyhow::Result<()> {
    let path = match kind {
        PackageKind::Activity => format!("/v1/html-package/{}/run", id.0),
        PackageKind::Source => format!("/v1/html-package-source/{}/run", id.0),
    };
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
    kind: PackageKind,
) -> Result<(), Error> {
    let remote_target = services.remote_target;
    let Some(queue) = remote_target.html_packages_queue() else {
        let db = db.clone();
        actix_web::rt::spawn(async move {
            if let Err(err) = services.run(&db, id, kind).await {
                log::error!("the check of a package failed: {err:?}");
            }
        });
        return Ok(());
    };
    let enqueued = async {
        let token = gcp.context("no Google Cloud token")?.fetch_token().await?;
        enqueue(queue, remote_target, &token, id, kind).await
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
    kind: PackageKind,
) -> Result<(), Error> {
    if service::request_check(db, id).await? {
        start(db, services, gcp, id, kind).await?;
    }
    Ok(())
}

/// The package, if it is the user's. For anyone else it doesn't exist, except for admins.
async fn package_of(db: &PgPool, user: UserId, id: HtmlPackageId) -> Result<Package, Error> {
    let package = db::get(db, id).await?.ok_or(Error::NotFound)?;
    if package.kind != PackageKind::Activity {
        return Err(Error::NotFound);
    }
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
    services.check_can_upload(&db, user).await?;
    let is_admin = is_admin(&db, user).await?;
    let store: &s3::Client = &services.s3;
    let created = service::create(&db, store, user, is_admin, None, req.into_inner()).await?;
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
    start_check(&db, services, gcp, id, PackageKind::Activity).await?;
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
    let id = id.into_inner();
    services.run(&db, id, PackageKind::Activity).await?;
    Ok(HttpResponse::NoContent().finish())
}

/// The activity, if the user may have its source.
pub(super) async fn editable_activity(
    db: &PgPool,
    user: UserId,
    (jig, module): (JigId, ModuleId),
) -> Result<Activity, Error> {
    if !source::can_edit(db, user, jig).await? {
        return Err(Error::NotFound);
    }
    source::find_activity(db, jig, module)
        .await?
        .ok_or(Error::NotFound)
}

pub(super) async fn source_response(
    db: &PgPool,
    activity: Activity,
) -> Result<HtmlPackageSourceResponse, Error> {
    let link = source::get(db, activity.place).await?;
    let get = |id: Option<HtmlPackageId>| async move {
        match id {
            Some(id) => db::get(db, id).await,
            None => Ok(None),
        }
    };
    let source = get(link.source).await?.map(|package| HtmlPackageSource {
        id: package.id,
        name: package.name,
        file_count: package.files.len() as u32,
        total_bytes: package.files.iter().map(|file| file.size).sum(),
        created_at: package.created_at,
        // A source can also be there before its activity.
        is_older: activity.package.is_some() && link.package != activity.package,
        is_disabled: package.status != HtmlPackageStatus::Approved,
    });
    Ok(HtmlPackageSourceResponse {
        source,
        upload: get(link.upload).await?.map(response),
    })
}

/// The source that passed its check.
pub(super) async fn source_of(db: &PgPool, activity: Activity) -> Result<Package, Error> {
    let link = source::get(db, activity.place).await?;
    let id = link.source.ok_or(Error::NotFound)?;
    db::get(db, id).await?.ok_or(Error::NotFound)
}

/// An address for the zip of the source
pub(super) async fn source_address(
    db: &PgPool,
    services: &Services,
    activity: Activity,
) -> Result<HtmlPackageSourceDownloadResponse, Error> {
    let package = source_of(db, activity).await?;
    let url = service::source_url(services.store(), &package, DOWNLOAD_TIME).await?;
    Ok(HtmlPackageSourceDownloadResponse { url })
}

async fn get_source(
    db: Data<PgPool>,
    auth: TokenUser,
    path: Path<(JigId, ModuleId)>,
) -> Result<Json<HtmlPackageSourceResponse>, Error> {
    let activity = editable_activity(&db, auth.user_id(), path.into_inner()).await?;
    Ok(Json(source_response(&db, activity).await?))
}

async fn create_source(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    s3: Option<ServiceData<s3::Client>>,
    auth: TokenUser,
    path: Path<(JigId, ModuleId)>,
    req: Json<<api::CreateSource as ApiEndpoint>::Req>,
) -> Result<Json<HtmlPackageCreateResponse>, Error> {
    let services = Services::new(&settings, s3)?;
    let user = auth.user_id();
    let activity = editable_activity(&db, user, path.into_inner()).await?;
    let is_admin = is_admin(&db, user).await?;
    let req = req.into_inner();
    let created =
        service::create(&db, services.store(), user, is_admin, Some(activity), req).await?;
    Ok(Json(created))
}

async fn check_source(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    s3: Option<ServiceData<s3::Client>>,
    gcp: Option<ServiceData<GcpAccessKeyStore>>,
    auth: TokenUser,
    path: Path<(JigId, ModuleId)>,
) -> Result<Json<HtmlPackageSourceResponse>, Error> {
    let services = Services::new(&settings, s3)?;
    let activity = editable_activity(&db, auth.user_id(), path.into_inner()).await?;
    let link = source::get(&db, activity.place).await?;
    let upload = link.upload.ok_or(Error::NotFound)?;
    start_check(&db, services, gcp, upload, PackageKind::Source).await?;
    Ok(Json(source_response(&db, activity).await?))
}

async fn delete_source(
    db: Data<PgPool>,
    auth: TokenUser,
    path: Path<(JigId, ModuleId)>,
    req: Json<<api::DeleteSource as ApiEndpoint>::Req>,
) -> Result<HttpResponse, Error> {
    let activity = editable_activity(&db, auth.user_id(), path.into_inner()).await?;
    source::remove(&db, activity.place, req.upload).await?;
    Ok(HttpResponse::NoContent().finish())
}

async fn download_source(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    s3: Option<ServiceData<s3::Client>>,
    auth: TokenUser,
    path: Path<(JigId, ModuleId)>,
) -> Result<Json<HtmlPackageSourceDownloadResponse>, Error> {
    let services = Services::new(&settings, s3)?;
    let activity = editable_activity(&db, auth.user_id(), path.into_inner()).await?;
    Ok(Json(source_address(&db, &services, activity).await?))
}

async fn copy_source(
    db: Data<PgPool>,
    auth: TokenUser,
    path: Path<(JigId, ModuleId)>,
    req: Json<<api::CopySource as ApiEndpoint>::Req>,
) -> Result<HttpResponse, Error> {
    let user = auth.user_id();
    let to = editable_activity(&db, user, path.into_inner()).await?.place;
    let jig = source::find_jig(&db, req.from_module_id).await?;
    let original = (jig.ok_or(Error::NotFound)?, req.from_module_id);
    let from = editable_activity(&db, user, original).await?.place;
    let pair = (from.activity, to.activity);
    source::copy(&**db, from.jig, to.jig, &[pair]).await?;
    Ok(HttpResponse::NoContent().finish())
}

async fn run_source(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    s3: Option<ServiceData<s3::Client>>,
    id: Path<HtmlPackageId>,
) -> Result<HttpResponse, Error> {
    let services = Services::new(&settings, s3)?;
    let id = id.into_inner();
    services.run(&db, id, PackageKind::Source).await?;
    // It can wait for the next check of a source.
    if let Err(err) = service::delete_unused_sources(&db, services.store()).await {
        log::error!("old sources couldn't be deleted: {err:?}");
    }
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
    let kind = db::get(&db, id).await?.ok_or(Error::NotFound)?.kind;
    start(&db, services, gcp, id, kind).await?;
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

async fn get_limits(
    db: Data<PgPool>,
    _auth: TokenUserWithScope<ScopeAdmin>,
) -> Result<Json<HtmlPackageLimitsResponse>, Error> {
    Ok(Json(db::limits_and_use(&db).await?))
}

async fn update_limits(
    db: Data<PgPool>,
    _auth: TokenUserWithScope<ScopeAdmin>,
    limits: Json<<api::UpdateLimits as ApiEndpoint>::Req>,
) -> Result<Json<HtmlPackageLimitsResponse>, Error> {
    if limits.max_uploads.is_some_and(|max| max > MAX_UPLOAD_LIMIT) {
        return Err(Error::BadRequest(format!(
            "The limit can be at most {MAX_UPLOAD_LIMIT} uploads"
        )));
    }
    if limits.max_user_dollars.max(limits.max_total_dollars) > MAX_DOLLAR_LIMIT {
        return Err(Error::BadRequest(format!(
            "A budget can be at most ${MAX_DOLLAR_LIMIT}"
        )));
    }
    db::save_limits(&db, &limits).await?;
    Ok(Json(db::limits_and_use(&db).await?))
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
        "/v1/html-package-source/{id}/run",
        web::post().to(run_source),
    )
    .route(
        <api::CreateSource as ApiEndpoint>::Path::PATH,
        api::CreateSource::METHOD.route().to(create_source),
    )
    .route(
        <api::GetSource as ApiEndpoint>::Path::PATH,
        api::GetSource::METHOD.route().to(get_source),
    )
    .route(
        <api::DeleteSource as ApiEndpoint>::Path::PATH,
        api::DeleteSource::METHOD.route().to(delete_source),
    )
    .route(
        <api::CheckSource as ApiEndpoint>::Path::PATH,
        api::CheckSource::METHOD.route().to(check_source),
    )
    .route(
        <api::DownloadSource as ApiEndpoint>::Path::PATH,
        api::DownloadSource::METHOD.route().to(download_source),
    )
    .route(
        <api::CopySource as ApiEndpoint>::Path::PATH,
        api::CopySource::METHOD.route().to(copy_source),
    )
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
    )
    .route(
        <api::GetLimits as ApiEndpoint>::Path::PATH,
        api::GetLimits::METHOD.route().to(get_limits),
    )
    .route(
        <api::UpdateLimits as ApiEndpoint>::Path::PATH,
        api::UpdateLimits::METHOD.route().to(update_limits),
    );
}
