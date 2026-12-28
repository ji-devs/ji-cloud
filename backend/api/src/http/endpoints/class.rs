//! ClassMate: a teacher's classes (KidZones) and their students.
//!
//! Every route needs early access. Creating a class and adding students also need the Pro tier;
//! a teacher whose plan has lapsed can still see, archive and delete what they have.

use actix_web::{
    web::{Data, Json, Path, ServiceConfig},
    HttpResponse,
};
use ji_core::settings::RuntimeSettings;
use shared::{
    api::{endpoints::class, ApiEndpoint, PathParts},
    domain::{
        billing::PlanTier,
        class::{
            validate_class_name, validate_instructions, validate_modules, validate_student_name,
            Class, ClassId, ClassListResponse, ClassValidationError, GivenJigId,
            GivenJigListResponse, StudentId, MAX_CLASS_STUDENTS,
        },
        user::{UserId, UserScope},
        visibility::SiteFeature,
    },
};
use sqlx::PgPool;

use crate::{
    db::{self, student_media},
    error::Class as Error,
    extractor::{ScopeAdmin, TokenUser, TokenUserWithScope},
    service::{class_secret::Key, s3, ServiceData},
};

fn invalid(err: ClassValidationError) -> Error {
    Error::BadRequest(err.to_string())
}

/// The signed-in teacher and the encryption key, or why they can't use ClassMate.
pub(super) async fn teacher<'a>(
    db: &PgPool,
    settings: &'a RuntimeSettings,
    auth: &TokenUser,
) -> Result<(UserId, &'a Key), Error> {
    let key = settings
        .class_password_key
        .as_deref()
        .ok_or(Error::Disabled)?;
    // Admins have their own way to look at a student's work, which leaves out drafts and is recorded.
    // Signed in as the teacher they'd get around that, and could even sign in as a child.
    if auth.0.impersonated {
        return Err(Error::Forbidden);
    }
    let user_id = auth.user_id();
    let target = settings.remote_target();
    if !db::user::has_scopes(db, user_id, &[UserScope::ClassMate]).await?
        && !db::visibility::has_feature(db, target, user_id, SiteFeature::ClassMate).await?
    {
        return Err(Error::Forbidden);
    }
    Ok((user_id, key))
}

/// The same rule as the JIG limit: a subscription that isn't valid counts as Free.
pub(super) async fn require_pro(db: &PgPool, user_id: UserId) -> Result<(), Error> {
    let tier = db::account::get_user_account_summary(db, &user_id)
        .await?
        .map(|summary| match summary.subscription_status {
            Some(status) if !status.is_valid() => PlanTier::Free,
            _ => summary.plan_tier,
        })
        .unwrap_or_default();
    (tier == PlanTier::Pro)
        .then_some(())
        .ok_or(Error::ProRequired)
}

fn student_names(names: &[String]) -> Result<Vec<String>, Error> {
    if names.len() > MAX_CLASS_STUDENTS {
        return Err(invalid(ClassValidationError::TooManyStudents));
    }
    names
        .iter()
        .map(|name| validate_student_name(name).map_err(invalid))
        .collect()
}

async fn set_early_access(
    db: Data<PgPool>,
    _auth: TokenUserWithScope<ScopeAdmin>,
    path: Path<UserId>,
    req: Json<<class::SetEarlyAccess as ApiEndpoint>::Req>,
) -> Result<HttpResponse, Error> {
    let user_id = path.into_inner();
    if !db::user::exists(&db, user_id).await? {
        return Err(Error::NotFound);
    }
    db::user::set_scope(&db, user_id, UserScope::ClassMate, req.enabled).await?;
    Ok(HttpResponse::NoContent().finish())
}

async fn list(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
) -> Result<Json<ClassListResponse>, Error> {
    let (user_id, _) = teacher(&db, &settings, &auth).await?;
    let classes = db::class::list(&db, user_id).await?;
    Ok(Json(ClassListResponse { classes }))
}

async fn create(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
    req: Json<<class::Create as ApiEndpoint>::Req>,
) -> Result<HttpResponse, Error> {
    let (user_id, key) = teacher(&db, &settings, &auth).await?;
    require_pro(&db, user_id).await?;

    let name = validate_class_name(&req.name).map_err(invalid)?;
    let names = student_names(&req.students)?;
    let modules = match &req.modules {
        Some(modules) => modules.clone(),
        None => req.age_range.default_modules(),
    };
    validate_modules(&modules).map_err(invalid)?;

    let class =
        db::class::create(&db, key, user_id, &name, req.age_range, &modules, &names).await?;
    Ok(HttpResponse::Created().json(class))
}

