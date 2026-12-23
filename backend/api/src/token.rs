use actix_web::cookie::{Cookie, CookieBuilder, SameSite};
use chrono::{DateTime, Duration, Utc};
use http::StatusCode;
use paseto::{PasetoBuilder, TimeBackend};
use rand::Rng;
use serde_json::json;
use shared::{
    config::RemoteTarget,
    domain::{
        session::auth_cookie_name,
        user::{UserId, UserScope},
    },
};
use sqlx::PgPool;
use tracing::instrument;
use uuid::Uuid;

use crate::{
    db::jig::access::JigPass,
    error::{self, BasicError},
};

const AUTHORIZED_FOOTER: &str = "authorized";

pub struct SessionClaims {
    pub user_id: UserId,
    pub token: String,
    /// An admin is signed in as this user
    pub impersonated: bool,
}

/// The claims that are used as part of the user's token.
#[derive(Debug, serde::Serialize, serde::Deserialize, Clone)]
struct AuthorizedTokenClaims {
    /// The session this token is for.
    pub sub: String,

    /// The csrf that must match for the token to be considered valid.
    csrf: String,
}

bitflags::bitflags! {
    #[derive(sqlx::Type)]
    pub struct SessionMask: i16 {
        const GENERAL_API = 0b0000_0000_0000_0001;
        const PUT_PROFILE = 0b0000_0000_0000_0010;
        const VERIFY_EMAIL = 0b0000_0000_0000_0100;
        const CHANGE_PASSWORD = 0b0000_0000_0000_1000;
        const DELETE_ACCOUNT = 0b0000_0000_0001_0000;
        const CHANGE_EMAIL = 0b0000_0000_0010_0000;
        const REPORT_EMAIL = 0b0000_0000_0100_0000;
        const WELCOME_EMAIL = 0b0000_0000_1000_0000;

        const GENERAL = Self::GENERAL_API.bits | Self::DELETE_ACCOUNT.bits;
        const ONE_TIME = Self::CHANGE_PASSWORD.bits | Self::VERIFY_EMAIL.bits;
    }
}

pub fn validate_token(
    token_string: &str,
    footer: Option<&str>,
    token_key: &[u8; 32],
) -> Result<serde_json::Value, actix_web::Error> {
    let token = paseto::validate_local_token(token_string, footer, token_key, &TimeBackend::Chrono);

    let err = match token {
        Ok(token) => return Ok(token),
        Err(e) => e,
    };

    let err_401 = |message: &'static str| {
        BasicError::with_message(StatusCode::UNAUTHORIZED, message.to_owned())
    };

    let e = match err.downcast::<paseto::errors::GenericError>() {
        Ok(paseto::errors::GenericError::ExpiredToken {}) => err_401("Expired token"),
        Ok(paseto::errors::GenericError::InvalidNotBeforeToken {}) => {
            err_401("Token is not valid yet")
        }
        Ok(paseto::errors::GenericError::InvalidFooter {}) => err_401(
            "Token footer is wrong (this currently means the token is meant for something else)",
        ),

        Ok(_) => err_401("Invalid token"),
        Err(e) => {
            return Err(
                error::ise(anyhow::anyhow!("Server failure for decoding token: {}", e)).into(),
            )
        }
    };

    Err(e.into())
}

// todo: accept a transaction instead so that we can do `for share` row locks
pub async fn check_login_token(
    db: &PgPool,
    token_string: &str,
    csrf: Option<&str>,
    token_key: &[u8; 32],
    min_mask: SessionMask,
) -> Result<SessionClaims, actix_web::Error> {
    let token = validate_token(token_string, Some(AUTHORIZED_FOOTER), token_key)?;

    let claims: AuthorizedTokenClaims = serde_json::from_value(token)
        .map_err(Into::into)
        .map_err(error::ise)?;

    if let Some(s) = csrf {
        if claims.csrf != s {
            return Err(BasicError::new(StatusCode::UNAUTHORIZED).into());
        }
    }

    let session_info = sqlx::query!(
        r#"
update session
set last_used = now()
where
    token = $1 and
    expires_at < now() is not true and
    (scope_mask & $2) = $2 and
    exists(select 1 from "user" where id = session.user_id and blocked = false) and
    (impersonator_id is null or exists(select 1 from user_scope where user_scope.user_id = impersonator_id and user_scope.scope = $3))
returning user_id, impersonator_id is not null as "impersonated!"
"#,
        &claims.sub,
        min_mask.bits as i16,
        UserScope::Admin as i16
    )
    .fetch_optional(db)
    .await
    .map_err(anyhow::Error::from)
    .map_err(error::ise)?
    .ok_or_else(|| BasicError::new(StatusCode::UNAUTHORIZED))?;

    let cleared_signup_flag = sqlx::query!(
        r#"
update "user"
set flagged = false
where id = $1
and flagged = true
and created_at <= now() - interval '5 minutes'
returning id
        "#,
        session_info.user_id,
    )
    .fetch_optional(db)
    .await
    .map_err(anyhow::Error::from)
    .map_err(error::ise)?;

    if cleared_signup_flag.is_some() {
        sqlx::query!(
            "update user_profile set updated_at = now() where user_id = $1",
            session_info.user_id,
        )
        .execute(db)
        .await
        .map_err(anyhow::Error::from)
        .map_err(error::ise)?;
    }

    if min_mask.intersects(SessionMask::ONE_TIME) {
        sqlx::query!("delete from session where token = $1", &claims.sub)
            .execute(db)
            .await
            .map_err(Into::into)
            .map_err(error::ise)?;
    }

    Ok(SessionClaims {
        user_id: UserId(session_info.user_id),
        token: claims.sub,
        impersonated: session_info.impersonated,
    })
}

