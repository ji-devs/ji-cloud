//! Search inside JIGs: content-text carry-over on republish, and the admin
//! search settings endpoints.

use http::StatusCode;
use serde_json::{json, Value};
use sqlx::{
    postgres::{PgConnectOptions, PgPoolOptions},
    Row,
};

use crate::{
    fixture::Fixture,
    helpers::{initialize_server_and_get_db, LoginExt},
};

const JIG_ID: &str = "19becb2b-bff7-4c1b-bb2c-16f2e098d3d3";

/// Republishing moves the content text (and its translations) to the new live
/// row, so an unchanged republish keeps its translations.
#[sqlx::test]
async fn republish_carries_content_text_over(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (app, db) = initialize_server_and_get_db(
        &[
            Fixture::MetaKinds,
            Fixture::User,
            Fixture::Jig,
            Fixture::CategoryOrdering,
        ],
        &[],
        pool_opts,
        conn_opts,
    )
    .await;
    let handle = app.handle();
    let port = app.port();
    let _join_handle = tokio::spawn(app.run_until_stopped());

    let jig_id = uuid::Uuid::parse_str(JIG_ID)?;
    let client = reqwest::Client::new();

    let publish = || async {
        client
            .put(&format!(
                "http://0.0.0.0:{port}/v1/jig/{JIG_ID}/draft/publish"
            ))
            .login()
            .send()
            .await?
            .error_for_status()?;
        anyhow::Ok(())
    };

    let live_id = || async {
        let row = sqlx::query("select live_id from jig where id = $1")
            .bind(jig_id)
            .fetch_one(&db)
            .await?;
        anyhow::Ok(row.get::<uuid::Uuid, _>(0))
    };

    publish().await?;
    let first_live = live_id().await?;

    // Pretend the indexing and translation jobs ran on this live row.
    sqlx::query(
        r#"
insert into jig_data_content_text (jig_data_id, text, text_hash, segments, translated_excerpt, translated_hash)
values ($1, 'hello', 'hash', '[]', '{"iw": "שלום"}', 'hash:en,iw')
"#,
    )
    .bind(first_live)
    .execute(&db)
    .await?;

    publish().await?;
    let second_live = live_id().await?;
    assert_ne!(first_live, second_live);

    let rows = sqlx::query(
        "select jig_data_id, text_hash, translated_excerpt, translated_hash from jig_data_content_text",
    )
    .fetch_all(&db)
    .await?;

    // the old live row is gone (cascade), its content moved to the new one
    assert_eq!(rows.len(), 1);
    let row = &rows[0];
    assert_eq!(row.get::<uuid::Uuid, _>(0), second_live);
    assert_eq!(row.get::<String, _>(1), "hash");
    assert_eq!(row.get::<Value, _>(2), json!({"iw": "שלום"}));
    assert_eq!(
        row.get::<Option<String>, _>(3).as_deref(),
        Some("hash:en,iw")
    );

    handle.stop(true).await;

    Ok(())
}

/// Translation is off by default, and the settings are admin only.
#[sqlx::test]
async fn search_settings_default_off_and_admin_only(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (app, _db) =
        initialize_server_and_get_db(&[Fixture::User], &[], pool_opts, conn_opts).await;
    let handle = app.handle();
    let port = app.port();
    let _join_handle = tokio::spawn(app.run_until_stopped());

    let url = format!("http://0.0.0.0:{port}/v1/admin/search-settings");
    let client = reqwest::Client::new();

    // anonymous
    let resp = client.get(&url).send().await?;
    assert_eq!(resp.status(), StatusCode::UNAUTHORIZED);
    let resp = client
        .patch(&url)
        .json(&json!({"contentTranslationEnabled": true}))
        .send()
        .await?;
    assert_eq!(resp.status(), StatusCode::UNAUTHORIZED);

    // admin
    let body: Value = client
        .get(&url)
        .login()
        .send()
        .await?
        .error_for_status()?
        .json()
        .await?;
    assert_eq!(body["contentTranslationEnabled"], json!(false));
    assert_eq!(body["contentTranslationLanguages"], json!(["en", "iw"]));
    assert_eq!(body["contentTranslationCharBudget"], json!(5_000_000));
    assert_eq!(body["contentTranslationCharsUsed"], json!(0));
    assert_eq!(body["estimate"]["jigCount"], json!(0));

    // invalid language
    let resp = client
        .patch(&url)
        .json(&json!({"contentTranslationLanguages": ["en", "klingon"]}))
        .login()
        .send()
        .await?;
    assert_eq!(resp.status(), StatusCode::BAD_REQUEST);

    // negative budget
    let resp = client
        .patch(&url)
        .json(&json!({"contentTranslationCharBudget": -1}))
        .login()
        .send()
        .await?;
    assert_eq!(resp.status(), StatusCode::BAD_REQUEST);

    // valid update ("he" is accepted for Hebrew and stored as Google's "iw")
    let body: Value = client
        .patch(&url)
        .json(&json!({
            "contentTranslationLanguages": ["he", "es", "en"],
            "contentTranslationCharBudget": 1000,
            "resetCharsUsed": true,
        }))
        .login()
        .send()
        .await?
        .error_for_status()?
        .json()
        .await?;
    assert_eq!(body["contentTranslationEnabled"], json!(false));
    assert_eq!(
        body["contentTranslationLanguages"],
        json!(["en", "es", "iw"])
    );
    assert_eq!(body["contentTranslationCharBudget"], json!(1000));

    handle.stop(true).await;

    Ok(())
}

/// A signed-in user without the admin scope can't read or change the settings.
#[sqlx::test]
async fn search_settings_forbidden_without_admin_scope(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (app, _db) =
        initialize_server_and_get_db(&[Fixture::UserNoPerms], &[], pool_opts, conn_opts).await;
    let handle = app.handle();
    let port = app.port();
    let _join_handle = tokio::spawn(app.run_until_stopped());

    let url = format!("http://0.0.0.0:{port}/v1/admin/search-settings");
    let client = reqwest::Client::new();

    let resp = client.get(&url).login().send().await?;
    assert_eq!(resp.status(), StatusCode::FORBIDDEN);
    let resp = client
        .patch(&url)
        .json(&json!({"contentTranslationEnabled": true}))
        .login()
        .send()
        .await?;
    assert_eq!(resp.status(), StatusCode::FORBIDDEN);

    handle.stop(true).await;

    Ok(())
}
