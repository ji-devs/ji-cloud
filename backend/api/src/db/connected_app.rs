//! AI apps that people let into their account: see [`crate::service::connected_app`].

use shared::domain::{
    connected_app::{ConnectedApp, ConnectedAppId},
    user::UserId,
};
use sqlx::{PgConnection, PgPool};

/// SHA-256 of something secret
pub type Hash = [u8; 32];

/// How long an app may take to pick up its tokens
const CODE_SECONDS: f64 = 600.0;
/// An app that isn't used for this long has to ask again
const IDLE_DAYS: i32 = 90;
/// How long a refresh token still works after a new one was given: the answer may have got lost
const GRACE_SECONDS: f64 = 120.0;

/// A yes on the approval page.
pub struct NewApp<'a> {
    pub name: &'a str,
    pub site: Option<&'a str>,
    pub client: Hash,
    pub redirect_uri: &'a str,
    pub code_challenge: &'a str,
    pub code: Hash,
}

/// Save a yes, until the app picks up its tokens. Clears away what nobody uses any more.
pub async fn create(db: &PgPool, user: UserId, app: NewApp<'_>) -> sqlx::Result<()> {
    sqlx::query!(
        //language=SQL
        r#"
delete from connected_app
where (code_hash is not null and created_at < now() - make_interval(secs => $1))
   or last_used_at < now() - make_interval(days => $2)
"#,
        CODE_SECONDS,
        IDLE_DAYS,
    )
    .execute(db)
    .await?;
    sqlx::query!(
        //language=SQL
        r#"
insert into connected_app (user_id, name, site, client_hash, redirect_uri, code_challenge, code_hash)
values ($1, $2, $3, $4, $5, $6, $7)
"#,
        user.0,
        app.name,
        app.site,
        &app.client[..],
        app.redirect_uri,
        app.code_challenge,
        &app.code[..],
    )
    .execute(db)
    .await?;
    Ok(())
}

/// Give the app that has this code its first refresh token. A code works once, also when the rest
/// of the request is wrong.
pub async fn redeem_code(
    db: &PgPool,
    code: Hash,
    client: Hash,
    redirect_uri: &str,
    code_challenge: &str,
    refresh: Hash,
) -> sqlx::Result<Option<ConnectedAppId>> {
    let mut txn = db.begin().await?;
    let app = sqlx::query!(
        //language=SQL
        r#"
update connected_app set code_hash = null, refresh_hash = $2, refreshed_at = now(), last_used_at = now()
where code_hash = $1 and created_at > now() - make_interval(secs => $3)
returning id, client_hash, redirect_uri, code_challenge
"#,
        &code[..],
        &refresh[..],
        CODE_SECONDS,
    )
    .fetch_optional(&mut *txn)
    .await?;
    let Some(app) = app else {
        return Ok(None);
    };
    let is_right = app.client_hash == client
        && app.redirect_uri == redirect_uri
        && app.code_challenge == code_challenge;
    if !is_right {
        sqlx::query!("delete from connected_app where id = $1", app.id)
            .execute(&mut *txn)
            .await?;
    }
    txn.commit().await?;
    Ok(is_right.then_some(ConnectedAppId(app.id)))
}

/// Swap a refresh token for the one that follows it. The last one works again for a moment, with the
/// same answer. An old one that turns up later means that somebody else has a copy, so the access
/// ends.
pub async fn refresh(
    db: &PgPool,
    old: Hash,
    client: Hash,
    new: Hash,
) -> sqlx::Result<Option<ConnectedAppId>> {
    let app = sqlx::query_scalar!(
        //language=SQL
        r#"
update connected_app
set old_refresh_hash = $1, refresh_hash = $3,
    refreshed_at = case when refresh_hash = $1 then now() else refreshed_at end,
    last_used_at = now()
where client_hash = $2
  and last_used_at > now() - make_interval(days => $4)
  and (refresh_hash = $1
       or old_refresh_hash = $1 and refreshed_at > now() - make_interval(secs => $5))
returning id
"#,
        &old[..],
        &client[..],
        &new[..],
        IDLE_DAYS,
        GRACE_SECONDS,
    )
    .fetch_optional(db)
    .await?;
    if app.is_none() {
        let ended = sqlx::query!(
            "delete from connected_app where old_refresh_hash = $1 and client_hash = $2",
            &old[..],
            &client[..],
        )
        .execute(db)
        .await?;
        if ended.rows_affected() > 0 {
            log::warn!("an app's old refresh token turned up again, so its access ended");
        }
    }
    Ok(app.map(ConnectedAppId))
}

/// The person an app works for, while it has access and they aren't blocked.
pub async fn user_of(db: &PgPool, id: ConnectedAppId) -> sqlx::Result<Option<UserId>> {
    let user = sqlx::query_scalar!(
        //language=SQL
        r#"
update connected_app set last_used_at = now()
from "user"
where connected_app.id = $1 and refresh_hash is not null
  and "user".id = user_id and not "user".blocked
returning user_id
"#,
        id.0,
    )
    .fetch_optional(db)
    .await?;
    Ok(user.map(UserId))
}

/// The apps that have access to the user's account, newest first.
pub async fn list(db: &PgPool, user: UserId) -> sqlx::Result<Vec<ConnectedApp>> {
    let rows = sqlx::query!(
        //language=SQL
        r#"
select id, name, site, created_at, last_used_at
from connected_app
where user_id = $1 and refresh_hash is not null
  and last_used_at > now() - make_interval(days => $2)
order by created_at desc
"#,
        user.0,
        IDLE_DAYS,
    )
    .fetch_all(db)
    .await?;
    Ok(rows
        .into_iter()
        .map(|row| ConnectedApp {
            id: ConnectedAppId(row.id),
            name: row.name,
            site: row.site,
            created_at: row.created_at,
            last_used_at: row.last_used_at,
        })
        .collect())
}

/// Take an app's access away; `false` if it isn't one of the user's.
pub async fn delete(db: &PgPool, user: UserId, id: ConnectedAppId) -> sqlx::Result<bool> {
    let done = sqlx::query!(
        "delete from connected_app where id = $1 and user_id = $2",
        id.0,
        user.0,
    )
    .execute(db)
    .await?;
    Ok(done.rows_affected() == 1)
}

/// Take every app's access away, as when the person signs out everywhere.
pub async fn delete_all(txn: &mut PgConnection, user: UserId) -> sqlx::Result<()> {
    sqlx::query!("delete from connected_app where user_id = $1", user.0)
        .execute(txn)
        .await?;
    Ok(())
}
