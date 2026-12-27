//! What AI apps may do, through the MCP server: see `documentation/docs/architecture/how-it-runs/mcp.md`.
//!
//! These routes, and no others, open for an app's token ([`TokenAgent`]). They reach only the
//! person's own things, only drafts, and nothing here publishes or deletes a JIG. A route that is
//! added here is a thing that every connected app may do from then on.

use anyhow::Context;
use std::time::Duration;

use actix_web::web::{Data, Json, Path, Query, ServiceConfig};
use futures::TryStreamExt;
use ji_core::settings::RuntimeSettings;
use shared::{
    api::{endpoints::agent as api, ApiEndpoint, PathParts},
    domain::{
        agent::{
            AgentHtmlPackageCreateResponse, AgentImage, AgentImageSearchResponse, AgentJig,
            AgentJigListResponse, AgentModule, AGENT_IMAGES_PER_DAY, AGENT_MAX_MODULES,
        },
        asset::DraftOrLive,
        html_package::{
            HtmlPackageCreateRequest, HtmlPackageId, HtmlPackageResponse, HtmlPackageStatus,
        },
        image::{generate::ImageGenerateRequest, ImageFileKind, ImageId, ImageMetadata},
        jig::JigId,
        module::{
            body::{Body, Image},
            ModuleId, ModuleKind,
        },
        user::UserId,
    },
    error::ServiceKindError,
    media::{media_key, FileKind, MediaLibrary, PngImageFile},
};
use sqlx::PgPool;

use super::html_package as packages;
use crate::{
    db::{
        self,
        agent::DraftModule,
        html_package::{Package, PackageKind},
        jig::CreateJigError,
    },
    error::{Agent as Error, CreateWithMetadata, ImageGenerate, UpdateWithMetadata},
    extractor::TokenAgent,
    service::{
        ai_creator::AI_CREATOR_FAST_MODEL, claude_tools::ClaudeTools,
        html_package as package_service, image_dispatch::ImageDispatch, image_generate, s3,
        GcpAccessKeyStore, ServiceData,
    },
    share_url::{generate_jig_share_url, JigShareUrlOptions},
};

/// Pictures on one page of a search
const IMAGES_PER_PAGE: u32 = 20;
/// How long making a picture may take
const IMAGE_DEADLINE: Duration = Duration::from_secs(200);

// ---------- JIGs ----------

fn preview_url(settings: &RuntimeSettings, jig: JigId, module: Option<ModuleId>) -> String {
    generate_jig_share_url(
        settings,
        jig,
        JigShareUrlOptions {
            module_id: module,
            draft_or_live: DraftOrLive::Draft,
            play_token: None,
            players_name: None,
            is_student: true,
            quota: false,
            direction: None,
            scoring: None,
            drag_assist: None,
        },
    )
}

async fn read_jig(
    db: &PgPool,
    settings: &RuntimeSettings,
    user: UserId,
    id: JigId,
) -> Result<AgentJig, Error> {
    let mut txn = db.begin().await?;
    let draft = db::agent::own_draft(&mut txn, user, id)
        .await?
        .ok_or(Error::NotFound)?;
    let modules = db::agent::modules(&mut txn, draft).await?;
    txn.commit().await?;
    let jig = db::jig::get_one(db, id, DraftOrLive::Draft, Some(user), None)
        .await?
        .ok_or(Error::NotFound)?;
    let edit_url = format!(
        "{}/asset/edit/jig/{}",
        settings.remote_target().pages_url(),
        id.0
    );
    Ok(AgentJig {
        id,
        display_name: jig.jig_data.display_name,
        description: jig.jig_data.description,
        language: jig.jig_data.language,
        theme: jig.jig_data.theme,
        age_ranges: jig.jig_data.age_ranges,
        affiliations: jig.jig_data.affiliations,
        categories: jig.jig_data.categories,
        player_settings: jig.jig_data.default_player_settings,
        published_at: jig.published_at,
        is_assess_review: jig.jig_data.assess_review.is_some(),
        modules: modules
            .into_iter()
            .map(|module| AgentModule {
                preview_url: preview_url(settings, id, Some(module.id)),
                id: module.id,
                kind: module.kind,
                body: module.body,
                is_complete: module.is_complete,
                version: module.version,
            })
            .collect(),
        publish_url: format!("{edit_url}/publish"),
        edit_url,
        preview_url: preview_url(settings, id, None),
    })
}

