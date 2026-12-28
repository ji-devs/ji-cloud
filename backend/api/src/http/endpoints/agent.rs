//! What AI apps may do, through the MCP server: see `documentation/docs/architecture/how-it-runs/mcp.md`.
//!
//! These routes, and no others, open for an app's token ([`TokenAgent`]). They reach only the
//! person's own things, only drafts, and nothing here publishes or deletes a JIG. A route that is
//! added here is a thing that every connected app may do from then on.

use anyhow::Context;
use std::{collections::HashSet, time::Duration};

use actix_web::{
    web::{Data, Json, Path, Payload, Query, ServiceConfig},
    HttpRequest,
};
use futures::TryStreamExt;
use http::StatusCode;
use ji_core::settings::RuntimeSettings;
use shared::{
    api::{endpoints::agent as api, ApiEndpoint, PathParts},
    domain::{
        additional_resource::ResourceContent,
        agent::{
            AgentAudio, AgentAudioUploadResponse, AgentHtmlPackageCreateRequest,
            AgentHtmlPackageCreateResponse, AgentHtmlPackageTextFile, AgentHtmlPackageTextRequest,
            AgentImage, AgentImageSearchResponse, AgentImageUploadResponse, AgentJig,
            AgentJigListResponse, AgentModule, AgentOwnImagesQuery, AgentOwnImagesResponse,
            AgentResource, AgentSourceResponse,
        },
        asset::DraftOrLive,
        html_package::{
            HtmlPackageCreateRequest, HtmlPackageId, HtmlPackageResponse,
            HtmlPackageSourceDownloadResponse, HtmlPackageStatus,
        },
        image::{
            generate::ImageGenerateRequest,
            user::{UserImage, UserImageListQuery},
            ImageFileKind, ImageId, ImageMetadata, ImageSize,
        },
        jig::JigId,
        limits::LimitName,
        meta::ResourceTypeId,
        module::{
            body::{Body, Image},
            ModuleId, ModuleKind,
        },
        user::UserId,
        visibility::SiteFeature,
    },
    error::ServiceKindError,
    media::{media_key, FileKind, MediaLibrary, PngImageFile},
};
use sqlx::PgPool;

