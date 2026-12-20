use http::StatusCode;
use shared::domain::{
    jig::TextDirection,
    module::body::tracing::{Guide, Stroke},
    tracing_alphabet::{
        AlphabetSource, TracingAlphabetCreateRequest, TracingAlphabetId,
        TracingAlphabetListResponse, TracingAlphabetResponse, TracingGlyphCreate,
        TracingGlyphUpdateRequest,
    },
    CreateResponse,
};
use sqlx::{
    postgres::{PgConnectOptions, PgPoolOptions},
    PgPool,
};

use crate::{
    fixture::Fixture,
    helpers::{initialize_server_and_get_db, LoginExt},
};

/// A user who is not the one signed in by `login()`.
const OTHER_USER: &str = "7b96a41c-e406-11eb-8176-efd86dd7f444";

fn create_request(name: &str) -> TracingAlphabetCreateRequest {
    TracingAlphabetCreateRequest {
        name: name.to_string(),
        direction: TextDirection::LeftToRight,
        source: AlphabetSource::Font,
        has_case: false,
        glyphs: ["А", "Б", "В"]
            .iter()
            .map(|label| TracingGlyphCreate {
                label: label.to_string(),
                case: None,
                guide: Guide::Outline("M100 100 L900 900".to_string()),
                lane_width: 160.0,
            })
            .collect(),
    }
}

async fn create(
    client: &reqwest::Client,
    port: u16,
    name: &str,
) -> anyhow::Result<reqwest::Response> {
    Ok(client
        .post(&format!("http://0.0.0.0:{port}/v1/tracing-alphabet"))
        .login()
        .json(&create_request(name))
        .send()
        .await?)
}

async fn list(
    client: &reqwest::Client,
    port: u16,
    include_hidden: bool,
) -> anyhow::Result<TracingAlphabetListResponse> {
    Ok(client
        .get(&format!(
            "http://0.0.0.0:{port}/v1/tracing-alphabet?include_hidden={include_hidden}"
        ))
        .login()
        .send()
        .await?
        .error_for_status()?
        .json()
        .await?)
}

/// An alphabet created by another user, inserted directly.
async fn insert_other_users_alphabet(db: &PgPool) -> anyhow::Result<TracingAlphabetId> {
    sqlx::query(
        r#"insert into "user" (id, created_at) values ($1::uuid, now()) on conflict do nothing"#,
    )
    .bind(OTHER_USER)
    .execute(db)
    .await?;
    let id: (uuid::Uuid,) = sqlx::query_as(
        r#"insert into tracing_alphabet (name, direction, source, created_by)
           values ('Greek', 0, 0, $1::uuid) returning id"#,
    )
    .bind(OTHER_USER)
    .fetch_one(db)
    .await?;
    sqlx::query(
        r#"insert into tracing_glyph (alphabet_id, idx, label, guide)
           values ($1, 0, 'Α', '{"Outline": "M100 100 L900 900"}')"#,
    )
    .bind(id.0)
    .execute(db)
    .await?;
    Ok(TracingAlphabetId(id.0))
}