pub fn create_auth_token(
    token_secret: &[u8; 32],
    local_insecure: bool,
    remote_target: RemoteTarget,
    valid_duration: Duration,
    session: &str,
) -> anyhow::Result<(String, Cookie<'static>)> {
    let csrf = generate_csrf();

    let now = Utc::now();

    let token =
        create_auth_token_no_cookie(token_secret, valid_duration, session, csrf.clone(), now)?;

    let valid_duration = time::Duration::seconds(valid_duration.num_seconds());

    Ok((
        csrf,
        create_cookie(token, local_insecure, remote_target, valid_duration),
    ))
}

pub fn create_auth_token_no_cookie(
    token_secret: &[u8; 32],
    valid_duration: Duration,
    session: &str,
    csrf: String,
    now: DateTime<Utc>,
) -> anyhow::Result<String> {
    PasetoBuilder::new()
        .set_expiration(&(now + valid_duration))
        .set_not_before(&now)
        .set_issued_at(Some(now))
        .set_encryption_key(token_secret)
        .set_claim("csrf", serde_json::Value::String(csrf))
        .set_subject(&session)
        .set_footer(AUTHORIZED_FOOTER)
        .build()
        .map_err(|err| anyhow::anyhow!("failed to create token: {}", err))
}

#[must_use]
fn create_cookie(
    token: String,
    local_insecure: bool,
    remote_target: RemoteTarget,
    ttl: time::Duration,
) -> Cookie<'static> {
    let mut builder = CookieBuilder::new(auth_cookie_name(remote_target), token)
        .http_only(true)
        .secure(!local_insecure)
        .same_site(SameSite::Lax)
        .max_age(ttl)
        .path("/");

    if let Some(domain) = auth_cookie_domain(remote_target) {
        builder = builder.domain(domain);
    }

    builder.finish()
}

#[must_use]
pub fn auth_cookie_domain(remote_target: RemoteTarget) -> Option<&'static str> {
    match remote_target {
        RemoteTarget::Local => None,
        RemoteTarget::Sandbox => Some("sandbox.jigzi.org"),
        RemoteTarget::Release => Some("jigzi.org"),
    }
}

#[must_use]
pub fn clear_host_auth_cookie(remote_target: RemoteTarget) -> Option<Cookie<'static>> {
    auth_cookie_domain(remote_target).map(|_| {
        let mut cookie = CookieBuilder::new(auth_cookie_name(remote_target), "")
            .http_only(true)
            .secure(true)
            .same_site(SameSite::Strict)
            .path("/")
            .finish();
        cookie.make_removal();
        cookie
    })
}

#[must_use]
pub fn generate_csrf() -> String {
    let mut bytes = [0_u8; 32];
    rand::thread_rng().fill(&mut bytes[..]);
    base64::encode_config(&bytes, base64::URL_SAFE)
}

pub fn create_player_session_instance_token(
    token_secret: &[u8; 32],
    valid_duration: Duration,
    session_instance_id: &Uuid,
    now: DateTime<Utc>,
) -> anyhow::Result<String> {
    PasetoBuilder::new()
        .set_expiration(&(now + valid_duration))
        .set_not_before(&now)
        .set_issued_at(Some(now))
        .set_encryption_key(token_secret)
        .set_subject(&session_instance_id.to_string())
        .build()
        .map_err(|err| anyhow::anyhow!("failed to create player session instance token: {}", err))
}

const JIG_PASS_FOOTER: &str = "jig-pass";
/// A pass is checked against the JIG and its viewer on every request, so this only tidies up.
const JIG_PASS_DURATION_HOURS: i64 = 8;

pub fn create_jig_pass(token_secret: &[u8; 32], pass: &JigPass) -> anyhow::Result<String> {
    let now = Utc::now();
    PasetoBuilder::new()
        .set_expiration(&(now + Duration::hours(JIG_PASS_DURATION_HOURS)))
        .set_encryption_key(token_secret)
        .set_footer(JIG_PASS_FOOTER)
        .set_claim("pass", serde_json::to_value(pass)?)
        .build()
        .map_err(|err| anyhow::anyhow!("failed to create a JIG pass: {err}"))
}

pub fn read_jig_pass(token_secret: &[u8; 32], token: &str) -> Option<JigPass> {
    let mut claims = validate_token(token, Some(JIG_PASS_FOOTER), token_secret).ok()?;
    serde_json::from_value(claims.get_mut("pass")?.take()).ok()
}

#[instrument(skip_all)]
pub fn create_update_email_token(
    token_secret: &[u8; 32],
    valid_duration: Duration,
    user_email: &str,
    now: DateTime<Utc>,
    session_instance_id: &Uuid,
) -> anyhow::Result<String> {
    PasetoBuilder::new()
        .set_expiration(&(now + valid_duration))
        .set_not_before(&now)
        .set_issued_at(Some(now))
        .set_encryption_key(token_secret)
        .set_subject(&user_email.to_lowercase())
        .set_claim("id", json!(session_instance_id.to_string()))
        // .set_subject(&session_instance_id.to_string())
        .build()
        .map_err(|err| anyhow::anyhow!("failed to create update email token: {}", err))
}