use super::{html_package as packages, read_limited_payload, student_picture::is_mp3};
use crate::{
    db::{
        self,
        agent::DraftModule,
        html_package::{source::Activity, Package, PackageKind},
        jig::CreateJigError,
    },
    error::{Agent as Error, BasicError, CreateWithMetadata, ImageGenerate, UpdateWithMetadata},
    extractor::{token_from_header, TokenAgent},
    service::{
        ai_creator::AI_CREATOR_FAST_MODEL, claude_tools::ClaudeTools, connected_app,
        html_package as package_service, image_dispatch::ImageDispatch, image_generate, s3, upload,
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
        background_music: jig.jig_data.audio_background,
        audio_effects: jig.jig_data.audio_effects,
        privacy_level: jig.jig_data.privacy_level,
        additional_resources: jig.jig_data.additional_resources,
        published_at: jig.published_at,
        is_assess_review: jig.jig_data.assess_review.is_some(),
        modules: modules
            .into_iter()
            .map(|module| AgentModule {
                preview_url: preview_url(settings, id, Some(module.id)),
                id: module.id,
                stable_id: module.stable_id,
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

/// Files and links for the teacher that a JIG may have, each with what is saved of it.
async fn check_resources(
    db: &PgPool,
    resources: Vec<AgentResource>,
) -> Result<Vec<(AgentResource, serde_json::Value)>, Error> {
    let most = db::limits::all(db).await?.count(LimitName::AppResources);
    if resources.len() > most {
        return Err(Error::bad(format!(
            "A JIG can have at most {most} files and links for the teacher"
        )));
    }
    let types: HashSet<ResourceTypeId> = db::meta::get_additional_resources(db)
        .await?
        .into_iter()
        .map(|it| it.id)
        .collect();
    let mut checked = Vec::with_capacity(resources.len());
    for resource in resources {
        // A teacher opens it with a click, so it has to be a page and not a script
        if matches!(&resource.resource_content, ResourceContent::Link(link) if !matches!(link.scheme(), "http" | "https"))
        {
            return Err(Error::bad("A link has to start with https://"));
        }
        if !types.contains(&resource.resource_type_id) {
            return Err(Error::bad("There is no such type of file or link"));
        }
        let content = resource.resource_content.clone();
        let content = db::jig::additional_resource::check_content(db, content)
            .await
            .map_err(|_| Error::bad(format!("There is no such file: {}", resource.display_name)))?;
        checked.push((resource, content));
    }
    Ok(checked)
}

async fn update_jig(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    TokenAgent(user): TokenAgent,
    id: Path<JigId>,
    req: Json<<api::UpdateJig as ApiEndpoint>::Req>,
) -> Result<Json<AgentJig>, Error> {
    let (id, req) = (id.into_inner(), req.into_inner());
    check_can_edit(&db, user, id).await?;
    // Checked first and replaced last, so that a change which is refused changes nothing
    let resources = match req.additional_resources {
        Some(resources) => Some(check_resources(&db, resources).await?),
        None => None,
    };
    db::jig::update_draft(
        &db,
        &settings.google_api_key,
        id,
        req.display_name.as_deref(),
        req.categories.as_deref(),
        req.age_ranges.as_deref(),
        req.affiliations.as_deref(),
        req.language.as_deref(),
        req.description.as_deref(),
        req.player_settings.as_ref(),
        req.theme.as_ref(),
        req.background_music.as_ref(),
        req.audio_effects.as_ref(),
        req.privacy_level,
        None,
    )
    .await
    .map_err(|err: UpdateWithMetadata| Error::other(err))?;
    if let Some(resources) = resources {
        let mut txn = db.begin().await?;
        let draft = db::agent::own_draft(&mut txn, user, id)
            .await?
            .ok_or(Error::NotFound)?;
        db::jig::additional_resource::replace_in(&mut txn, draft, &resources).await?;
        txn.commit().await?;
    }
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
    if !db::visibility::has_module(&db, settings.remote_target(), user, req.body.kind()).await? {
        return Err(Error::bad(
            "This kind of activity isn't available right now",
        ));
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
    let limits = db::limits::all(&mut *txn).await?;
    let most = limits.count(LimitName::AppActivities);
    if modules.len() >= most {
        return Err(Error::bad(format!(
            "A JIG can have at most {most} activities"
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
    kind: ImageFileKind,
    name: String,
) -> AgentImage {
    let file = match kind {
        ImageFileKind::Png => FileKind::ImagePng(PngImageFile::Thumbnail),
        ImageFileKind::Gif => FileKind::AnimationGif,
    };
    let thumbnail = media_key(lib, id.0, file);
    AgentImage {
        image: Image { id, lib, kind },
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
            agent_image(
                &settings,
                found.id,
                MediaLibrary::Global,
                found.kind,
                found.name,
            )
        })
        .collect();
    Ok(Json(AgentImageSearchResponse { images, pages }))
}

async fn list_own_images(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    TokenAgent(user): TokenAgent,
    query: Query<<api::ListOwnImages as ApiEndpoint>::Req>,
) -> Result<Json<AgentOwnImagesResponse>, Error> {
    let AgentOwnImagesQuery { q, after } = query.into_inner();
    let query = UserImageListQuery {
        kind: None,
        q,
        after,
    };
    let (found, has_more) = db::image::user::list(&db, user, &query, IMAGES_PER_PAGE).await?;
    let images = found
        .into_iter()
        .map(|found| own_image(&settings, found))
        .collect();
    Ok(Json(AgentOwnImagesResponse {
        images,
        has_more,
        page_url: format!("{}/user/pictures", settings.remote_target().pages_url()),
    }))
}

fn own_image(settings: &RuntimeSettings, found: UserImage) -> AgentImage {
    let UserImage { id, kind, name, .. } = found;
    agent_image(settings, id, MediaLibrary::User, kind, name)
}

async fn check_uploads(db: &PgPool, user: UserId) -> Result<(), Error> {
    let most = db::limits::all(db).await?.most(LimitName::AppUploadsPerDay);
    if db::image::user::count_today(db, user).await? < i64::from(most) {
        return Ok(());
    }
    Err(Error::other(BasicError::with_message(
        StatusCode::TOO_MANY_REQUESTS,
        format!("{most} new pictures were added today, which is the most for a day. Try again tomorrow."),
    )))
}

async fn start_image_upload(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    TokenAgent(user): TokenAgent,
    request: HttpRequest,
    req: Json<<api::StartImageUpload as ApiEndpoint>::Req>,
) -> Result<Json<AgentImageUploadResponse>, Error> {
    check_uploads(&db, user).await?;
    let agent = token_from_header(request.headers()).unwrap_or_default();
    let ticket = connected_app::upload_ticket(&settings.token_secret, &agent, req.into_inner())?
        .ok_or(Error::NotFound)?;
    let api_url = settings.remote_target().api_url();
    let path = <api::UploadImage as ApiEndpoint>::Path::PATH;
    Ok(Json(AgentImageUploadResponse {
        upload_url: format!("{api_url}{path}?ticket={ticket}"),
    }))
}

fn ticket_ended() -> Error {
    Error::other(BasicError::with_message(
        StatusCode::UNAUTHORIZED,
        "This address doesn't work any more. Ask for a new one.".to_owned(),
    ))
}

/// Takes the file. The ticket in the address stands in for the app's token.
async fn upload_image(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    s3: Option<ServiceData<s3::Client>>,
    query: Query<<api::UploadImage as ApiEndpoint>::Req>,
    payload: Payload,
) -> Result<Json<AgentImage>, Error> {
    let (user, asked) = connected_app::upload_user(&db, &settings.token_secret, &query.ticket)
        .await?
        .ok_or_else(ticket_ended)?;
    connected_app::check_visible(&db, settings.remote_target(), user).await?;
    let kind = FileKind::ImagePng(PngImageFile::Original);
    let file = read_limited_payload(&**db, payload, kind)
        .await
        .map_err(Error::other)?;
    // Only now, because the ticket may be used for many files at once
    check_uploads(&db, user).await?;
    let s3 =
        s3.ok_or_else(|| Error::other(ImageGenerate::DisabledService(ServiceKindError::S3)))?;
    let size = if asked.background {
        ImageSize::Canvas
    } else {
        ImageSize::Sticker
    };
    let id = upload::add_user_image(&db, &s3, user, size, &asked.name, file)
        .await
        .map_err(Error::other)?;
    let image = db::image::user::get(&db, user, id)
        .await?
        .ok_or(Error::NotFound)?;
    Ok(Json(own_image(&settings, image)))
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
    let target = settings.remote_target();
    if !db::visibility::has_feature(&db, target, user, SiteFeature::AiImages).await? {
        return Err(disabled(ServiceKindError::Claude));
    }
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
        let amount = image_generate::Amount::app(&db).await?;
        let services = images.services();
        let made = image_generate::generate(&db, &services, &claude, user, &req, amount).await?;
        image_generate::keep_option(&db, &settings, &s3, user, made.id, 0).await
    };
    let id = tokio::time::timeout(IMAGE_DEADLINE, make)
        .await
        .map_err(|_| Error::other(ImageGenerate::BadGateway))?
        .map_err(Error::other)?;
    Ok(Json(agent_image(
        &settings,
        id,
        MediaLibrary::User,
        ImageFileKind::Png,
        name,
    )))
}

// ---------- recordings and other sounds ----------

async fn check_audio_uploads(db: &PgPool, user: UserId) -> Result<(), Error> {
    let most = db::limits::all(db).await?.most(LimitName::AppSoundsPerDay);
    if db::audio::user::count_agent_today(db, user).await? < i64::from(most) {
        return Ok(());
    }
    Err(Error::other(BasicError::with_message(
        StatusCode::TOO_MANY_REQUESTS,
        format!("{most} sound files were uploaded today, which is the most for a day. Try again tomorrow."),
    )))
}

async fn start_audio_upload(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    TokenAgent(user): TokenAgent,
    request: HttpRequest,
) -> Result<Json<AgentAudioUploadResponse>, Error> {
    check_audio_uploads(&db, user).await?;
    let agent = token_from_header(request.headers()).unwrap_or_default();
    let ticket =
        connected_app::audio_ticket(&settings.token_secret, &agent)?.ok_or(Error::NotFound)?;
    let api_url = settings.remote_target().api_url();
    let path = <api::UploadAudio as ApiEndpoint>::Path::PATH;
    Ok(Json(AgentAudioUploadResponse {
        upload_url: format!("{api_url}{path}?ticket={ticket}"),
    }))
}

/// Takes the file, like [`upload_image`].
async fn upload_audio(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    s3: Option<ServiceData<s3::Client>>,
    query: Query<<api::UploadAudio as ApiEndpoint>::Req>,
    payload: Payload,
) -> Result<Json<AgentAudio>, Error> {
    let user = connected_app::audio_user(&db, &settings.token_secret, &query.ticket)
        .await?
        .ok_or_else(ticket_ended)?;
    connected_app::check_visible(&db, settings.remote_target(), user).await?;
    // The ticket may be used for many files, so also once the file is here: others can come at the same time
    check_audio_uploads(&db, user).await?;
    let file = read_limited_payload(&**db, payload, FileKind::AudioMp3)
        .await
        .map_err(Error::other)?;
    if !is_mp3(&file) {
        return Err(Error::other(BasicError::with_message(
            StatusCode::UNPROCESSABLE_ENTITY,
            "This isn't an MP3 file. Convert it to MP3 first.".to_owned(),
        )));
    }
    check_audio_uploads(&db, user).await?;
    let s3 =
        s3.ok_or_else(|| Error::other(ImageGenerate::DisabledService(ServiceKindError::S3)))?;
    let id = db::audio::user::create(&db).await?;
    let mut txn = db.begin().await?;
    db::audio::user::set_agent_user(&mut txn, id, user).await?;
    upload::process_user_audio_bytes(&mut txn, &s3, id.0, file)
        .await
        .map_err(Error::other)?;
    txn.commit().await?;
    let key = media_key(MediaLibrary::User, id.0, FileKind::AudioMp3);
    Ok(Json(AgentAudio {
        recording: format!("User/{}.mp3", id.0),
        url: format!("{}/{key}", settings.remote_target().uploads_url()),
    }))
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
    services
        .check_can_upload(&db, user)
        .await
        .map_err(Error::other)?;
    let created = start_upload(&db, &services, user, None, req.into_inner()).await?;
    Ok(Json(created))
}

/// Get an address for a zip: of an activity, or of the source of one.
async fn start_upload(
    db: &PgPool,
    services: &packages::Services,
    user: UserId,
    source_of: Option<Activity>,
    req: AgentHtmlPackageCreateRequest,
) -> Result<AgentHtmlPackageCreateResponse, Error> {
    let request = HtmlPackageCreateRequest {
        name: req.name,
        files: Vec::new(),
        zip_size: Some(req.zip_size),
    };
    let created = package_service::create(db, services.store(), user, false, source_of, request)
        .await
        .map_err(Error::other)?;
    let upload = created.uploads.into_iter().next();
    let upload = upload.context("no address for the zip")?;
    Ok(AgentHtmlPackageCreateResponse {
        id: created.id,
        upload_url: upload.url,
    })
}

/// Save a folder whose files are all text: an activity, or the source of one.
async fn save_text(
    db: &PgPool,
    services: &packages::Services,
    user: UserId,
    source_of: Option<Activity>,
    req: AgentHtmlPackageTextRequest,
) -> Result<HtmlPackageId, Error> {
    let files = req
        .files
        .into_iter()
        .map(|file| (file.path, file.text.into_bytes()))
        .collect();
    package_service::create_from_files(db, services.store(), user, source_of, &req.name, files)
        .await
        .map_err(Error::other)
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
    services
        .check_can_upload(&db, user)
        .await
        .map_err(Error::other)?;
    let id = save_text(&db, &services, user, None, req.into_inner()).await?;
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
    check_package(&db, services, gcp, &package).await?;
    Ok(Json(packages::response(own_package(&db, user, id).await?)))
}

/// Ask for the check, once the zip has arrived.
async fn check_package(
    db: &Data<PgPool>,
    services: packages::Services,
    gcp: Option<ServiceData<GcpAccessKeyStore>>,
    package: &Package,
) -> Result<(), Error> {
    if package_service::is_zip_missing(services.store(), package).await {
        return Err(Error::bad(
            "The zip isn't there yet. Upload it to its address first.",
        ));
    }
    packages::start_check(db, services, gcp, package.id, package.kind)
        .await
        .map_err(Error::other)
}

// ---------- the source of a Custom Activity ----------

/// The Custom Activity whose source the app wants, in a JIG that is the person's own.
async fn own_activity(
    db: &PgPool,
    user: UserId,
    path: (JigId, ModuleId),
) -> Result<Activity, Error> {
    let mut conn = db.acquire().await?;
    db::agent::own_draft(&mut conn, user, path.0)
        .await?
        .ok_or(Error::NotFound)?;
    drop(conn);
    packages::editable_activity(db, user, path)
        .await
        .map_err(Error::other)
}

async fn source_response(
    db: &PgPool,
    user: UserId,
    activity: Activity,
) -> Result<AgentSourceResponse, Error> {
    let found = packages::source_response(db, activity)
        .await
        .map_err(Error::other)?;
    let package = match &found.source {
        Some(source) if !source.is_disabled => db::html_package::get(db, source.id).await?,
        _ => None,
    };
    let is_own = package
        .as_ref()
        .is_some_and(|it| it.author_id == Some(user));
    Ok(AgentSourceResponse {
        source: found.source,
        files: package.map_or_else(Vec::new, |it| it.files),
        is_own,
        upload: found.upload,
    })
}

async fn get_source(
    db: Data<PgPool>,
    TokenAgent(user): TokenAgent,
    path: Path<(JigId, ModuleId)>,
) -> Result<Json<AgentSourceResponse>, Error> {
    let activity = own_activity(&db, user, path.into_inner()).await?;
    Ok(Json(source_response(&db, user, activity).await?))
}

async fn read_source_file(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    s3: Option<ServiceData<s3::Client>>,
    TokenAgent(user): TokenAgent,
    path: Path<(JigId, ModuleId)>,
    query: Query<<api::ReadSourceFile as ApiEndpoint>::Req>,
) -> Result<Json<AgentHtmlPackageTextFile>, Error> {
    let activity = own_activity(&db, user, path.into_inner()).await?;
    let services = packages::Services::new(&settings, s3).map_err(Error::other)?;
    let source = packages::source_of(&db, activity)
        .await
        .map_err(Error::other)?;
    let path = query.into_inner().path;
    let text = package_service::source_text(services.store(), &source, &path)
        .await
        .map_err(Error::other)?;
    Ok(Json(AgentHtmlPackageTextFile { path, text }))
}

async fn download_source(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    s3: Option<ServiceData<s3::Client>>,
    TokenAgent(user): TokenAgent,
    path: Path<(JigId, ModuleId)>,
) -> Result<Json<HtmlPackageSourceDownloadResponse>, Error> {
    let activity = own_activity(&db, user, path.into_inner()).await?;
    let services = packages::Services::new(&settings, s3).map_err(Error::other)?;
    let address = packages::source_address(&db, &services, activity)
        .await
        .map_err(Error::other)?;
    Ok(Json(address))
}

async fn create_source(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    s3: Option<ServiceData<s3::Client>>,
    TokenAgent(user): TokenAgent,
    path: Path<(JigId, ModuleId)>,
    req: Json<<api::CreateSource as ApiEndpoint>::Req>,
) -> Result<Json<AgentHtmlPackageCreateResponse>, Error> {
    let activity = own_activity(&db, user, path.into_inner()).await?;
    let services = packages::Services::new(&settings, s3).map_err(Error::other)?;
    let created = start_upload(&db, &services, user, Some(activity), req.into_inner()).await?;
    Ok(Json(created))
}

async fn create_source_from_text(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    s3: Option<ServiceData<s3::Client>>,
    TokenAgent(user): TokenAgent,
    path: Path<(JigId, ModuleId)>,
    req: Json<<api::CreateSourceFromText as ApiEndpoint>::Req>,
) -> Result<Json<AgentSourceResponse>, Error> {
    let activity = own_activity(&db, user, path.into_inner()).await?;
    let services = packages::Services::new(&settings, s3).map_err(Error::other)?;
    save_text(&db, &services, user, Some(activity), req.into_inner()).await?;
    Ok(Json(source_response(&db, user, activity).await?))
}

async fn check_source(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    s3: Option<ServiceData<s3::Client>>,
    gcp: Option<ServiceData<GcpAccessKeyStore>>,
    TokenAgent(user): TokenAgent,
    path: Path<(JigId, ModuleId)>,
) -> Result<Json<AgentSourceResponse>, Error> {
    let activity = own_activity(&db, user, path.into_inner()).await?;
    let services = packages::Services::new(&settings, s3).map_err(Error::other)?;
    let link = db::html_package::source::get(&db, activity.place).await?;
    let upload = link.upload.ok_or(Error::NotFound)?;
    let package = db::html_package::get(&db, upload)
        .await?
        .ok_or(Error::NotFound)?;
    check_package(&db, services, gcp, &package).await?;
    Ok(Json(source_response(&db, user, activity).await?))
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
        <api::ListOwnImages as ApiEndpoint>::Path::PATH,
        api::ListOwnImages::METHOD.route().to(list_own_images),
    )
    .route(
        <api::StartImageUpload as ApiEndpoint>::Path::PATH,
        api::StartImageUpload::METHOD.route().to(start_image_upload),
    )
    .route(
        <api::UploadImage as ApiEndpoint>::Path::PATH,
        api::UploadImage::METHOD.route().to(upload_image),
    )
    .route(
        <api::StartAudioUpload as ApiEndpoint>::Path::PATH,
        api::StartAudioUpload::METHOD.route().to(start_audio_upload),
    )
    .route(
        <api::UploadAudio as ApiEndpoint>::Path::PATH,
        api::UploadAudio::METHOD.route().to(upload_audio),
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
    )
    .route(
        <api::GetSource as ApiEndpoint>::Path::PATH,
        api::GetSource::METHOD.route().to(get_source),
    )
    .route(
        <api::ReadSourceFile as ApiEndpoint>::Path::PATH,
        api::ReadSourceFile::METHOD.route().to(read_source_file),
    )
    .route(
        <api::DownloadSource as ApiEndpoint>::Path::PATH,
        api::DownloadSource::METHOD.route().to(download_source),
    )
    .route(
        <api::CreateSource as ApiEndpoint>::Path::PATH,
        api::CreateSource::METHOD.route().to(create_source),
    )
    .route(
        <api::CreateSourceFromText as ApiEndpoint>::Path::PATH,
        api::CreateSourceFromText::METHOD
            .route()
            .to(create_source_from_text),
    )
    .route(
        <api::CheckSource as ApiEndpoint>::Path::PATH,
        api::CheckSource::METHOD.route().to(check_source),
    );
}