async fn get(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
    path: Path<ClassId>,
) -> Result<Json<Class>, Error> {
    let (user_id, key) = teacher(&db, &settings, &auth).await?;
    let mut conn = db.acquire().await?;
    let class = db::class::get(&mut conn, key, user_id, path.into_inner()).await?;
    Ok(Json(class))
}

async fn update(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
    path: Path<ClassId>,
    req: Json<<class::Update as ApiEndpoint>::Req>,
) -> Result<HttpResponse, Error> {
    let (user_id, _) = teacher(&db, &settings, &auth).await?;
    let req = req.into_inner();

    let name = req
        .name
        .map(|name| validate_class_name(&name).map_err(invalid))
        .transpose()?;
    let modules = req
        .modules
        .or_else(|| req.age_range.map(|age| age.default_modules()));
    if let Some(modules) = &modules {
        validate_modules(modules).map_err(invalid)?;
    }

    db::class::update(
        &db,
        user_id,
        path.into_inner(),
        name.as_deref(),
        req.age_range,
        modules.as_deref(),
    )
    .await?;
    Ok(HttpResponse::NoContent().finish())
}

async fn delete(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
    path: Path<ClassId>,
    s3: Option<ServiceData<s3::Client>>,
) -> Result<HttpResponse, Error> {
    let (user_id, _) = teacher(&db, &settings, &auth).await?;
    db::class::delete(&db, user_id, path.into_inner()).await?;
    student_media::delete_files_soon(&db, s3);
    Ok(HttpResponse::NoContent().finish())
}

async fn archive(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
    path: Path<ClassId>,
) -> Result<HttpResponse, Error> {
    let (user_id, _) = teacher(&db, &settings, &auth).await?;
    db::class::archive(&db, user_id, path.into_inner()).await?;
    Ok(HttpResponse::NoContent().finish())
}

async fn add_students(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
    path: Path<ClassId>,
    req: Json<<class::AddStudents as ApiEndpoint>::Req>,
) -> Result<HttpResponse, Error> {
    let (user_id, key) = teacher(&db, &settings, &auth).await?;
    require_pro(&db, user_id).await?;
    let names = student_names(&req.names)?;
    let class = db::class::add_students(&db, key, user_id, path.into_inner(), &names).await?;
    Ok(HttpResponse::Created().json(class))
}

async fn update_student(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
    path: Path<(ClassId, StudentId)>,
    req: Json<<class::UpdateStudent as ApiEndpoint>::Req>,
) -> Result<HttpResponse, Error> {
    let (user_id, _) = teacher(&db, &settings, &auth).await?;
    let (class_id, student_id) = path.into_inner();
    let name = validate_student_name(&req.name).map_err(invalid)?;
    db::class::rename_student(&db, user_id, class_id, student_id, &name).await?;
    Ok(HttpResponse::NoContent().finish())
}

async fn delete_student(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
    path: Path<(ClassId, StudentId)>,
    s3: Option<ServiceData<s3::Client>>,
) -> Result<HttpResponse, Error> {
    let (user_id, _) = teacher(&db, &settings, &auth).await?;
    let (class_id, student_id) = path.into_inner();
    db::class::delete_student(&db, user_id, class_id, student_id).await?;
    student_media::delete_files_soon(&db, s3);
    Ok(HttpResponse::NoContent().finish())
}

async fn new_password(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
    path: Path<(ClassId, StudentId)>,
) -> Result<HttpResponse, Error> {
    let (user_id, key) = teacher(&db, &settings, &auth).await?;
    let (class_id, student_id) = path.into_inner();
    let student = db::class::new_password(&db, key, user_id, class_id, student_id).await?;
    Ok(HttpResponse::Ok().json(student))
}

async fn list_given(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
    path: Path<ClassId>,
) -> Result<Json<GivenJigListResponse>, Error> {
    let (user_id, _) = teacher(&db, &settings, &auth).await?;
    let jigs = db::class_given::list(&db, user_id, path.into_inner()).await?;
    Ok(Json(GivenJigListResponse { jigs }))
}

