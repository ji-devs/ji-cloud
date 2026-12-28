use std::sync::Arc;

use actix_web::{
    web::{self, Bytes, Data, Json, Query, ServiceConfig},
    HttpResponse,
};
use argon2::{password_hash::SaltString, Argon2, PasswordHasher};
use chrono::{Duration, Utc};
use futures::try_join;
use ji_core::settings::RuntimeSettings;
use rand::{
    distributions::{Alphanumeric, DistString},
    thread_rng,
};
use sendgrid::v3::Email;
use serde::{Deserialize, Serialize};
use shared::{
    api::endpoints::{
        user::{
            self, Browse, BrowseFollowers, BrowseFollowing, BrowsePlaylists, BrowsePublicUser,
            BrowseResources, BrowseUserJigs, ChangePassword, Create, CreateColor, CreateFont,
            CreateProfile, Delete, DeleteColor, DeleteFont, Follow, GetColors, GetFonts,
            GetPublicUser, PatchProfile, PatchProfileAdminData, Profile, ResetEmail, ResetPassword,
            Search, SearchUser, SwitchToBasicAuth, Unfollow, UpdateColor, UpdateFont, UserLookup,
            VerifyEmail, VerifyResetEmail,
        },
        ApiEndpoint, PathParts,
    },
    domain::{
        billing::AccountType,
        image::{ImageId, ImageSize},
        limits::LimitName,
        session::{NewSessionResponse, OAuthProvider},
        user::{
            ChangePasswordRequest, CreateProfileRequest, ResetEmailResponse, UserBrowseResponse,
            UserId, UserLookupQuery, UserSearchResponse, VerifyEmailRequest,
            VerifyResetEmailRequest,
        },
    },
    error::{IntoAnyhow, ServiceError, ServiceKindError},
    media::MediaLibrary,
};
use sqlx::{postgres::PgDatabaseError, PgConnection, PgPool};
use tracing::{instrument, Instrument};
use uuid::Uuid;

use crate::{
    db::{self, user::upsert_profile},
    domain::NoContentClearAuth,
    error::{self},
    extractor::{ScopeAdmin, SessionCreateProfile, SessionDelete, TokenSessionOf, TokenUser},
    service::{mail, s3, ServiceData},
    stripe::create_stripe_client,
    token::{clear_host_auth_cookie, create_auth_token, SessionMask},
};
use crate::{
    extractor::TokenUserWithScope,
    token::{create_update_email_token, validate_token},
};

use super::jig::page_limit;

mod color;
mod font;
pub mod public_user;

#[instrument(skip(txn, email_address, mail))]
pub async fn send_verification_email(
    txn: &mut PgConnection,
    user_id: UserId,
    email_address: String,
    mail: &mail::Client,
    pages_url: &str,
) -> Result<(), ServiceError> {
    let session = db::session::create(
        &mut *txn,
        user_id,
        Some(&(Utc::now() + Duration::hours(1))),
        SessionMask::VERIFY_EMAIL,
        None,
    )
    .await
    .into_anyhow()?;

    let template = mail
        .signup_verify_template()
        .map_err(ServiceError::DisabledService)?;

    let email_link = format!("{}/user/verify-email/{}", pages_url, session);

    mail.send_signup_verify(template, Email::new(email_address), email_link)
        .await?;

    Ok(())
}

#[instrument(skip(txn, email_address, mail))]
async fn send_welcome_jigzi_email(
    txn: &mut PgConnection,
    user_id: UserId,
    email_address: String,
    mail: &mail::Client,
    pages_url: &str,
) -> Result<(), ServiceError> {
    let first_name = db::user::get_given_name(&mut *txn, user_id)
        .await
        .into_anyhow()?;

    let template = mail
        .welcome_jigzi_template()
        .map_err(ServiceError::DisabledService)?;

    mail.send_welcome_jigzi(
        template,
        Email::new(email_address),
        pages_url.to_string(),
        first_name,
    )
    .await?;

    Ok(())
}

/// What an email calls somebody who has not finished signing up, and so has no name yet.
const NAMELESS: &str = "there";

#[instrument(skip(txn, email_address, mail))]
async fn send_password_email(
    txn: &mut PgConnection,
    user_id: UserId,
    email_address: String,
    mail: &mail::Client,
    pages_url: &str,
    is_oauth: bool,
) -> Result<(), ServiceError> {
    if !is_oauth {
        let session = db::session::create(
            &mut *txn,
            user_id,
            Some(&(Utc::now() + Duration::hours(1))),
            SessionMask::CHANGE_PASSWORD,
            None,
        )
        .await
        .into_anyhow()?;

        let first_name = db::user::find_given_name(&mut *txn, user_id)
            .await
            .into_anyhow()?
            .unwrap_or_else(|| NAMELESS.to_owned());

        let template = mail
            .password_reset_template()
            .map_err(ServiceError::DisabledService)?;

        let email_link = format!("{}/user/password-reset/{}", pages_url, session);

        mail.send_password_reset(template, Email::new(email_address), email_link, first_name)
            .await?;
    } else {
        mail.send_oauth_password_reset(Email::new(email_address), OAuthProvider::Google)
            .await?;
    }

    Ok(())
}

