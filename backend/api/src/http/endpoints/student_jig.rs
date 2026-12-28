//! JIGs that students make: the student's own routes, and how their teacher and Jigzi admins open
//! them. All playing goes through a pass: see `db/jig/access.rs`.

use actix_web::{
    web::{Data, Json, Path, ServiceConfig},
    HttpResponse,
};
use ji_core::settings::RuntimeSettings;
use shared::{
    api::{
        endpoints::{class, student},
        ApiEndpoint, PathParts,
    },
    domain::{
        asset::DraftOrLive,
        class::ClassId,
        jig::JigId,
        student::{
            validate_jig_title, StudentJigListResponse, StudentJigPlay, StudentJigSaveRequest,
        },
        CreateResponse,
    },
};
use sqlx::PgPool;

use super::class::teacher;
use crate::{
    db::{
        jig::access::{JigPass, Viewer},
        student_jig, student_media,
    },
    error::{Class as ClassError, StudentJig as Error},
    extractor::{ScopeAdmin, TokenStudent, TokenUser, TokenUserWithScope},
    service::{s3, ServiceData},
    share_url::{generate_jig_share_url, JigShareUrlOptions},
    token::create_jig_pass,
};

/// The player's address with a pass for one viewer.
pub(super) fn play(
    settings: &RuntimeSettings,
    jig: JigId,
    viewer: Viewer,
    version: i32,
) -> anyhow::Result<Json<StudentJigPlay>> {
    let url = generate_jig_share_url(
        settings,
        jig,
        JigShareUrlOptions {
            module_id: None,
            draft_or_live: DraftOrLive::Draft,
            play_token: None,
            players_name: None,
            // Leaves out the sidebar and the limits for people without a plan
            is_student: true,
            quota: false,
            direction: None,
            scoring: None,
            drag_assist: None,
        },
    );
    let pass = create_jig_pass(&settings.token_secret, &JigPass { jig, viewer })?;
    Ok(Json(StudentJigPlay {
        url: format!("{url}#pass={pass}"),
        version,
    }))
}

fn title(req: &StudentJigSaveRequest) -> Result<String, Error> {
    validate_jig_title(&req.title).ok_or_else(|| Error::BadRequest("Give the JIG a name".into()))
}

async fn list(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    student: TokenStudent,
) -> Result<Json<StudentJigListResponse>, Error> {
    Ok(Json(
        student_jig::list(&db, settings.remote_target(), student.0).await?,
    ))
}

async fn create(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    student: TokenStudent,
    req: Json<<student::CreateJig as ApiEndpoint>::Req>,
) -> Result<HttpResponse, Error> {
    let id = student_jig::create(
        &db,
        settings.remote_target(),
        student.0,
        &title(&req)?,
        &req.body,
    )
    .await?;
    Ok(HttpResponse::Created().json(CreateResponse { id }))
}

async fn get(
    db: Data<PgPool>,
    student: TokenStudent,
    path: Path<JigId>,
) -> Result<Json<<student::GetJig as ApiEndpoint>::Res>, Error> {
    Ok(Json(
        student_jig::get(&db, student.0, path.into_inner()).await?,
    ))
}

async fn save(
    db: Data<PgPool>,
    student: TokenStudent,
    path: Path<JigId>,
    req: Json<<student::SaveJig as ApiEndpoint>::Req>,
) -> Result<HttpResponse, Error> {
    student_jig::save(&db, student.0, path.into_inner(), &title(&req)?, &req.body).await?;
    Ok(HttpResponse::NoContent().finish())
}

async fn delete(
    db: Data<PgPool>,
    student: TokenStudent,
    path: Path<JigId>,
    s3: Option<ServiceData<s3::Client>>,
) -> Result<HttpResponse, Error> {
    student_jig::delete(&db, student.0, path.into_inner()).await?;
    student_media::delete_files_soon(&db, s3);
    Ok(HttpResponse::NoContent().finish())
}

async fn submit(
    db: Data<PgPool>,
    student: TokenStudent,
    path: Path<JigId>,
) -> Result<HttpResponse, Error> {
    student_jig::submit(&db, student.0, path.into_inner()).await?;
    Ok(HttpResponse::NoContent().finish())
}

async fn play_own(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    student: TokenStudent,
    path: Path<JigId>,
) -> Result<Json<StudentJigPlay>, Error> {
    let id = path.into_inner();
    let version = student_jig::version(&db, student.0, id)
        .await?
        .ok_or(Error::NotFound)?;
    Ok(play(&settings, id, Viewer::Student(student.1), version)?)
}

async fn play_creation(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
    path: Path<(ClassId, JigId)>,
) -> Result<Json<StudentJigPlay>, ClassError> {
    let (user_id, _) = teacher(&db, &settings, &auth).await?;
    let (class, id) = path.into_inner();
    let version = student_jig::version_for_teacher(&db, user_id, class, id)
        .await?
        .ok_or(ClassError::NotFound)?;
    Ok(play(&settings, id, Viewer::Teacher(user_id), version)?)
}

async fn admin_play(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUserWithScope<ScopeAdmin>,
    path: Path<JigId>,
) -> Result<Json<StudentJigPlay>, Error> {
    let (admin, id) = (auth.claims.user_id, path.into_inner());
    let version = student_jig::admin_view(&db, admin, id)
        .await?
        .ok_or(Error::NotFound)?;
    Ok(play(&settings, id, Viewer::Admin(admin), version)?)
}

pub fn configure(cfg: &mut ServiceConfig) {
    cfg.route(
        <student::ListJigs as ApiEndpoint>::Path::PATH,
        student::ListJigs::METHOD.route().to(list),
    )
    .route(
        <student::CreateJig as ApiEndpoint>::Path::PATH,
        student::CreateJig::METHOD.route().to(create),
    )
    .route(
        <student::GetJig as ApiEndpoint>::Path::PATH,
        student::GetJig::METHOD.route().to(get),
    )
    .route(
        <student::SaveJig as ApiEndpoint>::Path::PATH,
        student::SaveJig::METHOD.route().to(save),
    )
    .route(
        <student::DeleteJig as ApiEndpoint>::Path::PATH,
        student::DeleteJig::METHOD.route().to(delete),
    )
    .route(
        <student::SubmitJig as ApiEndpoint>::Path::PATH,
        student::SubmitJig::METHOD.route().to(submit),
    )
    .route(
        <student::PlayJig as ApiEndpoint>::Path::PATH,
        student::PlayJig::METHOD.route().to(play_own),
    )
    .route(
        <class::PlayCreation as ApiEndpoint>::Path::PATH,
        class::PlayCreation::METHOD.route().to(play_creation),
    )
    .route(
        <student::AdminPlayJig as ApiEndpoint>::Path::PATH,
        student::AdminPlayJig::METHOD.route().to(admin_play),
    );
}