/// Create, list, get, and draw a glyph's strokes.
#[sqlx::test]
async fn create_list_and_draw(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (app, _db) =
        initialize_server_and_get_db(&[Fixture::User], &[], pool_opts, conn_opts).await;
    let handle = app.handle();
    let port = app.port();
    let _join_handle = tokio::spawn(app.run_until_stopped());
    let client = reqwest::Client::new();

    let resp = create(&client, port, "  Russian  ").await?;
    assert_eq!(resp.status(), StatusCode::CREATED);
    let CreateResponse { id } = resp.json::<CreateResponse<TracingAlphabetId>>().await?;

    let listed = list(&client, port, false).await?;
    assert_eq!(listed.alphabets.len(), 1);
    let summary = &listed.alphabets[0];
    assert_eq!(summary.id, id);
    // stored trimmed
    assert_eq!(summary.name, "Russian");
    assert_eq!(summary.glyph_count, 3);
    assert_eq!(summary.ready_count, 0);
    assert!(summary.can_edit);

    let resp = client
        .put(&format!(
            "http://0.0.0.0:{port}/v1/tracing-alphabet/{id}/glyph/1"
        ))
        .login()
        .json(&TracingGlyphUpdateRequest {
            strokes: vec![Stroke::new("M500 200 L500 800")],
            lane_width: 120.0,
        })
        .send()
        .await?;
    assert_eq!(resp.status(), StatusCode::NO_CONTENT);

    // strokes that fail the shared rules are rejected
    let resp = client
        .put(&format!(
            "http://0.0.0.0:{port}/v1/tracing-alphabet/{id}/glyph/1"
        ))
        .login()
        .json(&TracingGlyphUpdateRequest {
            strokes: vec![Stroke::new("M500 200")],
            lane_width: 120.0,
        })
        .send()
        .await?;
    assert_eq!(resp.status(), StatusCode::BAD_REQUEST);

    let full: TracingAlphabetResponse = client
        .get(&format!("http://0.0.0.0:{port}/v1/tracing-alphabet/{id}"))
        .login()
        .send()
        .await?
        .error_for_status()?
        .json()
        .await?;
    assert_eq!(full.alphabet.glyphs.len(), 3);
    assert_eq!(full.alphabet.glyphs[1].strokes.len(), 1);
    assert_eq!(full.alphabet.glyphs[1].lane_width, 120.0);
    assert_eq!(full.alphabet.ready_count(), 1);
    assert!(full.can_edit);

    assert_eq!(
        list(&client, port, false).await?.alphabets[0].ready_count,
        1
    );

    handle.stop(true).await;
    Ok(())
}

/// A second visible alphabet with the same name (ignoring case) is a 409.
#[sqlx::test]
async fn duplicate_name_is_conflict(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (app, _db) =
        initialize_server_and_get_db(&[Fixture::User], &[], pool_opts, conn_opts).await;
    let handle = app.handle();
    let port = app.port();
    let _join_handle = tokio::spawn(app.run_until_stopped());
    let client = reqwest::Client::new();

    assert_eq!(
        create(&client, port, "Russian").await?.status(),
        StatusCode::CREATED
    );
    assert_eq!(
        create(&client, port, "russian").await?.status(),
        StatusCode::CONFLICT
    );

    handle.stop(true).await;
    Ok(())
}

/// Someone who is neither the creator nor an admin can use an alphabet but not change it.
#[sqlx::test]
async fn edit_by_non_creator_is_forbidden(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (app, db) =
        initialize_server_and_get_db(&[Fixture::UserNoPerms], &[], pool_opts, conn_opts).await;
    let handle = app.handle();
    let port = app.port();
    let _join_handle = tokio::spawn(app.run_until_stopped());
    let client = reqwest::Client::new();

    let id = insert_other_users_alphabet(&db).await?;

    // can use it
    let full: TracingAlphabetResponse = client
        .get(&format!("http://0.0.0.0:{port}/v1/tracing-alphabet/{id}"))
        .login()
        .send()
        .await?
        .error_for_status()?
        .json()
        .await?;
    assert!(!full.can_edit);
    assert!(!list(&client, port, false).await?.alphabets[0].can_edit);

    // can't change it
    let resp = client
        .patch(&format!("http://0.0.0.0:{port}/v1/tracing-alphabet/{id}"))
        .login()
        .json(&serde_json::json!({ "name": "Mine now" }))
        .send()
        .await?;
    assert_eq!(resp.status(), StatusCode::FORBIDDEN);

    let resp = client
        .put(&format!(
            "http://0.0.0.0:{port}/v1/tracing-alphabet/{id}/glyph/0"
        ))
        .login()
        .json(&TracingGlyphUpdateRequest {
            strokes: vec![Stroke::new("M500 200 L500 800")],
            lane_width: 160.0,
        })
        .send()
        .await?;
    assert_eq!(resp.status(), StatusCode::FORBIDDEN);

    let resp = client
        .delete(&format!("http://0.0.0.0:{port}/v1/tracing-alphabet/{id}"))
        .login()
        .send()
        .await?;
    assert_eq!(resp.status(), StatusCode::FORBIDDEN);

    // a hidden alphabet stays hidden from non-admins, even when they ask for hidden ones
    sqlx::query("update tracing_alphabet set hidden = true where id = $1")
        .bind(id.0)
        .execute(&db)
        .await?;
    assert!(list(&client, port, true).await?.alphabets.is_empty());
    let resp = client
        .get(&format!("http://0.0.0.0:{port}/v1/tracing-alphabet/{id}"))
        .login()
        .send()
        .await?;
    assert_eq!(resp.status(), StatusCode::NOT_FOUND);
    sqlx::query("update tracing_alphabet set hidden = false where id = $1")
        .bind(id.0)
        .execute(&db)
        .await?;

    // and can't hide it
    let resp = client
        .post(&format!(
            "http://0.0.0.0:{port}/v1/tracing-alphabet/{id}/hide"
        ))
        .login()
        .send()
        .await?;
    assert_eq!(resp.status(), StatusCode::FORBIDDEN);

    handle.stop(true).await;
    Ok(())
}

