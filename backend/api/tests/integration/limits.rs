//! The limits that admins set: who can, what they can be, and that they count at once.

use http::StatusCode;
use ji_cloud_api::db::limits;
use reqwest::Method as M;
use serde_json::{json, Value};
use shared::domain::limits::{LimitChange, LimitName};
use sqlx::{
    postgres::{PgConnectOptions, PgPoolOptions},
    PgPool,
};

use crate::{
    class::{Api, RIVKA},
    fixture::Fixture,
    helpers::{initialize_server_and_get_db, LoginExt},
    service::Service,
    student::SCHOOL,
    visibility::ADMIN,
};

/// Sets one limit, as an admin did; `None` for no limit.
pub async fn set(db: &PgPool, name: LimitName, value: impl Into<Option<u32>>) -> sqlx::Result<()> {
    let value = value.into();
    assert!(name.allows(value), "{name:?} can't be {value:?}");
    limits::update(db, &[LimitChange { name, value }]).await
}

const PATH: &str = "/v1/admin/limits";

fn value(limits: &Value, name: &str) -> Value {
    let limits = limits["limits"].as_array().unwrap();
    let limit = limits.iter().find(|limit| limit["name"] == name).unwrap();
    limit["value"].clone()
}

#[sqlx::test]
async fn only_admins_change_them_and_everybody_sees_some(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let api = Api::new(pool_opts, conn_opts).await?;
    let change = json!({ "limits": [{ "name": "pictureMb", "value": 12 }] });
    for method in [M::GET, M::PATCH] {
        let (status, _) = api.ask(RIVKA, method, PATH, change.clone()).await;
        assert_eq!(status, StatusCode::FORBIDDEN);
    }

    let (status, all) = api.ask(ADMIN, M::GET, PATH, Value::Null).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(
        all["limits"].as_array().unwrap().len(),
        LimitName::ALL.len()
    );
    assert_eq!(
        all["limits"]
            .as_array()
            .unwrap()
            .iter()
            .find(|limit| limit["name"] == "pictureMb"),
        Some(&json!({
            "name": "pictureMb", "value": 30, "default": 30, "lowest": 1, "highest": 30,
            "canBeUnlimited": false
        }))
    );

    let (status, all) = api.ask(ADMIN, M::PATCH, PATH, change).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(value(&all, "pictureMb"), 12);

    // A visitor sees what the pages tell people, and not what guards the site.
    let resp = api.client.get(api.url("/v1/limits")).send().await?;
    assert_eq!(resp.status(), StatusCode::OK);
    let public: Value = resp.json().await?;
    assert_eq!(public["limits"]["pictureMb"], 12);
    assert_eq!(public["limits"]["soundMb"], 30);
    assert_eq!(public["limits"]["studentPasswordTries"], Value::Null);
    Ok(())
}

#[sqlx::test]
async fn a_limit_out_of_range_changes_nothing(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let api = Api::new(pool_opts, conn_opts).await?;
    for bad in [
        json!({ "name": "soundMb", "value": 31 }),
        json!({ "name": "soundMb", "value": 0 }),
        json!({ "name": "soundMb", "value": -1 }),
        json!({ "name": "soundMb", "value": null }),
        json!({ "name": "nothing", "value": 1 }),
    ] {
        let body = json!({ "limits": [{ "name": "pictureMb", "value": 12 }, bad] });
        let (status, _) = api.ask(ADMIN, M::PATCH, PATH, body).await;
        assert_eq!(status, StatusCode::BAD_REQUEST, "{bad}");
    }
    let (_, all) = api.ask(ADMIN, M::GET, PATH, Value::Null).await;
    assert_eq!(value(&all, "pictureMb"), 30);

    // Some can have no limit, and get one again.
    for wanted in [json!(3), Value::Null] {
        let body = json!({ "limits": [{ "name": "imagesPerDay", "value": wanted }] });
        let (status, all) = api.ask(ADMIN, M::PATCH, PATH, body).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(value(&all, "imagesPerDay"), wanted);
    }
    Ok(())
}

