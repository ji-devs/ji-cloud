use actix_web::{
    web::{self, Data, Json, ServiceConfig},
    HttpResponse,
};
use ji_core::settings::RuntimeSettings;
use shared::{
    api::{endpoints::module, ApiEndpoint, PathParts},
    domain::{
        asset::{AssetId, AssetType},
        module::{ModuleBody, ModuleId, ModuleResponse},
    },
};
use sqlx::PgPool;

// use serde_qs::actix::QsQuery;

use crate::{
    db, error,
    extractor::{OptionalJigPass, TokenUser},
};

/// Create a new Draft module
async fn create(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
    req: Json<<module::Create as ApiEndpoint>::Req>,
) -> Result<HttpResponse, error::ModuleCreate> {
    let req = req.into_inner();
    let is_complete = req.body.is_complete();
    let user_id = auth.user_id();
    let target = settings.remote_target();
    if !db::visibility::has_module(&db, target, user_id, req.body.kind()).await? {
        return Err(error::ModuleCreate::Hidden);
    }

    let module = match req.parent_id {
        AssetId::JigId(jig_id) => {
            db::jig::authz(&*db, user_id, Some(jig_id)).await?;
            // the end of an AI Creator build replaces the JIG's modules, so one added meanwhile
            // (from another tab: the editor shows the build instead of the picker) would be lost
            if db::ai_creator::is_building(&db, jig_id).await? {
                return Err(error::Auth::Forbidden.into());
            }
            db::jig::module::create(&*db, jig_id, req.body, is_complete).await?
        }
        AssetId::PlaylistId(playlist_id) => {
            db::playlist::authz(&*db, user_id, Some(playlist_id)).await?;
            db::playlist::module::create(&*db, playlist_id, req.body, is_complete).await?
        }
        AssetId::ResourceId(resource_id) => {
            db::resource::authz(&*db, user_id, Some(resource_id)).await?;
            db::resource::module::create(&*db, resource_id, req.body, is_complete).await?
        }
        AssetId::CourseId(course_id) => {
            db::course::authz(&*db, user_id, Some(course_id)).await?;
            db::course::module::create(&*db, course_id, req.body, is_complete).await?
        }
    };

    Ok(HttpResponse::Created().json(module))
}

/// Get a Live.
async fn get_live(
    db: Data<PgPool>,
    pass: OptionalJigPass,
    path: web::Path<(AssetType, ModuleId)>,
) -> Result<Json<<module::GetLive as ApiEndpoint>::Res>, error::NotFound> {
    let asset = path.0;
    let module_id = path.1;

    let module = match asset {
        AssetType::Jig => db::jig::module::get_live(&db, module_id, pass.get())
            .await?
            .ok_or(error::NotFound::ResourceNotFound)?,
        AssetType::Playlist => db::playlist::module::get_live(&db, module_id)
            .await?
            .ok_or(error::NotFound::ResourceNotFound)?,
        AssetType::Resource => db::resource::module::get_live(&db, module_id)
            .await?
            .ok_or(error::NotFound::ResourceNotFound)?,
        AssetType::Course => db::course::module::get_live(&db, module_id)
            .await?
            .ok_or(error::NotFound::ResourceNotFound)?,
    };

    Ok(Json(ModuleResponse { module }))
}

/// Get a Draft module
async fn get_draft(
    db: Data<PgPool>,
    pass: OptionalJigPass,
    path: web::Path<(AssetType, ModuleId)>,
) -> Result<Json<<module::GetDraft as ApiEndpoint>::Res>, error::NotFound> {
    let asset = path.0;
    let module_id = path.1;

    let module = match asset {
        AssetType::Jig => db::jig::module::get_draft(&db, module_id, pass.get())
            .await?
            .ok_or(error::NotFound::ResourceNotFound)?,
        AssetType::Playlist => db::playlist::module::get_draft(&db, module_id)
            .await?
            .ok_or(error::NotFound::ResourceNotFound)?,
        AssetType::Resource => db::resource::module::get_draft(&db, module_id)
            .await?
            .ok_or(error::NotFound::ResourceNotFound)?,
        AssetType::Course => db::course::module::get_draft(&db, module_id)
            .await?
            .ok_or(error::NotFound::ResourceNotFound)?,
    };

    Ok(Json(ModuleResponse { module }))
}

