//! KidZone: students signing in at `/kids`.

use actix_web::{
    cookie::{Cookie, CookieBuilder, SameSite},
    web::{Data, Json, Path, ServiceConfig},
    HttpRequest, HttpResponse,
};
use ji_core::settings::RuntimeSettings;
use shared::{
    api::{endpoints::student, ApiEndpoint, PathParts},
    domain::{
        class::GivenJigId,
        student::{
            student_cookie_name, EntryCodeResponse, StudentGivenResponse, StudentMeResponse,
        },
    },
};
use sqlx::PgPool;

use crate::{
    db,
    error::Student as Error,
    extractor::{IPAddress, Network, TokenStudent},
    http::endpoints::jig::codes::instance::open_play,
    token::auth_cookie_domain,
};

fn cookie(settings: &RuntimeSettings, token: String, longest: chrono::Duration) -> Cookie<'static> {
    let target = settings.remote_target();
    let mut builder = CookieBuilder::new(student_cookie_name(target), token)
        .http_only(true)
        .secure(!settings.is_local())
        .same_site(SameSite::Lax)
        .max_age(time::Duration::seconds(longest.num_seconds()))
        .path("/");
    if let Some(domain) = auth_cookie_domain(target) {
        builder = builder.domain(domain);
    }
    builder.finish()
}

async fn entry_code(
    db: Data<PgPool>,
    network: Network,
    req: Json<<student::EntryCode as ApiEndpoint>::Req>,
) -> Result<Json<EntryCodeResponse>, Error> {
    db::student::check_network(&db, &network.0).await?;
    if let Some(door) = db::student::door(&db, req.code).await? {
        return Ok(Json(EntryCodeResponse::Class(door)));
    }
    if db::student::is_play_code(&db, req.code).await? {
        return Ok(Json(EntryCodeResponse::PlayCode));
    }
    db::student::add_miss(&db, &network.0).await?;
    Err(Error::NotFound)
}

async fn signed_in(
    db: &PgPool,
    settings: &RuntimeSettings,
    token: String,
) -> Result<HttpResponse, Error> {
    let (id, _) = db::student::use_session(db, &token)
        .await?
        .ok_or(Error::Wrong)?;
    let me = db::student::me(db, id).await?.ok_or(Error::Wrong)?;
    let longest = db::student::longest_time(&db::limits::all(db).await?);
    Ok(HttpResponse::Created()
        .cookie(cookie(settings, token, longest))
        .json(me))
}

async fn sign_in(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    network: Network,
    req: Json<<student::SignIn as ApiEndpoint>::Req>,
) -> Result<HttpResponse, Error> {
    let key = settings
        .class_password_key
        .as_deref()
        .ok_or(Error::Disabled)?;
    db::student::check_network(&db, &network.0).await?;
    match db::student::sign_in(&db, key, req.code, req.student, &req.password).await {
        Ok(token) => signed_in(&db, &settings, token).await,
        Err(err) => {
            if matches!(err, Error::Wrong | Error::StudentWaitStarts) {
                db::student::add_miss(&db, &network.0).await?;
            }
            Err(err)
        }
    }
}

/// Not limited per network: a card's secret is too long to guess, and it's the way in for a class
/// whose network has to wait.
async fn card_sign_in(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    req: Json<<student::CardSignIn as ApiEndpoint>::Req>,
) -> Result<HttpResponse, Error> {
    let token = db::student::sign_in_with_card(&db, &req.token).await?;
    signed_in(&db, &settings, token).await
}

async fn me(
    db: Data<PgPool>,
    student: Option<TokenStudent>,
) -> Result<Json<StudentMeResponse>, Error> {
    let student = match student {
        Some(TokenStudent(id, _)) => db::student::me(&db, id).await?,
        None => None,
    };
    Ok(Json(StudentMeResponse { student }))
}

async fn sign_out(
    req: HttpRequest,
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
) -> Result<HttpResponse, Error> {
    if let Some(cookie) = req.cookie(student_cookie_name(settings.remote_target())) {
        db::student::sign_out(&db, cookie.value()).await?;
    }
    let mut gone = cookie(&settings, String::new(), chrono::Duration::zero());
    gone.make_removal();
    Ok(HttpResponse::NoContent().cookie(gone).finish())
}

async fn list_given(
    db: Data<PgPool>,
    student: TokenStudent,
) -> Result<Json<StudentGivenResponse>, Error> {
    let jigs = db::class_given::list_for_student(&db, student.0).await?;
    Ok(Json(StudentGivenResponse { jigs }))
}

async fn play_given(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    student: TokenStudent,
    ip_address: IPAddress,
    path: Path<GivenJigId>,
) -> Result<HttpResponse, Error> {
    let play = db::class_given::play(&db, student.0, path.into_inner(), ip_address).await?;
    Ok(HttpResponse::Created().json(open_play(&settings, play)?))
}

pub fn configure(cfg: &mut ServiceConfig) {
    cfg.route(
        <student::EntryCode as ApiEndpoint>::Path::PATH,
        student::EntryCode::METHOD.route().to(entry_code),
    )
    .route(
        <student::SignIn as ApiEndpoint>::Path::PATH,
        student::SignIn::METHOD.route().to(sign_in),
    )
    .route(
        <student::CardSignIn as ApiEndpoint>::Path::PATH,
        student::CardSignIn::METHOD.route().to(card_sign_in),
    )
    .route(
        <student::Me as ApiEndpoint>::Path::PATH,
        student::Me::METHOD.route().to(me),
    )
    .route(
        <student::SignOut as ApiEndpoint>::Path::PATH,
        student::SignOut::METHOD.route().to(sign_out),
    )
    .route(
        <student::ListGiven as ApiEndpoint>::Path::PATH,
        student::ListGiven::METHOD.route().to(list_given),
    )
    .route(
        <student::PlayGiven as ApiEndpoint>::Path::PATH,
        student::PlayGiven::METHOD.route().to(play_given),
    );
}
