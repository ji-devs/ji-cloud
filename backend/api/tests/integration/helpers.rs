use actix_web::dev::ServerHandle;
use chrono::{Duration, Utc};
use ji_cloud_api::http::Application;
use ji_core::settings::{JwkAudiences, RuntimeSettings};
use rand::Rng;
use shared::config::RemoteTarget;
use sqlx::postgres::PgPoolOptions;
use sqlx::{postgres::PgConnectOptions, Executor, PgPool};
use std::panic::{self, UnwindSafe};

use crate::fixture::Fixture;
use crate::service::{storage_out_of_reach, Service, TestServicesSettings};

pub trait LoginExt {
    fn login(self) -> Self;
    /// Signs in with another session row, by its token
    fn login_as(self, session: &str) -> Self;
}

impl LoginExt for reqwest::RequestBuilder {
    fn login(self) -> Self {
        self.login_as("Uv9rrKftNlHV0w2cbCHhf7wmtt5wQq8V")
    }

    fn login_as(self, session: &str) -> Self {
        const CSRF: &str = "iQzmm4e8hVP6poK5";

        let key = &**PASETO_KEY;

        let token = ji_cloud_api::token::create_auth_token_no_cookie(
            key,
            Duration::minutes(10),
            session,
            CSRF.to_owned(),
            Utc::now(),
        )
        .expect("failed to create auth token");

        self.header("X-CSRF", CSRF)
            .header("Cookie", format!("X-AUTH={}", token))
        //.header("Authorization", format!("Bearer {}", token)) // PASSED
        //.query(&[(shared::domain::session::AUTH_QUERY_NAME, token.as_str())]) // PASSED
    }
}

#[allow(dead_code)]
pub fn assert_snapshot<F: FnOnce() -> () + UnwindSafe>(f: F) -> anyhow::Result<()> {
    let result = panic::catch_unwind(f);

    match result {
        Err(_error) => Err(anyhow::anyhow!("Oops")),
        Ok(()) => Ok(()),
    }
}

#[must_use]
pub fn generate_paseto_key() -> [u8; 32] {
    let mut arr = [0; 32];
    rand::thread_rng().fill(&mut arr[..]);

    arr
}

/// Encrypts student passwords in tests
pub const CLASS_PASSWORD_KEY: [u8; 32] = [42; 32];

pub static PASETO_KEY: once_cell::sync::Lazy<Box<[u8; 32]>> =
    once_cell::sync::Lazy::new(|| Box::new(generate_paseto_key()));