/// Update a Draft module.
async fn update(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
    path: web::Path<ModuleId>,
    req: Json<<module::Update as ApiEndpoint>::Req>,
) -> Result<HttpResponse, error::NotFound> {
    let (req, module_id) = (req.into_inner(), path.into_inner());
    let user_id = auth.user_id();
    // A hidden activity can be changed, but another one can't become it
    if let Some(kind) = req.body.as_ref().map(ModuleBody::kind) {
        let target = settings.remote_target();
        if !db::visibility::has_module(&db, target, user_id, kind).await?
            && db::visibility::is_other_kind(&db, module_id, kind).await?
        {
            return Err(error::NotFound::BadRequest);
        }
    }

    let exists = match req.parent_id {
        AssetId::JigId(jig_id) => {
            db::jig::authz(&*db, user_id, Some(jig_id)).await?;

            db::jig::module::update(
                &*db,
                jig_id,
                module_id,
                req.body.as_ref(),
                req.index,
                req.is_complete,
            )
            .await?
        }
        AssetId::PlaylistId(playlist_id) => {
            db::playlist::authz(&*db, user_id, Some(playlist_id)).await?;

            db::playlist::module::update(
                &*db,
                playlist_id,
                module_id,
                req.body.as_ref(),
                req.index,
                req.is_complete,
            )
            .await?
        }
        AssetId::ResourceId(resource_id) => {
            db::resource::authz(&*db, user_id, Some(resource_id)).await?;

            db::resource::module::update(
                &*db,
                resource_id,
                module_id,
                req.body.as_ref(),
                req.index,
                req.is_complete,
            )
            .await?
        }
        AssetId::CourseId(course_id) => {
            db::course::authz(&*db, user_id, Some(course_id)).await?;

            db::course::module::update(
                &*db,
                course_id,
                module_id,
                req.body.as_ref(),
                req.index,
                req.is_complete,
            )
            .await?
        }
    };

    if !exists {
        return Err(error::NotFound::ResourceNotFound);
    }

    Ok(HttpResponse::NoContent().finish())
}

/// Delete a Draft module.
async fn delete(
    db: Data<PgPool>,
    auth: TokenUser,
    path: web::Path<ModuleId>,
    req: Json<<module::Delete as ApiEndpoint>::Req>,
) -> Result<HttpResponse, error::Delete> {
    let (module_id, parent_id) = (path.into_inner(), req.parent_id);
    let user_id = auth.user_id();

    match parent_id {
        AssetId::JigId(jig_id) => {
            db::jig::authz(&*db, user_id, Some(jig_id)).await?;

            db::jig::module::delete(&*db, jig_id, module_id).await?;
        }
        AssetId::PlaylistId(playlist_id) => {
            db::playlist::authz(&*db, user_id, Some(playlist_id)).await?;

            db::playlist::module::delete(&*db, playlist_id, module_id).await?;
        }
        AssetId::ResourceId(resource_id) => {
            db::resource::authz(&*db, user_id, Some(resource_id)).await?;

            db::resource::module::delete(&*db, resource_id, module_id).await?;
        }
        AssetId::CourseId(course_id) => {
            db::course::authz(&*db, user_id, Some(course_id)).await?;

            db::course::module::delete(&*db, course_id, module_id).await?;
        }
    };

    Ok(HttpResponse::NoContent().finish())
}

pub fn configure(cfg: &mut ServiceConfig) {
    cfg.route(
        <module::Create as ApiEndpoint>::Path::PATH,
        module::Create::METHOD.route().to(create),
    )
    .route(
        <module::GetLive as ApiEndpoint>::Path::PATH,
        module::GetLive::METHOD.route().to(get_live),
    )
    .route(
        <module::GetDraft as ApiEndpoint>::Path::PATH,
        module::GetDraft::METHOD.route().to(get_draft),
    )
    .route(
        <module::Update as ApiEndpoint>::Path::PATH,
        module::Update::METHOD.route().to(update),
    )
    .route(
        <module::Delete as ApiEndpoint>::Path::PATH,
        module::Delete::METHOD.route().to(delete),
    );
}