#[instrument(skip(txn, mail))]
async fn send_reset_email(
    txn: &mut PgConnection,
    user_id: UserId,
    email_address: String,
    mail: &mail::Client,
    pages_url: &str,
) -> Result<(), ServiceError> {
    let session = db::session::create(
        &mut *txn,
        user_id,
        Some(&(Utc::now() + Duration::hours(1))),
        SessionMask::CHANGE_EMAIL,
        None,
    )
    .await
    .into_anyhow()?;

    let first_name = db::user::get_given_name(&mut *txn, user_id)
        .await
        .into_anyhow()?;

    let template = mail
        .email_reset_template()
        .map_err(ServiceError::DisabledService)?;

    let email_link = format!("{}/user/verify-email-reset/{}", pages_url, session);

    // email_link contains the session id
    mail.send_email_reset(template, Email::new(email_address), email_link, first_name)
        .await?;

    Ok(())
}

#[instrument(skip_all)]
async fn hash_password(pass: String) -> anyhow::Result<String> {
    let pass_hash = actix_web::web::block(move || {
        let password_hasher = Argon2::default();

        let salt = SaltString::generate(thread_rng());
        password_hasher
            .hash_password(pass.as_bytes(), &salt.as_salt())
            .map_err(|it| anyhow::anyhow!("{}", it))
            .map(|it| it.to_string())
    })
    .await??;

    Ok(pass_hash)
}

/// Whether an email can be sent there at all: something before the `@`, and a site with a dot after it.
fn is_email_address(email: &str) -> bool {
    let Some((name, site)) = email.split_once('@') else {
        return false;
    };
    !name.is_empty()
        && !email.chars().any(char::is_whitespace)
        && !site.contains('@')
        && site.contains('.')
        && site.split('.').all(|part| !part.is_empty())
}