/// Whether the person may change this JIG, and whether it stands still long enough to.
async fn check_can_edit(db: &PgPool, user: UserId, id: JigId) -> Result<(), Error> {
    let mut conn = db.acquire().await?;
    db::agent::own_draft(&mut conn, user, id)
        .await?
        .ok_or(Error::NotFound)?;
    drop(conn);
    db::jig::authz(db, user, Some(id))
        .await
        .map_err(Error::other)?;
    if db::ai_creator::is_building(db, id).await? {
        return Err(Error::Conflict(
            "The AI Creator is building this JIG. Try again when it has finished.".to_owned(),
        ));
    }
    Ok(())
}

async fn list_jigs(
    db: Data<PgPool>,
    TokenAgent(user): TokenAgent,
    query: Query<<api::ListJigs as ApiEndpoint>::Req>,
) -> Result<Json<AgentJigListResponse>, Error> {
    let query = query.into_inner();
    let q = query.q.unwrap_or_default();
    let (jigs, total) = db::agent::list(&db, user, q.trim(), query.page.unwrap_or(0)).await?;
    Ok(Json(AgentJigListResponse { jigs, total }))
}

async fn create_jig(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    TokenAgent(user): TokenAgent,
    req: Json<<api::CreateJig as ApiEndpoint>::Req>,
) -> Result<Json<AgentJig>, Error> {
    db::jig::authz(&db, user, None)
        .await
        .map_err(Error::other)?;
    let id = db::jig::create(
        &db,
        &req.display_name,
        &req.categories,
        &req.age_ranges,
        &req.affiliations,
        user,
        &req.language,
        &req.description,
        &req.default_player_settings,
    )
    .await
    .map_err(|err| match err {
        CreateJigError::LimitReached => Error::JigLimitReached,
        CreateJigError::Sqlx(err) => {
            Error::other(CreateWithMetadata::from(db::meta::handle_metadata_err(err)))
        }
        CreateJigError::DefaultModules(err) => err.into(),
        CreateJigError::InternalServerError(err) => err.into(),
    })?;
    Ok(Json(read_jig(&db, &settings, user, id).await?))
}

async fn get_jig(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    TokenAgent(user): TokenAgent,
    id: Path<JigId>,
) -> Result<Json<AgentJig>, Error> {
    Ok(Json(read_jig(&db, &settings, user, id.into_inner()).await?))
}

async fn update_jig(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    TokenAgent(user): TokenAgent,
    id: Path<JigId>,
    req: Json<<api::UpdateJig as ApiEndpoint>::Req>,
) -> Result<Json<AgentJig>, Error> {
    let id = id.into_inner();
    check_can_edit(&db, user, id).await?;
    db::jig::update_draft(
        &db,
        &settings.google_api_key,
        id,
        req.display_name.as_deref(),
        None,
        req.age_ranges.as_deref(),
        req.affiliations.as_deref(),
        req.language.as_deref(),
        req.description.as_deref(),
        req.player_settings.as_ref(),
        req.theme.as_ref(),
        None,
        None,
        None,
        None,
    )
    .await
    .map_err(|err: UpdateWithMetadata| Error::other(err))?;
    Ok(Json(read_jig(&db, &settings, user, id).await?))
}

// ---------- activities ----------

/// Kinds that people can't add either
fn is_retired(kind: ModuleKind) -> bool {
    matches!(kind, ModuleKind::Legacy | ModuleKind::ResourceCover)
}

/// The Custom Activity in a body
fn package_in(body: &Body) -> Option<HtmlPackageId> {
    match body {
        Body::HtmlPackage(data) => data.content.as_ref()?.package.as_ref().map(|it| it.id),
        _ => None,
    }
}

/// Whether an activity may have this Custom Activity: it has to be the person's own, and to have
/// passed its check. Not to be called with a transaction open, which already has a connection.
async fn is_package_ready(
    db: &PgPool,
    user: UserId,
    package: Option<HtmlPackageId>,
) -> Result<bool, Error> {
    let Some(id) = package else {
        return Ok(true);
    };
    Ok(db::html_package::get(db, id).await?.is_some_and(|package| {
        package.kind == PackageKind::Activity
            && package.author_id == Some(user)
            && package.status == HtmlPackageStatus::Approved
    }))
}

fn package_not_ready() -> Error {
    Error::bad("This Custom Activity isn't there, or hasn't passed its check yet")
}