#[sqlx::test]
async fn an_upload_keeps_to_the_size_of_now(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let services = [Service::S3];
    let (app, db) =
        initialize_server_and_get_db(&[Fixture::User], &services, pool_opts, conn_opts).await;
    let url = format!("http://0.0.0.0:{}/v1/user/me/pdf", app.port());
    tokio::spawn(app.run_until_stopped());
    let client = reqwest::Client::new();
    set(&db, LimitName::PdfMb, 2).await?;
    let send = |size: usize| client.post(&url).login().body(vec![b'x'; size]).send();
    let resp = send(2 * 1024 * 1024 + 1).await?;
    assert_eq!(resp.status(), StatusCode::PAYLOAD_TOO_LARGE);
    let body: Value = resp.json().await?;
    assert_eq!(body["message"], "The file is too large. The most is 2 MB.");
    // Small enough to go on to the storage, which isn't there.
    let status = send(2 * 1024 * 1024).await?.status();
    assert_ne!(status, StatusCode::PAYLOAD_TOO_LARGE);

    set(&db, LimitName::PdfMb, 3).await?;
    let status = send(2 * 1024 * 1024 + 1).await?.status();
    assert_ne!(status, StatusCode::PAYLOAD_TOO_LARGE);
    Ok(())
}

#[sqlx::test]
async fn a_class_and_the_jigs_of_a_free_teacher_stop_at_the_limit(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let api = Api::new(pool_opts, conn_opts).await?;
    set(&api.db, LimitName::ClassStudents, 2).await?;
    let class = api.create(RIVKA, &["Noa", "Dan"]).await?;
    let path = format!("/v1/class/{}/student", class.summary.id);
    let more = json!({ "names": ["Maya"] });
    let (status, body) = api.ask(RIVKA, M::POST, &path, more.clone()).await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert!(body["message"].as_str().unwrap().contains('2'), "{body}");
    set(&api.db, LimitName::ClassStudents, 3).await?;
    let (status, _) = api.ask(RIVKA, M::POST, &path, more).await;
    assert!(status.is_success(), "{status}");

    api.set_tier(0).await?;
    let new_jig = || api.ask(RIVKA, M::POST, "/v1/jig", json!({}));
    set(&api.db, LimitName::JigsWithoutPro, 1).await?;
    assert_eq!(new_jig().await.0, StatusCode::CREATED);
    assert_eq!(new_jig().await.0, StatusCode::PAYMENT_REQUIRED);
    set(&api.db, LimitName::JigsWithoutPro, 2).await?;
    assert_eq!(new_jig().await.0, StatusCode::CREATED);
    Ok(())
}

#[sqlx::test]
async fn the_sign_in_guards_follow_their_settings(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let api = Api::new(pool_opts, conn_opts).await?;
    let class = api.create(RIVKA, &["Noa"]).await?;
    let noa = &class.students[0];
    set(&api.db, LimitName::StudentPasswordTries, 3).await?;
    set(&api.db, LimitName::StudentPasswordWaitMinutes, 10).await?;
    set(&api.db, LimitName::StudentSignedInHours, 2).await?;
    set(&api.db, LimitName::StudentIdleMinutes, 20).await?;

    let bad = if noa.password == "1000" {
        "1001"
    } else {
        "1000"
    };
    let body = json!({ "code": class.summary.code, "student": noa.id, "password": bad });
    for expected in [
        StatusCode::UNAUTHORIZED,
        StatusCode::UNAUTHORIZED,
        StatusCode::LOCKED,
    ] {
        let resp = api
            .kids(M::POST, "/v1/kids/session", SCHOOL, None, body.clone())
            .await?;
        assert_eq!(resp.status(), expected);
    }
    let minutes = "select extract(epoch from wait_until - now())::float8 / 60 from class_student";
    let minutes: f64 = sqlx::query_scalar(minutes).fetch_one(&api.db).await?;
    assert!((9.0..=10.0).contains(&minutes), "{minutes}");

    let card = json!({ "token": noa.card_token });
    let resp = api
        .kids(M::POST, "/v1/kids/session/card", SCHOOL, None, card)
        .await?;
    let cookie = resp.headers()["set-cookie"].to_str()?.to_owned();
    assert!(cookie.contains("Max-Age=7200"), "{cookie}");
    let cookie = cookie.split(';').next().unwrap();
    let who = || {
        api.kids(
            M::GET,
            "/v1/kids/session",
            SCHOOL,
            Some(cookie),
            Value::Null,
        )
    };
    let body: Value = who().await?.json().await?;
    assert_eq!(body["student"]["name"], "Noa");
    sqlx::query("update student_session set last_used = now() - interval '21 minutes'")
        .execute(&api.db)
        .await?;
    let body: Value = who().await?.json().await?;
    assert_eq!(body["student"], Value::Null);

    // More time doesn't bring back who was signed out already.
    set(&api.db, LimitName::StudentIdleMinutes, 480).await?;
    let body: Value = who().await?.json().await?;
    assert_eq!(body["student"], Value::Null);
    Ok(())
}