/// Create a user
#[instrument(skip_all)]
async fn create_user(
    config: Data<RuntimeSettings>,
    mail: ServiceData<mail::Client>,
    db: Data<PgPool>,
    req: Json<<Create as ApiEndpoint>::Req>,
) -> Result<HttpResponse, error::Register> {
    let req = req.into_inner();

    if req.password.is_empty() {
        return Err(anyhow::anyhow!("properly handle empty password error").into());
    }

    let email = req.email.to_lowercase();
    if !is_email_address(&email) {
        return Err(error::Register::InvalidEmail);
    }

    let mut txn = db.begin().await.into_anyhow()?;

    // FIXME simplify these queries
    let exists_basic = sqlx::query!(
        r#"select exists(select 1 from user_auth_basic where email = $1::text) as "exists!""#,
        email
    )
    .fetch_one(&mut *txn)
    .instrument(tracing::info_span!("check basic exists"))
    .await
    .into_anyhow()?
    .exists;

    let exists_google = sqlx::query!(
        r#"select exists(select 1 from user_email where email = $1::text) as "exists!""#,
        email
    )
    .fetch_one(&mut *txn)
    .instrument(tracing::info_span!("check google exists"))
    .await
    .into_anyhow()?
    .exists;
    match (exists_basic, exists_google) {
        (true, _) => {
            txn.rollback().await.into_anyhow()?;
            return Err(error::Email::TakenBasic.into());
        }
        (false, true) => {
            txn.rollback().await.into_anyhow()?;
            return Err(error::Email::TakenGoogle.into());
        }
        (false, false) => (), // do nothing
    }

    let user = sqlx::query!(r#"insert into "user" default values returning id"#)
        .fetch_one(&mut *txn)
        .instrument(tracing::info_span!("insert user"))
        .await
        .into_anyhow()?;

    let pass_hash = hash_password(req.password).await?;

    sqlx::query!(
        "insert into user_auth_basic (user_id, email, password) values ($1, $2::text, $3)",
        user.id,
        email,
        pass_hash.to_string(),
    )
    .execute(&mut *txn)
    .instrument(tracing::info_span!("insert user_basic_auth"))
    .await
    .into_anyhow()?;

    send_verification_email(
        &mut txn,
        UserId(user.id),
        email,
        &mail,
        &config.remote_target().pages_url(),
    )
    .await
    .map_err(error::Register::from)?;

    txn.commit().await.into_anyhow()?;

    Ok(HttpResponse::NoContent().finish())
}

/// Verify emails
#[instrument(skip_all)]
async fn verify_email(
    config: Data<RuntimeSettings>,
    mail: ServiceData<mail::Client>,
    db: Data<PgPool>,
    req: Json<<VerifyEmail as ApiEndpoint>::Req>,
) -> Result<HttpResponse, error::VerifyEmail> {
    let req = req.into_inner();

    match req {
        VerifyEmailRequest::Resend { email } => {
            let mut txn = db.begin().await?;

            let lowercase_email = &email.to_lowercase();

            // Check both basic auth and Google auth for unverified emails
            let user = sqlx::query!(
                r#"
select user_id "id!: UserId"
from (
    select user_id, email from user_auth_basic
    union all
    select user_id, unverified_email as email from user_auth_google where unverified_email is not null
) as pending_emails
where
    email = $1::text and
    not exists(select 1 from user_email where user_id = pending_emails.user_id)
"#,
                lowercase_email
            )
            .fetch_optional(&mut *txn)
            .instrument(tracing::info_span!("get user_id"))
            .await?;

            let user = match user {
                Some(user) => user,
                None => return Ok(HttpResponse::NoContent().into()),
            };

            // make sure they can't use the old link anymore
            db::session::clear_any(&mut txn, user.id, SessionMask::VERIFY_EMAIL).await?;

            send_verification_email(
                &mut txn,
                user.id,
                lowercase_email.to_string(),
                &mail,
                &config.remote_target().pages_url(),
            )
            .await
            .map_err(|it| match it {
                ServiceError::InternalServerError(it) => {
                    error::VerifyEmail::InternalServerError(it.into())
                }
                ServiceError::DisabledService(it) => {
                    error::ServiceSession::DisabledService(it).into()
                }
                ServiceError::Forbidden => error::VerifyEmail::Forbidden,

                ServiceError::ResourceNotFound => error::VerifyEmail::ResourceNotFound,
            })?;

            txn.commit().await?;

            Ok(HttpResponse::NoContent().into())
        }

        VerifyEmailRequest::Verify { token } => {
            let mut txn = db.begin().await?;

            // Get email from either basic auth or Google auth
            let user = sqlx::query!(
                r#"
insert into user_email (user_id, email)
select session.user_id, coalesce(
    (select lower(email) from user_auth_basic where user_id = session.user_id),
    (select lower(unverified_email) from user_auth_google where user_id = session.user_id)
)
from session
where
    session.token = $1 and
    session.expires_at > now() and
    (session.scope_mask & $2) = $2 and
    (
        exists(select 1 from user_auth_basic where user_id = session.user_id) or
        exists(select 1 from user_auth_google where user_id = session.user_id and unverified_email is not null)
    )
returning user_id as "id!: UserId"
"#,
                token,
                SessionMask::VERIFY_EMAIL.bits(),
            )
            .fetch_optional(&mut *txn) // Result<Option<UserId>, Error>
            .instrument(tracing::info_span!("insert user_email"))
            .await
            .map_err(|err| match err {
                sqlx::Error::Database(err)
                    if err.downcast_ref::<PgDatabaseError>().constraint()
                        == Some("user_email_email_key") =>
                {
                    error::VerifyEmail::Email(error::Email::TakenBasic)
                }
                err => err.into(),
            })?
            .ok_or(error::VerifyEmail::ServiceSession(
                error::ServiceSession::Unauthorized,
            ))?;

            // Clear the unverified email from user_auth_google if present
            sqlx::query!(
                "update user_auth_google set unverified_email = null where user_id = $1",
                user.id.0
            )
            .execute(&mut *txn)
            .await?;

            // make sure they can't use the link, now that they're verified.
            db::session::clear_any(&mut txn, user.id, SessionMask::VERIFY_EMAIL).await?;

            let login_ttl = config
                .login_token_valid_duration
                .unwrap_or(Duration::weeks(2));

            let valid_until = Utc::now() + Duration::hours(1);

            let session = db::session::create(
                &mut txn,
                user.id,
                Some(&valid_until),
                SessionMask::PUT_PROFILE,
                None,
            )
            .await?;

            txn.commit().await?;

            let (csrf, cookie) = create_auth_token(
                &config.token_secret,
                config.is_local(),
                config.remote_target(),
                login_ttl,
                &session,
            )?;

            let mut res = HttpResponse::Created();
            if let Some(cookie) = clear_host_auth_cookie(config.remote_target()) {
                res.cookie(cookie);
            }

            Ok(res.cookie(cookie).json(NewSessionResponse { csrf }))
        }
    }
}

/// Lookup a user.
#[instrument(skip(db))]
async fn user_lookup(
    db: Data<PgPool>,
    query: Query<UserLookupQuery>,
) -> Result<Json<<UserLookup as ApiEndpoint>::Res>, error::UserNotFound> {
    let query = query.into_inner();

    db::user::lookup(db.as_ref(), query.id, query.name.as_deref())
        .await?
        .map(Json)
        .ok_or(error::UserNotFound::UserNotFound)
}

fn validate_register_req(req: &CreateProfileRequest) -> Result<(), error::UserUpdate> {
    if req.username.is_empty() {
        return Err(error::UserUpdate::Username(error::Username::Empty));
    }

    Ok(())
}

/// Create a user profile.
#[instrument(skip_all)]
async fn create_profile(
    settings: Data<RuntimeSettings>,
    db: Data<PgPool>,
    s3: ServiceData<s3::Client>,
    signup_user: TokenSessionOf<SessionCreateProfile>,
    req: Json<CreateProfileRequest>,
    mail: ServiceData<mail::Client>,
) -> actix_web::Result<HttpResponse, error::UserUpdate> {
    validate_register_req(&req)?;

    let req = req.into_inner();

    let user_id = signup_user.claims.user_id;

    let signup_country = req
        .location
        .clone()
        .and_then(|location| db::user::get_location(Some(location)).country_short);
    let should_block_signup = signup_country.as_deref().map_or(false, |country| {
        settings
            .blocked_countries
            .iter()
            .any(|blocked_country| blocked_country == country)
    });

    let profile_image_id: Option<ImageId> = match req.profile_image_url {
        Some(ref url) => create_user_profile_image(&db, &s3, &url, &user_id)
            .await
            .ok(),
        None => None,
    };

    let mut upsert_txn = db.begin().await?;

    upsert_profile(&mut upsert_txn, &req, profile_image_id, user_id).await?;

    db::session::delete(&mut upsert_txn, &signup_user.claims.token).await?;

    upsert_txn.commit().await?;

    if should_block_signup {
        sqlx::query!(
            r#"
update "user"
set flagged = true,
    blocked = true
where id = $1
            "#,
            user_id.0,
        )
        .execute(db.as_ref())
        .instrument(tracing::info_span!("block signup user"))
        .await?;

        return Err(error::UserUpdate::InternalServerError(anyhow::anyhow!(
            "blocked signup country: {}",
            signup_country.unwrap_or_default(),
        ))
        .into());
    }

    let mut txn = db.begin().await?;

    let login_ttl = settings
        .login_token_valid_duration
        .unwrap_or(Duration::weeks(2));

    let session = db::session::create(
        &mut txn,
        user_id,
        Some(&(Utc::now() + login_ttl)),
        SessionMask::GENERAL,
        None,
    )
    .await?;

    let (csrf, cookie) = create_auth_token(
        &settings.token_secret,
        settings.is_local(),
        settings.remote_target(),
        login_ttl,
        &session,
    )?;

    let email = db::user::get_email(&mut txn, user_id).await?;

    send_welcome_jigzi_email(
        &mut txn,
        user_id,
        email,
        &mail,
        &settings.remote_target().pages_url(),
    )
    .await
    .map_err(|e| {
        error::UserUpdate::InternalServerError(anyhow::anyhow!(
            "failed to send welcome jigzi email: {:?}",
            e
        ))
    })?;

    txn.commit().await?;

    let mut res = HttpResponse::Created();
    if let Some(cookie) = clear_host_auth_cookie(settings.remote_target()) {
        res.cookie(cookie);
    }

    Ok(res.cookie(cookie).json(NewSessionResponse { csrf }))
}

#[instrument(skip(pool, s3))]
async fn create_user_profile_image(
    pool: &PgPool,
    s3: &s3::Client,
    url: &str,
    user_id: &UserId,
) -> anyhow::Result<ImageId> {
    // create entry in user library library -> ID
    let profile_image_id =
        db::image::user::create(&*pool, user_id, ImageSize::UserProfile, "").await?;

    let client: reqwest::Client = reqwest::ClientBuilder::new()
        .connect_timeout(std::time::Duration::from_secs(5))
        .timeout(std::time::Duration::from_secs(10))
        .build()?;

    // todo: this `?` should be a ClientError or "proxy/gateway error"
    let mut response: reqwest::Response = client
        .get(url)
        .send()
        .instrument(tracing::info_span!("fetch url"))
        .await?;

    let most = db::limits::all(pool).await?.bytes(LimitName::PictureMb);
    let mut data = Vec::new();

    while let Some(chunk) = response.chunk().await? {
        let chunk: Bytes = chunk;
        if data.len() + chunk.len() <= most {
            data.extend_from_slice(&chunk[..]);
        } else {
            return Err(anyhow::anyhow!("todo: better error here (data too big)").into());
        }
    }

    log::trace!("data was {} bytes long", data.len());

    let data = Arc::new(data);

    // process
    let (original, resized, thumbnail) = actix_web::web::block(move || {
        let original = image::load_from_memory(&data)?;
        crate::image_ops::generate_images(&original, ImageSize::Sticker)
    })
    .instrument(tracing::info_span!("process image"))
    .await??;

    // upload to ID
    s3.upload_png_images(
        MediaLibrary::User,
        profile_image_id.0,
        original,
        resized,
        thumbnail,
    )
    .await?;

    sqlx::query!(
        //language=SQL
        r#"
update user_image_upload
set uploaded_at       = now(),
    processed_at      = now(),
    processing_result = true
where image_id = $1
"#,
        profile_image_id.0
    )
    .execute(pool)
    .instrument(tracing::info_span!("update user_image_upload"))
    .await?;

    Ok(profile_image_id)
}

/// reset user email
#[instrument(skip(settings, mail, db, claims))]
async fn email_reset(
    settings: Data<RuntimeSettings>,
    mail: ServiceData<mail::Client>,
    db: Data<PgPool>,
    claims: TokenUser,
    req: Json<<ResetEmail as ApiEndpoint>::Req>,
) -> Result<Json<<ResetEmail as ApiEndpoint>::Res>, error::Register> {
    // add authorized user to get user id
    let req = req.into_inner();
    let user_id = claims.user_id();

    let mut txn = db.begin().await.into_anyhow()?;

    let lowercase_email = req.email.to_lowercase();

    // 0. validate the email
    // FIXME simplify these queries - maybe make this a separate function to be used with update email
    let exists_basic = sqlx::query!(
        r#"select exists(select 1 from user_auth_basic where email = $1::text) as "exists!""#,
        lowercase_email
    )
    .fetch_one(&mut *txn)
    .instrument(tracing::info_span!("validate email"))
    .await
    .into_anyhow()?
    .exists;

    let exists_google = sqlx::query!(
        r#"select exists(select 1 from user_email where email = $1::text) as "exists!""#,
        lowercase_email
    )
    .fetch_one(&mut *txn)
    .instrument(tracing::info_span!("check google exists"))
    .await
    .into_anyhow()?
    .exists;

    match (exists_basic, exists_google) {
        (true, _) => {
            txn.rollback().await.into_anyhow()?;
            return Err(error::Email::TakenBasic.into());
        }
        (false, true) => {
            txn.rollback().await.into_anyhow()?;
            return Err(error::Email::TakenGoogle.into());
        }
        (false, false) => (), // do nothing
    }

    // 1. generate a paseto token for this instance
    let paseto_token: String = create_update_email_token(
        &settings.token_secret,
        Duration::hours(1),
        &lowercase_email,
        Utc::now(),
        &user_id.0,
    )?;

    // 2. Send email reset email with token
    send_reset_email(
        &mut txn,
        user_id,
        lowercase_email,
        &mail,
        &settings.remote_target().pages_url(),
    )
    .await
    .map_err(error::Register::from)?;

    txn.commit().await.into_anyhow()?;

    Ok(Json(ResetEmailResponse { paseto_token }))
}

fn validate_patch_profile_req(
    req: &Json<<PatchProfile as ApiEndpoint>::Req>,
) -> Result<(), error::UserUpdate> {
    match &req.username {
        Some(username) if username.is_empty() => {
            Err(error::UserUpdate::Username(error::Username::Empty))
        }
        _ => Ok(()),
    }
}

impl From<TokenUser> for UserId {
    fn from(token: TokenUser) -> Self {
        token.0.user_id
    }
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EmailToken {
    /// The new email instance this token is for.
    pub email: String,

    /// The uuid instance this token is for.
    pub user_id: UserId,
}

/// Verify email reset email
#[instrument(skip(settings, mail, db))]
async fn verify_email_reset(
    settings: Data<RuntimeSettings>,
    mail: ServiceData<mail::Client>,
    db: Data<PgPool>,
    req: Json<<VerifyResetEmail as ApiEndpoint>::Req>,
) -> Result<HttpResponse, error::VerifyEmail> {
    let req = req.into_inner();

    match req {
        VerifyResetEmailRequest::Resend { paseto_token } => {
            let mut txn = db.begin().await?;

            let token: EmailToken = validate_email_token(paseto_token, &settings.token_secret)?;

            let email = &token.email.to_lowercase();

            // 1. generate a paseto token for this instance
            let paseto_token: String = create_update_email_token(
                &settings.token_secret,
                Duration::hours(1),
                &email,
                Utc::now(),
                &token.user_id.into(),
            )?;

            // make sure they can't use the old link anymore
            db::session::clear_any(&mut txn, token.user_id, SessionMask::CHANGE_EMAIL).await?;

            send_reset_email(
                &mut txn,
                token.user_id,
                email.to_string(),
                &mail,
                &settings.remote_target().pages_url(),
            )
            .await
            .map_err(|it| match it {
                ServiceError::InternalServerError(it) => {
                    error::VerifyEmail::InternalServerError(it.into())
                }
                ServiceError::DisabledService(it) => {
                    error::ServiceSession::DisabledService(it).into()
                }
                ServiceError::Forbidden => error::VerifyEmail::Forbidden,

                ServiceError::ResourceNotFound => error::VerifyEmail::Forbidden,
            })?;

            txn.commit().await?;

            Ok(HttpResponse::Ok().json(ResetEmailResponse { paseto_token }))
        }

        VerifyResetEmailRequest::Verify {
            paseto_token,
            force_logout,
        } => {
            let mut txn = db.begin().await?;

            let token: EmailToken = validate_email_token(paseto_token, &settings.token_secret)?;

            // Check if email exists
            let email = sqlx::query!(
                r#"select email::text as "email!" from user_email where user_id = $1 for share"#,
                token.user_id.0
            )
            .fetch_optional(&mut *txn)
            .instrument(tracing::info_span!("email exists"))
            .await?;

            let email = match email {
                Some(email) => email.email.to_lowercase(),
                None => return Err(anyhow::anyhow!("Handle no confirmed email").into()),
            };

            // make sure they can't use the link, now that they're email has changed.
            db::session::clear_any(&mut txn, token.user_id, SessionMask::CHANGE_EMAIL).await?;

            // update user_auth_basic table
            sqlx::query!(
                r#"
        update user_auth_basic
        set email = $3::text
        where user_id = $1 and email = $2::text
        "#,
                token.user_id.0,
                &email,
                token.email
            )
            .execute(&mut *txn)
            .instrument(tracing::info_span!("update user_auth_basic"))
            .await?;

            // update user_email table
            sqlx::query!(
                r#"
        update user_email
        set email = $3::text
        where user_id = $1 and email = $2::text
        "#,
                token.user_id.0,
                &email,
                token.email
            )
            .execute(&mut *txn)
            .instrument(tracing::info_span!("update user_email"))
            .await?;

            if force_logout {
                sqlx::query!("delete from session where user_id = $1", token.user_id.0)
                    .execute(&mut *txn)
                    .instrument(tracing::info_span!("force logout"))
                    .await?;
                db::connected_app::delete_all(&mut txn, token.user_id).await?;
            }

            txn.commit().await?;

            Ok(HttpResponse::NoContent().finish())
        }
    }
}

#[instrument(skip_all)]
pub fn validate_email_token(
    paseto_token: String,
    token_key: &[u8; 32],
) -> Result<EmailToken, error::VerifyEmail> {
    let token = validate_token(&paseto_token, None, token_key)
        .map_err(|_| error::VerifyEmail::Email(error::Email::Empty))?;

    let (user_id, new_email) = (
        serde_json::from_value::<UserId>(token["id"].clone())?,
        serde_json::from_value::<String>(token["sub"].clone())?,
    );

    Ok(EmailToken {
        email: new_email.to_lowercase(),
        user_id,
    })
}

/// Update your profile.
#[instrument(skip(db, claims))]
async fn patch_profile(
    db: Data<PgPool>,
    claims: TokenUser,
    req: Json<<PatchProfile as ApiEndpoint>::Req>,
) -> Result<HttpResponse, error::UserUpdate> {
    validate_patch_profile_req(&req)?;
    let user_id = claims.user_id();

    db::user::update_profile(&*db, user_id, req.into_inner()).await?;

    Ok(HttpResponse::NoContent().finish())
}

/// Update your profile.
async fn patch_profile_admin_data(
    db: Data<PgPool>,
    _auth: TokenUserWithScope<ScopeAdmin>,
    req: Json<<PatchProfileAdminData as ApiEndpoint>::Req>,
    path: web::Path<UserId>,
    settings: Data<RuntimeSettings>,
) -> Result<HttpResponse, error::UserUpdate> {
    let user_id: UserId = path.into_inner();

    let user_profile = db::user::get_profile(&*db, &user_id).await?;

    if user_profile.is_none() {
        return Err(error::UserUpdate::UserNotFound);
    }

    let user_profile = user_profile.unwrap();

    let new_email = req.email.clone();
    let email_changed = user_profile.email != new_email;

    db::user::update_profile_admin_data(&*db, user_id, req.into_inner()).await?;

    let account = db::account::get_account_by_user_id(&*db, &user_id).await?;
    let update_stripe = account.as_ref().map_or(false, |account| {
        matches!(account.account_type, AccountType::Individual)
    });
    if update_stripe {
        let stripe_id = match account {
            Some(account) => account.stripe_customer_id,
            None => None,
        };

        if let Some(customer_id) = stripe_id {
            if email_changed {
                let client = create_stripe_client(&settings)?;
                let mut update_customer = stripe::UpdateCustomer::default();
                update_customer.email = Some(new_email.as_str());

                stripe::Customer::update(&client, &customer_id.into(), update_customer).await?;
            }
        }
    }

    Ok(HttpResponse::NoContent().finish())
}

/// Get a user's profile.
#[instrument(skip_all)]
async fn get_profile(
    db: Data<PgPool>,
    claims: TokenUser,
) -> Result<Json<<Profile as ApiEndpoint>::Res>, error::UserNotFound> {
    // todo: figure out how to do `<Profile as ApiEndpoint>::Err`
    let user_id = claims.user_id();

    match db::user::get_profile(db.as_ref(), &user_id).await? {
        Some(mut profile) => {
            let account_summary =
                db::account::get_user_account_summary(db.as_ref(), &user_id).await?;

            profile.account_summary = account_summary;
            Ok(Json(profile))
        }
        None => Err(error::UserNotFound::UserNotFound),
    }
}

/// Switch to basic auth
#[instrument(skip_all)]
async fn switch_to_basic_auth(
    config: Data<RuntimeSettings>,
    db: Data<PgPool>,
    claims: TokenUser,
    mail: ServiceData<mail::Client>,
) -> Result<HttpResponse, error::UserNotFound> {
    let user_id = claims.user_id();

    let mut generator = rand::thread_rng();

    let random_password = Alphanumeric.sample_string(&mut generator, 16);
    let pass_hash = hash_password(random_password).await?;

    let profile = db::user::get_profile(db.as_ref(), &user_id).await?.unwrap();

    let mut txn = db.begin().await.into_anyhow()?;

    let uuid: Uuid = user_id.into();

    sqlx::query!(
        r#"delete from "user_auth_google" where user_id = $1"#,
        &uuid,
    )
    .execute(&mut *txn)
    .await?;

    sqlx::query!(
        "insert into user_auth_basic (user_id, email, password) values ($1, $2::text, $3)",
        &uuid,
        profile.email,
        pass_hash,
    )
    .execute(&mut *txn)
    .await
    .into_anyhow()?;

    send_password_email(
        &mut txn,
        user_id,
        profile.email,
        mail.as_ref(),
        &config.remote_target().pages_url(),
        false,
    )
    .await?;

    txn.commit().await.into_anyhow()?;

    Ok(HttpResponse::NoContent().finish())
}

/// Delete your account
#[instrument(skip_all)]
async fn delete(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    session: TokenSessionOf<SessionDelete>,
    algolia: ServiceData<crate::algolia::Manager>,
) -> Result<NoContentClearAuth, error::Server> {
    sqlx::query!(
        r#"delete from "user" where id = $1"#,
        session.claims.user_id.0
    )
    .execute(db.as_ref())
    .await?;

    algolia.delete_public_user(session.claims.user_id).await;

    Ok(NoContentClearAuth(settings.remote_target()))
}

/// Reset password
#[instrument(skip_all)]
async fn reset_password(
    config: Data<RuntimeSettings>,
    req: Json<<ResetPassword as ApiEndpoint>::Req>,
    db: Data<PgPool>,
    mail: ServiceData<mail::Client>,
) -> Result<HttpResponse, ServiceError> {
    let req = req.into_inner();

    let mut txn = db.begin().await.into_anyhow()?;

    let email = req.email.to_lowercase();

    // includes check for oauth email
    let user = sqlx::query!(
        r#"
        select user_id "user_id: UserId",
        (
           select
             case
                when exists(select 1 from user_auth_basic where user_auth_basic.email = lower($1::text)) = true then false
                else true
            end
        )     as "is_oauth!",
        (select blocked from "user" where id = user_email.user_id) as "blocked?"
         from user_email
         where email = lower($1::text)"#,
        &email
    )
    .fetch_optional(&mut *txn)
    .instrument(tracing::info_span!("get user_id"))
    .await.into_anyhow()?;

    let (user_id, is_oauth, blocked) = match user {
        Some(user) => (user.user_id, user.is_oauth, user.blocked.unwrap_or(false)),
        None => return Ok(HttpResponse::NoContent().finish()),
    };

    // Silently skip sending email for blocked users
    if blocked {
        return Ok(HttpResponse::NoContent().finish());
    }

    send_password_email(
        &mut txn,
        user_id,
        email,
        mail.as_ref(),
        &config.remote_target().pages_url(),
        is_oauth,
    )
    .await?;

    txn.commit().await.into_anyhow()?;

    Ok(HttpResponse::NoContent().finish())
}

/// Change password
#[instrument(skip_all)]
async fn put_password(
    db: Data<PgPool>,
    req: Json<<ChangePassword as ApiEndpoint>::Req>,
) -> Result<HttpResponse, error::ServiceSession> {
    let ChangePasswordRequest::Change {
        password,
        force_logout,
        token,
    } = req.into_inner();

    if password.is_empty() {
        return Err(anyhow::anyhow!("properly handle empty password error").into());
    }

    let mut txn = db.begin().await?;

    let user_id = db::session::get_onetime(&mut txn, SessionMask::CHANGE_PASSWORD, &token)
        .await?
        .ok_or(error::ServiceSession::Unauthorized)?;

    // todo: handle duplicate emails

    let email = sqlx::query!(
        r#"select email::text as "email!" from user_email where user_id = $1 for share"#,
        user_id.0
    )
    .fetch_optional(&mut *txn)
    .instrument(tracing::info_span!("get email address"))
    .await?;

    let email = match email {
        Some(email) => email.email.to_lowercase(),
        None => return Err(anyhow::anyhow!("Handle no confirmed email").into()),
    };

    let pass_hash = hash_password(password).await?;

    sqlx::query!("delete from user_auth_basic where user_id = $1", user_id.0)
        .execute(&mut *txn)
        .instrument(tracing::info_span!("delete user_auth_basic"))
        .await?;

    let user_to_delete = sqlx::query!(
        r#"select user_id "id!: UserId" from user_auth_basic where user_id <> $1 and email = $2 for update"#,
        user_id.0,
        email as _
    )
    .fetch_optional(&mut *txn)
    .instrument(tracing::info_span!("get user_id"))
    .await.into_anyhow()?;

    if let Some(user_to_delete) = user_to_delete {
        sqlx::query!(r#"delete from "user" where id = $1"#, user_to_delete.id.0)
            .execute(&mut *txn)
            .instrument(tracing::info_span!("delete user_to_delete"))
            .await
            .into_anyhow()?;
    }

    sqlx::query!(
        r#"
insert into user_auth_basic (user_id, email, password)
values ($1, $2::text, $3)
"#,
        user_id.0,
        &email,
        pass_hash.to_string(),
    )
    .execute(&mut *txn)
    .instrument(tracing::info_span!("insert user_auth_basic"))
    .await
    .into_anyhow()?;

    if force_logout {
        sqlx::query!("delete from session where user_id = $1", user_id.0)
            .execute(&mut *txn)
            .instrument(tracing::info_span!("delete session"))
            .await
            .into_anyhow()?;
        db::connected_app::delete_all(&mut txn, user_id)
            .await
            .into_anyhow()?;
    }

    txn.commit().await?;

    Ok(HttpResponse::NoContent().finish())
}

#[instrument(skip_all)]
async fn browse(
    db: Data<PgPool>,
    _auth: TokenUserWithScope<ScopeAdmin>,
    query: Option<Query<<user::Browse as ApiEndpoint>::Req>>,
) -> Result<Json<<user::Browse as ApiEndpoint>::Res>, error::Auth> {
    let query = query.map_or_else(Default::default, Query::into_inner);

    let page_limit = page_limit(query.page_limit)
        .await
        .map_err(|e| error::Auth::InternalServerError(e))?;

    let browse_future = db::user::browse(
        db.as_ref(),
        query.user_id,
        query.page.unwrap_or(0) as i32,
        page_limit,
        query.badge.to_owned(),
        query.blocked,
        query.flagged,
    );

    let total_count_future = db::user::filtered_count(
        db.as_ref(),
        query.user_id,
        query.badge.to_owned(),
        query.blocked,
        query.flagged,
    );

    let (users, total_count) = try_join!(browse_future, total_count_future,)?;

    let pages = (total_count / (page_limit as u64)
        + (total_count % (page_limit as u64) != 0) as u64) as u32;

    Ok(Json(UserBrowseResponse {
        users,
        pages,
        total_user_count: total_count,
    }))
}

/// Search for public user profile.
pub async fn search(
    db: Data<PgPool>,
    _auth: TokenUserWithScope<ScopeAdmin>,
    algolia: ServiceData<crate::algolia::Client>,
    query: Option<Query<<user::SearchUser as ApiEndpoint>::Req>>,
) -> Result<Json<<user::SearchUser as ApiEndpoint>::Res>, ServiceError> {
    let query = query.map_or_else(Default::default, Query::into_inner);

    let page_limit = page_limit(query.page_limit).await?;

    let (ids, pages, total_hits) = algolia
        .search_user(
            &query.q,
            query.user_id,
            page_limit,
            query.page,
            query.blocked,
            query.flagged,
        )
        .await?
        .ok_or_else(|| ServiceError::DisabledService(ServiceKindError::Algolia))?;

    let users: Vec<_> = db::user::get_by_ids(db.as_ref(), &ids)
        .await
        .into_anyhow()?;

    Ok(Json(UserSearchResponse {
        users,
        pages,
        total_user_count: total_hits,
    }))
}

pub fn configure(cfg: &mut ServiceConfig) {
    cfg.route(
        <ResetEmail as ApiEndpoint>::Path::PATH,
        ResetEmail::METHOD.route().to(email_reset),
    )
    .route(
        <VerifyResetEmail as ApiEndpoint>::Path::PATH,
        VerifyResetEmail::METHOD.route().to(verify_email_reset),
    )
    .route(
        <Profile as ApiEndpoint>::Path::PATH,
        Profile::METHOD.route().to(get_profile),
    )
    .route(
        <SwitchToBasicAuth as ApiEndpoint>::Path::PATH,
        SwitchToBasicAuth::METHOD.route().to(switch_to_basic_auth),
    )
    .route(
        <Create as ApiEndpoint>::Path::PATH,
        Create::METHOD.route().to(create_user),
    )
    .route(
        <Browse as ApiEndpoint>::Path::PATH,
        Browse::METHOD.route().to(browse),
    )
    .route(
        <SearchUser as ApiEndpoint>::Path::PATH,
        SearchUser::METHOD.route().to(search),
    )
    .route(
        <VerifyEmail as ApiEndpoint>::Path::PATH,
        VerifyEmail::METHOD.route().to(verify_email),
    )
    .route(
        <ResetPassword as ApiEndpoint>::Path::PATH,
        ResetPassword::METHOD.route().to(reset_password),
    )
    .route(
        <ChangePassword as ApiEndpoint>::Path::PATH,
        ChangePassword::METHOD.route().to(put_password),
    )
    .route(
        <CreateProfile as ApiEndpoint>::Path::PATH,
        CreateProfile::METHOD.route().to(create_profile),
    )
    .route(
        <PatchProfileAdminData as ApiEndpoint>::Path::PATH,
        PatchProfileAdminData::METHOD
            .route()
            .to(patch_profile_admin_data),
    )
    .route(
        <PatchProfile as ApiEndpoint>::Path::PATH,
        PatchProfile::METHOD.route().to(patch_profile),
    )
    .route(
        <UserLookup as ApiEndpoint>::Path::PATH,
        UserLookup::METHOD.route().to(user_lookup),
    )
    .route(
        <Delete as ApiEndpoint>::Path::PATH,
        Delete::METHOD.route().to(delete),
    )
    .route(
        <GetColors as ApiEndpoint>::Path::PATH,
        GetColors::METHOD.route().to(color::get),
    )
    .route(
        <UpdateColor as ApiEndpoint>::Path::PATH,
        UpdateColor::METHOD.route().to(color::update),
    )
    .route(
        <CreateColor as ApiEndpoint>::Path::PATH,
        CreateColor::METHOD.route().to(color::create),
    )
    .route(
        <DeleteColor as ApiEndpoint>::Path::PATH,
        DeleteColor::METHOD.route().to(color::delete),
    )
    .route(
        <GetFonts as ApiEndpoint>::Path::PATH,
        GetFonts::METHOD.route().to(font::get),
    )
    .route(
        <UpdateFont as ApiEndpoint>::Path::PATH,
        UpdateFont::METHOD.route().to(font::update),
    )
    .route(
        <CreateFont as ApiEndpoint>::Path::PATH,
        CreateFont::METHOD.route().to(font::create),
    )
    .route(
        <DeleteFont as ApiEndpoint>::Path::PATH,
        DeleteFont::METHOD.route().to(font::delete),
    )
    .route(
        <Search as ApiEndpoint>::Path::PATH,
        Search::METHOD.route().to(public_user::search),
    )
    .route(
        <BrowsePublicUser as ApiEndpoint>::Path::PATH,
        BrowsePublicUser::METHOD.route().to(public_user::browse),
    )
    .route(
        <BrowseUserJigs as ApiEndpoint>::Path::PATH,
        BrowseUserJigs::METHOD
            .route()
            .to(public_user::browse_user_jigs),
    )
    .route(
        <BrowseResources as ApiEndpoint>::Path::PATH,
        BrowseResources::METHOD
            .route()
            .to(public_user::browse_user_resources),
    )
    .route(
        <BrowsePlaylists as ApiEndpoint>::Path::PATH,
        BrowsePlaylists::METHOD
            .route()
            .to(public_user::browse_user_playlists),
    )
    .route(
        <GetPublicUser as ApiEndpoint>::Path::PATH,
        GetPublicUser::METHOD.route().to(public_user::get),
    )
    .route(
        <BrowseFollowers as ApiEndpoint>::Path::PATH,
        BrowseFollowers::METHOD
            .route()
            .to(public_user::browse_user_followers),
    )
    .route(
        <BrowseFollowing as ApiEndpoint>::Path::PATH,
        BrowseFollowing::METHOD
            .route()
            .to(public_user::browse_user_followings),
    )
    .route(
        <Follow as ApiEndpoint>::Path::PATH,
        Follow::METHOD.route().to(public_user::follow),
    )
    .route(
        <Unfollow as ApiEndpoint>::Path::PATH,
        Unfollow::METHOD.route().to(public_user::unfollow),
    );
}

#[cfg(test)]
mod tests {
    use super::is_email_address;

    #[test]
    fn email_addresses() {
        for email in ["a@b.co", "a.b+c@mail.site.co.il", "a/b@example.com"] {
            assert!(is_email_address(email), "{email}");
        }
        for email in [
            "",
            "@",
            "name@",
            "@site.org",
            "name@site",
            "name@site..org",
            "a b@c.org",
            "a@b@c.org",
        ] {
            assert!(!is_email_address(email), "{email}");
        }
    }
}
