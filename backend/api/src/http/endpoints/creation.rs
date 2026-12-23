//! What students showed their teacher, and the link that lets a family play an approved JIG.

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
        class::{first_name, ClassId},
        jig::JigId,
        student::{validate_feedback, ClassCreationListResponse, FamilyJig, FeedbackId},
    },
};
use sqlx::PgPool;

use super::{
    class::{require_pro, teacher},
    student_jig::play,
};
use crate::{
    db::{creation, jig::access::Viewer, student_media},
    error::{Class as Error, StudentJig as StudentJigError},
    extractor::TokenUser,
    service::{s3, ServiceData},
};

async fn list(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
    path: Path<ClassId>,
) -> Result<Json<ClassCreationListResponse>, Error> {
    let (teacher, _) = teacher(&db, &settings, &auth).await?;
    let creations = creation::list(&db, teacher, path.into_inner()).await?;
    Ok(Json(ClassCreationListResponse { creations }))
}

async fn approve(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
    path: Path<(ClassId, JigId)>,
    req: Json<<class::ApproveCreation as ApiEndpoint>::Req>,
) -> Result<HttpResponse, Error> {
    let (teacher, _) = teacher(&db, &settings, &auth).await?;
    require_pro(&db, teacher).await?;
    let (class, id) = path.into_inner();
    creation::approve(&db, teacher, class, id, req.version).await?;
    Ok(HttpResponse::NoContent().finish())
}

async fn stop_sharing(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
    path: Path<(ClassId, JigId)>,
) -> Result<HttpResponse, Error> {
    let (teacher, _) = teacher(&db, &settings, &auth).await?;
    let (class, id) = path.into_inner();
    creation::stop_sharing(&db, teacher, class, id).await?;
    Ok(HttpResponse::NoContent().finish())
}

async fn delete(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
    path: Path<(ClassId, JigId)>,
    s3: Option<ServiceData<s3::Client>>,
) -> Result<HttpResponse, Error> {
    let (teacher, _) = teacher(&db, &settings, &auth).await?;
    let (class, id) = path.into_inner();
    creation::delete(&db, teacher, class, id).await?;
    student_media::delete_files_soon(&db, s3);
    Ok(HttpResponse::NoContent().finish())
}

async fn add_feedback(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
    path: Path<(ClassId, JigId)>,
    req: Json<<class::AddFeedback as ApiEndpoint>::Req>,
) -> Result<HttpResponse, Error> {
    let (teacher, _) = teacher(&db, &settings, &auth).await?;
    require_pro(&db, teacher).await?;
    let (class, id) = path.into_inner();
    let comment = validate_feedback(req.sticker, &req.comment)
        .ok_or_else(|| Error::BadRequest("Choose a sticker or write a short comment".into()))?;
    let feedback = creation::add_feedback(&db, teacher, class, id, req.sticker, &comment).await?;
    Ok(HttpResponse::Created().json(feedback))
}

async fn delete_feedback(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
    path: Path<(ClassId, JigId, FeedbackId)>,
) -> Result<HttpResponse, Error> {
    let (teacher, _) = teacher(&db, &settings, &auth).await?;
    let (class, id, feedback) = path.into_inner();
    creation::delete_feedback(&db, teacher, class, id, feedback).await?;
    Ok(HttpResponse::NoContent().finish())
}

/// For anyone with the link. The answer says nothing about the teacher, class or school, and of
/// the student only the first name.
async fn family(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    req: Json<<student::OpenFamilyLink as ApiEndpoint>::Req>,
) -> Result<Json<FamilyJig>, StudentJigError> {
    let jig = creation::family(&db, req.token)
        .await?
        .ok_or(StudentJigError::NotFound)?;
    let play = play(&settings, jig.id, Viewer::Family(req.token), jig.version)?.into_inner();
    Ok(Json(FamilyJig {
        id: jig.id,
        title: jig.title,
        first_name: first_name(&jig.student).to_owned(),
        instructions: jig.instructions,
        play_url: play.url,
    }))
}

pub fn configure(cfg: &mut ServiceConfig) {
    cfg.route(
        <class::ListCreations as ApiEndpoint>::Path::PATH,
        class::ListCreations::METHOD.route().to(list),
    )
    .route(
        <class::ApproveCreation as ApiEndpoint>::Path::PATH,
        class::ApproveCreation::METHOD.route().to(approve),
    )
    .route(
        <class::StopSharing as ApiEndpoint>::Path::PATH,
        class::StopSharing::METHOD.route().to(stop_sharing),
    )
    .route(
        <class::DeleteCreation as ApiEndpoint>::Path::PATH,
        class::DeleteCreation::METHOD.route().to(delete),
    )
    .route(
        <class::AddFeedback as ApiEndpoint>::Path::PATH,
        class::AddFeedback::METHOD.route().to(add_feedback),
    )
    .route(
        <class::DeleteFeedback as ApiEndpoint>::Path::PATH,
        class::DeleteFeedback::METHOD.route().to(delete_feedback),
    )
    .route(
        <student::OpenFamilyLink as ApiEndpoint>::Path::PATH,
        student::OpenFamilyLink::METHOD.route().to(family),
    );
}