pub async fn initialize_server(
    fixtures: &[Fixture],
    services: &[Service],
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> Application {
    let (app, _) = initialize_server_and_get_db(fixtures, services, pool_opts, conn_opts).await;

    app
}

/// The links to share an asset hold the site's address and a signature, which differ on each machine.
fn mask_share_links() {
    let mut settings = insta::Settings::clone_current();
    for key in ["shareUrl", "studentShareUrl"] {
        settings.add_redaction(&format!(".**.{key}"), "[link]");
    }
    // Each test has its own thread, so this never has to be undone.
    std::mem::forget(settings.bind_to_scope());
}

// FIXME: is there a cleaner way to get a db connection from the application?
pub async fn initialize_server_and_get_db(
    fixtures: &[Fixture],
    services: &[Service],
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> (Application, PgPool) {
    let _ = dotenv::dotenv().ok();
    mask_share_links();

    log_init();
    let jwk_verifier = ji_cloud_api::jwk::create_verifier(JwkAudiences {
        oauth_client: "".to_string(),
        api: "".to_string(),
    });

    // Gets database url
    let db = ji_cloud_api::db::get_test_pool(pool_opts, conn_opts)
        .await
        .expect("failed to get db");

    for fixture in fixtures {
        db.execute(fixture.as_query())
            .await
            .expect("failed to execute fixture");
    }

    let s3 = services.contains(&Service::S3).then(storage_out_of_reach);
    let (mail, _, algolia) = match services.iter().all(|service| *service == Service::S3) {
        true => (None, None, None),
        false => {
            let settings = TestServicesSettings::new().await;
            match settings {
                Ok(s) => s.init_services(services).await,
                Err(e) => {
                    log::info!("Error while reading test service settings: {:?}", e);
                    (None, None, None)
                }
            }
        }
    };

    // todo: cache this.
    let mut settings = RuntimeSettings::new(
        RemoteTarget::Local,
        0,
        0,
        None,
        None,
        None,
        PASETO_KEY.clone(),
        None,
        None,
        None,
    );
    settings.class_password_key = Some(Box::new(CLASS_PASSWORD_KEY));

    let app = ji_cloud_api::http::build(
        db.clone(),
        settings,
        s3,
        None, // TODO add test
        algolia,
        None,
        jwk_verifier,
        mail,
        None,
        None,
        None,
    )
    .expect("failed to initialize server");

    (app, db)
}

pub async fn setup_service(
    fixtures: &[Fixture],
    services: &[Service],
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> (ServerHandle, u16) {
    let app = initialize_server(fixtures, services, pool_opts, conn_opts).await;

    let handle = app.handle();

    let port = app.port();

    let _join_handle = tokio::spawn(app.run_until_stopped());

    (handle, port)
}

pub fn log_init() {
    let _ = env_logger::builder()
        .is_test(true)
        .parse_filters("info,sqlx::query=warn,sqlx::postgres::notice=warn")
        .parse_default_env()
        .try_init();
}

/// Checks that republishing a JIG, resource or playlist keeps the live row's
/// search translations when the name/description is unchanged, and clears them
/// (and the asset's translate status, so the translation job runs again) when
/// it changed. `asset` is the table name and the URL segment.
pub async fn check_translations_survive_republish(
    fixtures: &[Fixture],
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
    asset: &str,
    asset_id: &str,
) -> anyhow::Result<()> {
    use serde_json::{json, Value};
    use sqlx::Row;

    let (app, db) = initialize_server_and_get_db(fixtures, &[], pool_opts, conn_opts).await;
    let handle = app.handle();
    let port = app.port();
    let _join_handle = tokio::spawn(app.run_until_stopped());

    let id = uuid::Uuid::parse_str(asset_id)?;
    let client = reqwest::Client::new();

    let publish = || async {
        client
            .put(&format!(
                "http://0.0.0.0:{port}/v1/{asset}/{asset_id}/draft/publish"
            ))
            .login()
            .send()
            .await?
            .error_for_status()?;
        anyhow::Ok(())
    };

    let patch = |body: Value| {
        let client = &client;
        async move {
            client
                .patch(&format!("http://0.0.0.0:{port}/v1/{asset}/{asset_id}"))
                .json(&body)
                .login()
                .send()
                .await?
                .error_for_status()?;
            anyhow::Ok(())
        }
    };

    // Pretend the translation job has run on the current live row.
    let mark_translated = || async {
        sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
update {asset}_data
set translated_name = '{{"es": "nombre"}}'::jsonb,
    translated_description = '{{"es": "descripcion"}}'::jsonb
from {asset}
where {asset}.id = $1 and {asset}_data.id = {asset}.live_id
"#
        )))
        .bind(id)
        .execute(&db)
        .await?;

        sqlx::query(sqlx::AssertSqlSafe(format!(
            "update {asset} set name_translate_status = 2, description_translate_status = 2 where id = $1"
        )))
        .bind(id)
        .execute(&db)
        .await?;
        anyhow::Ok(())
    };

    // (live_id, translated_name, translated_description, name status, description status)
    let live_state = || async {
        let row = sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
select {asset}.live_id, translated_name, translated_description,
       name_translate_status, description_translate_status
from {asset}
join {asset}_data on {asset}_data.id = {asset}.live_id
where {asset}.id = $1
"#
        )))
        .bind(id)
        .fetch_one(&db)
        .await?;

        anyhow::Ok((
            row.get::<uuid::Uuid, _>(0),
            row.get::<Value, _>(1),
            row.get::<Value, _>(2),
            row.get::<Option<i16>, _>(3),
            row.get::<Option<i16>, _>(4),
        ))
    };

    let translated_name = json!({"es": "nombre"});
    let translated_description = json!({"es": "descripcion"});
    let empty = json!({});

    let result = async {
        // Make sure the draft has a description, then do a first publish.
        patch(json!({"displayName": "translation test", "description": "a description"})).await?;
        publish().await?;
        mark_translated().await?;

        // Republish with nothing changed: translations and status are kept.
        let (old_live_id, ..) = live_state().await?;
        publish().await?;
        let (live_id, name, description, name_status, description_status) = live_state().await?;
        assert_ne!(live_id, old_live_id, "publish should create a new live row");
        assert_eq!(name, translated_name);
        assert_eq!(description, translated_description);
        assert_eq!(name_status, Some(2));
        assert_eq!(description_status, Some(2));

        // Republish with a new name: only the name is translated again.
        patch(json!({"displayName": "a new name"})).await?;
        publish().await?;
        let (_, name, description, name_status, description_status) = live_state().await?;
        assert_eq!(name, empty);
        assert_eq!(name_status, None);
        assert_eq!(description, translated_description);
        assert_eq!(description_status, Some(2));

        // Republish with a new description: only the description is translated again.
        mark_translated().await?;
        patch(json!({"description": "a new description"})).await?;
        publish().await?;
        let (_, name, description, name_status, description_status) = live_state().await?;
        assert_eq!(name, translated_name);
        assert_eq!(name_status, Some(2));
        assert_eq!(description, empty);
        assert_eq!(description_status, None);

        // A live row that already lost its translations (status 2, but '{}'),
        // republished unchanged, is left alone: past content isn't translated
        // again unless its text changes.
        mark_translated().await?;
        sqlx::query(sqlx::AssertSqlSafe(format!(
            r#"
update {asset}_data
set translated_name = '{{}}'::jsonb
from {asset}
where {asset}.id = $1 and {asset}_data.id = {asset}.live_id
"#
        )))
        .bind(id)
        .execute(&db)
        .await?;
        publish().await?;
        let (_, name, description, name_status, description_status) = live_state().await?;
        assert_eq!(name, empty);
        assert_eq!(name_status, Some(2));
        assert_eq!(description, translated_description);
        assert_eq!(description_status, Some(2));

        anyhow::Ok(())
    }
    .await;

    handle.stop(true).await;

    result
}