fn find<'a>(
    modules: &'a [DraftModule],
    id: ModuleId,
    version: &str,
) -> Result<(usize, &'a DraftModule), Error> {
    let found = modules
        .iter()
        .enumerate()
        .find(|(_, module)| module.id == id);
    let (index, module) = found.ok_or(Error::NotFound)?;
    if module.version != version {
        return Err(Error::Conflict(
            "This activity was changed since you read it. Read the JIG again, and make your change to what is there now.".to_owned(),
        ));
    }
    Ok((index, module))
}

async fn create_module(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    TokenAgent(user): TokenAgent,
    id: Path<JigId>,
    req: Json<<api::CreateModule as ApiEndpoint>::Req>,
) -> Result<Json<AgentJig>, Error> {
    let (id, req) = (id.into_inner(), req.into_inner());
    check_can_edit(&db, user, id).await?;
    if !is_package_ready(&db, user, package_in(&req.body)).await? {
        return Err(package_not_ready());
    }
    let is_cover = req.body.kind() == ModuleKind::Cover;
    if is_retired(req.body.kind()) {
        return Err(Error::bad("This kind of activity can't be made any more"));
    }

    let mut txn = db.begin().await?;
    let draft = db::agent::own_draft(&mut txn, user, id)
        .await?
        .ok_or(Error::NotFound)?;
    let modules = db::agent::modules(&mut txn, draft).await?;
    if is_cover != modules.is_empty() {
        return Err(Error::bad(
            "A JIG has one cover, which is its first activity",
        ));
    }
    if modules.len() >= AGENT_MAX_MODULES {
        return Err(Error::bad(format!(
            "A JIG can have at most {AGENT_MAX_MODULES} activities"
        )));
    }
    if req.index == Some(0) && !is_cover {
        return Err(Error::bad("The first place is for the cover"));
    }
    let is_complete = req.body.is_complete();
    let module = db::jig::module::create_in(&mut txn, id, req.body, is_complete).await?;
    if req.index.is_some() {
        db::jig::module::update_in(&mut txn, id, module.id, None, req.index, None).await?;
    }
    txn.commit().await?;
    Ok(Json(read_jig(&db, &settings, user, id).await?))
}

async fn update_module(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    TokenAgent(user): TokenAgent,
    path: Path<(JigId, ModuleId)>,
    req: Json<<api::UpdateModule as ApiEndpoint>::Req>,
) -> Result<Json<AgentJig>, Error> {
    let ((id, module), req) = (path.into_inner(), req.into_inner());
    check_can_edit(&db, user, id).await?;
    let package = req.body.as_ref().and_then(package_in);
    let is_ready = is_package_ready(&db, user, package).await?;

    let mut txn = db.begin().await?;
    let draft = db::agent::own_draft(&mut txn, user, id)
        .await?
        .ok_or(Error::NotFound)?;
    let modules = db::agent::modules(&mut txn, draft).await?;
    let (index, current) = find(&modules, module, &req.version)?;
    if let Some(body) = &req.body {
        if body.kind() != current.kind {
            return Err(Error::bad(
                "An activity can't change into another kind. Remove it and add a new one.",
            ));
        }
        // One that is there already may stay, such as another person's in a copied JIG
        if !is_ready && package != current.body.as_ref().and_then(package_in) {
            return Err(package_not_ready());
        }
    }
    if req.index.is_some_and(|new| (new == 0) != (index == 0)) {
        return Err(Error::bad("The cover stays in the first place"));
    }
    let is_complete = req.body.as_ref().map(Body::is_complete);
    db::jig::module::update_in(
        &mut txn,
        id,
        module,
        req.body.as_ref(),
        req.index,
        is_complete,
    )
    .await?;
    txn.commit().await?;
    Ok(Json(read_jig(&db, &settings, user, id).await?))
}

async fn delete_module(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    TokenAgent(user): TokenAgent,
    path: Path<(JigId, ModuleId)>,
    req: Json<<api::DeleteModule as ApiEndpoint>::Req>,
) -> Result<Json<AgentJig>, Error> {
    let (id, module) = path.into_inner();
    check_can_edit(&db, user, id).await?;

    let mut txn = db.begin().await?;
    let draft = db::agent::own_draft(&mut txn, user, id)
        .await?
        .ok_or(Error::NotFound)?;
    let modules = db::agent::modules(&mut txn, draft).await?;
    let (index, _) = find(&modules, module, &req.version)?;
    if index == 0 {
        return Err(Error::bad("The cover can't be removed"));
    }
    db::jig::module::delete_in(&mut txn, id, module).await?;
    txn.commit().await?;
    Ok(Json(read_jig(&db, &settings, user, id).await?))
}