/// An admin can hide an alphabet: it leaves the list, and only admins still find it.
#[sqlx::test]
async fn hide_by_admin(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (app, db) = initialize_server_and_get_db(&[Fixture::User], &[], pool_opts, conn_opts).await;
    let handle = app.handle();
    let port = app.port();
    let _join_handle = tokio::spawn(app.run_until_stopped());
    let client = reqwest::Client::new();

    let id = insert_other_users_alphabet(&db).await?;

    // admins can edit anyone's alphabet
    assert!(list(&client, port, false).await?.alphabets[0].can_edit);

    let resp = client
        .post(&format!(
            "http://0.0.0.0:{port}/v1/tracing-alphabet/{id}/hide"
        ))
        .login()
        .send()
        .await?;
    assert_eq!(resp.status(), StatusCode::NO_CONTENT);

    assert!(list(&client, port, false).await?.alphabets.is_empty());
    let with_hidden = list(&client, port, true).await?;
    assert_eq!(with_hidden.alphabets.len(), 1);
    assert!(with_hidden.alphabets[0].hidden);

    // a new alphabet may take the hidden one's name...
    assert_eq!(
        create(&client, port, "Greek").await?.status(),
        StatusCode::CREATED
    );
    // ...and then the hidden one can't come back under the same name
    let resp = client
        .post(&format!(
            "http://0.0.0.0:{port}/v1/tracing-alphabet/{id}/unhide"
        ))
        .login()
        .send()
        .await?;
    assert_eq!(resp.status(), StatusCode::CONFLICT);

    handle.stop(true).await;
    Ok(())
}

/// Deleting the creator's account deletes their alphabets (and glyphs) instead of failing.
#[sqlx::test]
async fn deleting_creator_deletes_alphabet(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (app, db) = initialize_server_and_get_db(&[Fixture::User], &[], pool_opts, conn_opts).await;
    let handle = app.handle();
    let port = app.port();
    let _join_handle = tokio::spawn(app.run_until_stopped());
    let client = reqwest::Client::new();

    let id = insert_other_users_alphabet(&db).await?;
    assert_eq!(list(&client, port, false).await?.alphabets.len(), 1);

    sqlx::query(r#"delete from "user" where id = $1::uuid"#)
        .bind(OTHER_USER)
        .execute(&db)
        .await?;

    let (alphabets,): (i64,) =
        sqlx::query_as("select count(*) from tracing_alphabet where id = $1")
            .bind(id.0)
            .fetch_one(&db)
            .await?;
    let (glyphs,): (i64,) =
        sqlx::query_as("select count(*) from tracing_glyph where alphabet_id = $1")
            .bind(id.0)
            .fetch_one(&db)
            .await?;
    assert_eq!((alphabets, glyphs), (0, 0));
    assert!(list(&client, port, false).await?.alphabets.is_empty());

    handle.stop(true).await;
    Ok(())
}