async fn give(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
    path: Path<ClassId>,
    req: Json<<class::Give as ApiEndpoint>::Req>,
) -> Result<HttpResponse, Error> {
    let (user_id, _) = teacher(&db, &settings, &auth).await?;
    // Students can play premium JIGs from their teacher, so the teacher's plan has to cover them
    require_pro(&db, user_id).await?;
    let given = db::class_given::give(&db, user_id, path.into_inner(), req.jig_id).await?;
    Ok(HttpResponse::Created().json(given))
}

async fn update_given(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
    path: Path<(ClassId, GivenJigId)>,
    req: Json<<class::UpdateGiven as ApiEndpoint>::Req>,
) -> Result<HttpResponse, Error> {
    let (user_id, _) = teacher(&db, &settings, &auth).await?;
    let (class_id, given_id) = path.into_inner();
    let req = req.into_inner();
    let instructions = validate_instructions(&req.instructions).map_err(invalid)?;
    let audio = req.instructions_audio;
    db::class_given::update(&db, user_id, class_id, given_id, instructions, audio).await?;
    Ok(HttpResponse::NoContent().finish())
}

async fn take_back(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
    path: Path<(ClassId, GivenJigId)>,
) -> Result<HttpResponse, Error> {
    let (user_id, _) = teacher(&db, &settings, &auth).await?;
    let (class_id, given_id) = path.into_inner();
    db::class_given::take_back(&db, user_id, class_id, given_id).await?;
    Ok(HttpResponse::NoContent().finish())
}

async fn new_given_code(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
    path: Path<(ClassId, GivenJigId)>,
) -> Result<HttpResponse, Error> {
    let (user_id, _) = teacher(&db, &settings, &auth).await?;
    require_pro(&db, user_id).await?;
    let (class_id, given_id) = path.into_inner();
    let given = db::class_given::new_code(&db, user_id, class_id, given_id).await?;
    Ok(HttpResponse::Created().json(given))
}

pub fn configure(cfg: &mut ServiceConfig) {
    cfg.route(
        <class::SetEarlyAccess as ApiEndpoint>::Path::PATH,
        class::SetEarlyAccess::METHOD.route().to(set_early_access),
    )
    .route(
        <class::List as ApiEndpoint>::Path::PATH,
        class::List::METHOD.route().to(list),
    )
    .route(
        <class::Create as ApiEndpoint>::Path::PATH,
        class::Create::METHOD.route().to(create),
    )
    .route(
        <class::Get as ApiEndpoint>::Path::PATH,
        class::Get::METHOD.route().to(get),
    )
    .route(
        <class::Update as ApiEndpoint>::Path::PATH,
        class::Update::METHOD.route().to(update),
    )
    .route(
        <class::Delete as ApiEndpoint>::Path::PATH,
        class::Delete::METHOD.route().to(delete),
    )
    .route(
        <class::Archive as ApiEndpoint>::Path::PATH,
        class::Archive::METHOD.route().to(archive),
    )
    .route(
        <class::AddStudents as ApiEndpoint>::Path::PATH,
        class::AddStudents::METHOD.route().to(add_students),
    )
    .route(
        <class::UpdateStudent as ApiEndpoint>::Path::PATH,
        class::UpdateStudent::METHOD.route().to(update_student),
    )
    .route(
        <class::DeleteStudent as ApiEndpoint>::Path::PATH,
        class::DeleteStudent::METHOD.route().to(delete_student),
    )
    .route(
        <class::NewPassword as ApiEndpoint>::Path::PATH,
        class::NewPassword::METHOD.route().to(new_password),
    )
    .route(
        <class::ListGiven as ApiEndpoint>::Path::PATH,
        class::ListGiven::METHOD.route().to(list_given),
    )
    .route(
        <class::Give as ApiEndpoint>::Path::PATH,
        class::Give::METHOD.route().to(give),
    )
    .route(
        <class::UpdateGiven as ApiEndpoint>::Path::PATH,
        class::UpdateGiven::METHOD.route().to(update_given),
    )
    .route(
        <class::TakeBack as ApiEndpoint>::Path::PATH,
        class::TakeBack::METHOD.route().to(take_back),
    )
    .route(
        <class::NewGivenCode as ApiEndpoint>::Path::PATH,
        class::NewGivenCode::METHOD.route().to(new_given_code),
    );
}