// ---------- pictures ----------

fn agent_image(
    settings: &RuntimeSettings,
    id: ImageId,
    lib: MediaLibrary,
    name: String,
) -> AgentImage {
    let thumbnail = media_key(lib, id.0, FileKind::ImagePng(PngImageFile::Thumbnail));
    AgentImage {
        image: Image {
            id,
            lib,
            kind: ImageFileKind::default(),
        },
        name,
        thumbnail_url: format!("{}/{thumbnail}", settings.remote_target().uploads_url()),
    }
}

async fn search_images(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    algolia: Option<ServiceData<crate::algolia::Client>>,
    TokenAgent(user): TokenAgent,
    query: Query<<api::SearchImages as ApiEndpoint>::Req>,
) -> Result<Json<AgentImageSearchResponse>, Error> {
    let disabled = || Error::other(ImageGenerate::DisabledService(ServiceKindError::Algolia));
    let algolia = algolia.ok_or_else(disabled)?;
    let is_english = db::search_language::is_english(
        &db,
        &query.q,
        Some(user),
        db::search_language::Searched::Pictures,
    )
    .await;
    let (ids, pages, _) = algolia
        .search_image(
            &query.q,
            None,
            query.page,
            None,
            Some(true),
            &[],
            &[],
            &[],
            &[],
            &[],
            &[],
            IMAGES_PER_PAGE,
            is_english,
        )
        .await?
        .ok_or_else(disabled)?;
    let found: Vec<ImageMetadata> = db::image::get(&db, &ids).try_collect().await?;
    let images = found
        .into_iter()
        .map(|found| {
            let mut image = agent_image(&settings, found.id, MediaLibrary::Global, found.name);
            image.image.kind = found.kind;
            image
        })
        .collect();
    Ok(Json(AgentImageSearchResponse { images, pages }))
}

async fn generate_image(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    s3: Option<ServiceData<s3::Client>>,
    TokenAgent(user): TokenAgent,
    req: Json<<api::GenerateImage as ApiEndpoint>::Req>,
) -> Result<Json<AgentImage>, Error> {
    let disabled = |service| Error::other(ImageGenerate::DisabledService(service));
    let s3 = s3.ok_or_else(|| disabled(ServiceKindError::S3))?;
    let claude = ClaudeTools::new(settings.anthropic_api_key.as_deref(), AI_CREATOR_FAST_MODEL)
        .ok_or_else(|| disabled(ServiceKindError::Claude))?;
    let req = req.into_inner();
    let name = req.prompt.clone();
    let req = ImageGenerateRequest {
        prompt: req.prompt,
        style: req.style,
        shape: req.shape,
        transparent: req.transparent,
    };
    let make = async {
        let images = ImageDispatch::from_settings(&settings);
        let amount = image_generate::Amount {
            options: 1,
            per_day: Some(AGENT_IMAGES_PER_DAY),
        };
        let services = images.services();
        let made = image_generate::generate(&db, &services, &claude, user, &req, amount).await?;
        image_generate::keep_option(&db, &settings, &s3, user, made.id, 0).await
    };
    let id = tokio::time::timeout(IMAGE_DEADLINE, make)
        .await
        .map_err(|_| Error::other(ImageGenerate::BadGateway))?
        .map_err(Error::other)?;
    Ok(Json(agent_image(&settings, id, MediaLibrary::User, name)))
}

// ---------- Custom Activities ----------

async fn create_html_package(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    s3: Option<ServiceData<s3::Client>>,
    TokenAgent(user): TokenAgent,
    req: Json<<api::CreateHtmlPackage as ApiEndpoint>::Req>,
) -> Result<Json<AgentHtmlPackageCreateResponse>, Error> {
    let services = packages::Services::new(&settings, s3).map_err(Error::other)?;
    let req = req.into_inner();
    let request = HtmlPackageCreateRequest {
        name: req.name,
        files: Vec::new(),
        zip_size: Some(req.zip_size),
    };
    let created = package_service::create(&db, services.store(), user, false, None, request)
        .await
        .map_err(Error::other)?;
    let upload = created.uploads.into_iter().next();
    let upload = upload.context("no address for the zip")?;
    Ok(Json(AgentHtmlPackageCreateResponse {
        id: created.id,
        upload_url: upload.url,
    }))
}

/// The user's own package. Admins see only their own too.
async fn own_package(db: &PgPool, user: UserId, id: HtmlPackageId) -> Result<Package, Error> {
    db::html_package::get(db, id)
        .await?
        .filter(|package| package.kind == PackageKind::Activity && package.author_id == Some(user))
        .ok_or(Error::NotFound)
}

async fn create_html_package_from_text(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    s3: Option<ServiceData<s3::Client>>,
    TokenAgent(user): TokenAgent,
    req: Json<<api::CreateHtmlPackageFromText as ApiEndpoint>::Req>,
) -> Result<Json<HtmlPackageResponse>, Error> {
    let services = packages::Services::new(&settings, s3).map_err(Error::other)?;
    let req = req.into_inner();
    let files = req
        .files
        .into_iter()
        .map(|file| (file.path, file.text.into_bytes()))
        .collect();
    let id = package_service::create_from_files(&db, services.store(), user, &req.name, files)
        .await
        .map_err(Error::other)?;
    Ok(Json(packages::response(own_package(&db, user, id).await?)))
}

async fn get_html_package(
    db: Data<PgPool>,
    TokenAgent(user): TokenAgent,
    id: Path<HtmlPackageId>,
) -> Result<Json<HtmlPackageResponse>, Error> {
    Ok(Json(packages::response(
        own_package(&db, user, id.into_inner()).await?,
    )))
}

async fn check_html_package(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    s3: Option<ServiceData<s3::Client>>,
    gcp: Option<ServiceData<GcpAccessKeyStore>>,
    TokenAgent(user): TokenAgent,
    id: Path<HtmlPackageId>,
) -> Result<Json<HtmlPackageResponse>, Error> {
    let id = id.into_inner();
    let package = own_package(&db, user, id).await?;
    let services = packages::Services::new(&settings, s3).map_err(Error::other)?;
    if package_service::is_zip_missing(services.store(), &package).await {
        return Err(Error::bad(
            "The zip isn't there yet. Upload it to its address first.",
        ));
    }
    packages::start_check(&db, services, gcp, id, PackageKind::Activity)
        .await
        .map_err(Error::other)?;
    Ok(Json(packages::response(own_package(&db, user, id).await?)))
}

pub fn configure(cfg: &mut ServiceConfig) {
    cfg.route(
        <api::ListJigs as ApiEndpoint>::Path::PATH,
        api::ListJigs::METHOD.route().to(list_jigs),
    )
    .route(
        <api::CreateJig as ApiEndpoint>::Path::PATH,
        api::CreateJig::METHOD.route().to(create_jig),
    )
    .route(
        <api::GetJig as ApiEndpoint>::Path::PATH,
        api::GetJig::METHOD.route().to(get_jig),
    )
    .route(
        <api::UpdateJig as ApiEndpoint>::Path::PATH,
        api::UpdateJig::METHOD.route().to(update_jig),
    )
    .route(
        <api::CreateModule as ApiEndpoint>::Path::PATH,
        api::CreateModule::METHOD.route().to(create_module),
    )
    .route(
        <api::UpdateModule as ApiEndpoint>::Path::PATH,
        api::UpdateModule::METHOD.route().to(update_module),
    )
    .route(
        <api::DeleteModule as ApiEndpoint>::Path::PATH,
        api::DeleteModule::METHOD.route().to(delete_module),
    )
    .route(
        <api::SearchImages as ApiEndpoint>::Path::PATH,
        api::SearchImages::METHOD.route().to(search_images),
    )
    .route(
        <api::GenerateImage as ApiEndpoint>::Path::PATH,
        api::GenerateImage::METHOD.route().to(generate_image),
    )
    .route(
        <api::CreateHtmlPackageFromText as ApiEndpoint>::Path::PATH,
        api::CreateHtmlPackageFromText::METHOD
            .route()
            .to(create_html_package_from_text),
    )
    .route(
        <api::CreateHtmlPackage as ApiEndpoint>::Path::PATH,
        api::CreateHtmlPackage::METHOD
            .route()
            .to(create_html_package),
    )
    .route(
        <api::GetHtmlPackage as ApiEndpoint>::Path::PATH,
        api::GetHtmlPackage::METHOD.route().to(get_html_package),
    )
    .route(
        <api::CheckHtmlPackage as ApiEndpoint>::Path::PATH,
        api::CheckHtmlPackage::METHOD.route().to(check_html_package),
    );
}
