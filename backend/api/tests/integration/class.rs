//! ClassMate classes: who can use them, codes, passwords, and changes.

use http::StatusCode;
use serde_json::json;
use shared::domain::{
    class::{Class, ClassAgeRange, ClassListResponse, Student},
    jig::{codes::JigCodeResponse, JigPlayerSettings},
    module::ModuleKind,
};
use sqlx::{
    postgres::{PgConnectOptions, PgPoolOptions},
    PgPool,
};
use std::collections::HashSet;

use crate::{
    fixture::Fixture,
    helpers::{initialize_server_and_get_db, LoginExt},
};

/// Session tokens of two teachers with early access
pub const RIVKA: &str = "rivka-session-token-for-class-tests";
pub const MOSHE: &str = "moshe-session-token-for-class-tests";
pub const RIVKA_ID: &str = "c1a55000-0000-4000-8000-000000000001";
const MOSHE_ID: &str = "c1a55000-0000-4000-8000-000000000002";

const PRO: i16 = 2;
const BASIC: i16 = 1;
const FREE: i16 = 0;
const CLASSMATE_SCOPE: i16 = 11;

pub struct Api {
    pub client: reqwest::Client,
    port: u16,
    pub db: PgPool,
}

impl Api {
    pub async fn new(
        pool_opts: PgPoolOptions,
        conn_opts: PgConnectOptions,
    ) -> anyhow::Result<Self> {
        let (app, db) = initialize_server_and_get_db(
            &[Fixture::MetaKinds, Fixture::User, Fixture::Jig],
            &[],
            pool_opts,
            conn_opts,
        )
        .await;
        for (id, session) in [(RIVKA_ID, RIVKA), (MOSHE_ID, MOSHE)] {
            let id: uuid::Uuid = id.parse()?;
            sqlx::query(r#"insert into "user" (id) values ($1)"#)
                .bind(id)
                .execute(&db)
                .await?;
            sqlx::query("insert into session (user_id, token, scope_mask) values ($1, $2, 17)")
                .bind(id)
                .bind(session)
                .execute(&db)
                .await?;
            sqlx::query("insert into user_scope (user_id, scope) values ($1, 8), ($1, $2)")
                .bind(id)
                .bind(CLASSMATE_SCOPE)
                .execute(&db)
                .await?;
            let account: uuid::Uuid = sqlx::query_scalar(
                "insert into account (account_type, tier_override) values (0, $1) returning account_id",
            )
            .bind(PRO).fetch_one(&db).await?;
            sqlx::query(
                "insert into user_account (account_id, user_id, admin, verified) values ($1, $2, true, true)",
            )
            .bind(account).bind(id).execute(&db).await?;
        }
        let port = app.port();
        tokio::spawn(app.run_until_stopped());
        let client = reqwest::Client::builder()
            .timeout(std::time::Duration::from_secs(30))
            .build()?;
        Ok(Self { client, port, db })
    }

    pub fn url(&self, path: &str) -> String {
        format!("http://0.0.0.0:{}{path}", self.port)
    }

    pub async fn send(
        &self,
        method: reqwest::Method,
        path: &str,
        session: &str,
        body: serde_json::Value,
    ) -> anyhow::Result<reqwest::Response> {
        let mut req = self
            .client
            .request(method, self.url(path))
            .login_as(session);
        if !body.is_null() {
            req = req.json(&body);
        }
        Ok(req.send().await?)
    }

    pub async fn status(
        &self,
        method: reqwest::Method,
        path: &str,
        session: &str,
        body: serde_json::Value,
    ) -> anyhow::Result<StatusCode> {
        Ok(self.send(method, path, session, body).await?.status())
    }

    pub async fn create(&self, session: &str, students: &[&str]) -> anyhow::Result<Class> {
        let body = json!({ "name": "Kitah Bet", "ageRange": "sevenToNine", "students": students });
        let resp = self
            .send(reqwest::Method::POST, "/v1/class", session, body)
            .await?;
        assert_eq!(resp.status(), StatusCode::CREATED);
        Ok(resp.json().await?)
    }

    pub async fn get(&self, session: &str, id: impl std::fmt::Display) -> anyhow::Result<Class> {
        let resp = self
            .send(
                reqwest::Method::GET,
                &format!("/v1/class/{id}"),
                session,
                json!(null),
            )
            .await?;
        assert_eq!(resp.status(), StatusCode::OK);
        Ok(resp.json().await?)
    }

    pub async fn set_tier(&self, tier: i16) -> anyhow::Result<()> {
        sqlx::query("update account set tier_override = $1")
            .bind(tier)
            .execute(&self.db)
            .await?;
        Ok(())
    }
}

use reqwest::Method as M;

#[sqlx::test]
async fn a_new_class_has_a_code_and_a_card_for_each_student(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let api = Api::new(pool_opts, conn_opts).await?;
    let class = api
        .create(RIVKA, &["Noa Barzilay", "  נועה   אדלר ", "Dan"])
        .await?;

    assert_eq!(class.modules, ClassAgeRange::SevenToNine.default_modules());
    let names: Vec<&str> = class.students.iter().map(|s| s.name.as_str()).collect();
    assert_eq!(names, ["Noa Barzilay", "נועה אדלר", "Dan"]);
    for student in &class.students {
        assert_eq!(student.password.len(), 4);
        assert!(student.card_token.len() >= 32);
    }

    let list: ClassListResponse = api
        .send(M::GET, "/v1/class", RIVKA, json!(null))
        .await?
        .json()
        .await?;
    assert_eq!(list.classes.len(), 1);
    assert_eq!(list.classes[0].student_count, 3);
    assert_eq!(list.classes[0].code, class.summary.code);
    Ok(())
}

#[sqlx::test]
async fn another_teacher_cannot_see_or_change_a_class(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let api = Api::new(pool_opts, conn_opts).await?;
    let class = api.create(RIVKA, &["Noa Barzilay"]).await?;
    let path = format!("/v1/class/{}", class.summary.id);
    let student = format!("{path}/student/{}", class.students[0].id);

    for (method, path, body) in [
        (M::GET, path.clone(), json!(null)),
        (M::PATCH, path.clone(), json!({ "name": "Mine now" })),
        (M::PUT, format!("{path}/archive"), json!(null)),
        (
            M::POST,
            format!("{path}/student"),
            json!({ "names": ["Extra"] }),
        ),
        (M::PATCH, student.clone(), json!({ "name": "Changed" })),
        (M::PUT, format!("{student}/password"), json!(null)),
        (M::DELETE, student.clone(), json!(null)),
        (M::DELETE, path.clone(), json!(null)),
    ] {
        let status = api.status(method.clone(), &path, MOSHE, body).await?;
        assert_eq!(status, StatusCode::NOT_FOUND, "{method} {path}");
    }

    // A student reached through the other teacher's own class is not found either
    let theirs = api.create(MOSHE, &["Dan"]).await?;
    let crossed = format!(
        "/v1/class/{}/student/{}",
        theirs.summary.id, class.students[0].id
    );
    for (method, path, body) in [
        (M::PATCH, crossed.clone(), json!({ "name": "Changed" })),
        (M::PUT, format!("{crossed}/password"), json!(null)),
        (M::DELETE, crossed.clone(), json!(null)),
    ] {
        assert_eq!(
            api.status(method, &path, MOSHE, body).await?,
            StatusCode::NOT_FOUND
        );
    }

    let after = api.get(RIVKA, class.summary.id).await?;
    assert_eq!(after.summary.name, "Kitah Bet");
    assert_eq!(after.students[0].name, "Noa Barzilay");
    assert_eq!(after.students[0].password, class.students[0].password);
    Ok(())
}

#[sqlx::test]
async fn classes_need_sign_in_early_access_and_pro(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let api = Api::new(pool_opts, conn_opts).await?;
    let class = api.create(RIVKA, &["Noa"]).await?;
    let path = format!("/v1/class/{}", class.summary.id);
    let new = json!({ "name": "Another", "ageRange": "upToSix", "students": [] });
    let more = json!({ "names": ["Dan"] });

    let signed_out = api.client.get(api.url("/v1/class")).send().await?.status();
    assert_eq!(signed_out, StatusCode::UNAUTHORIZED);

    for tier in [FREE, BASIC] {
        api.set_tier(tier).await?;
        assert_eq!(
            api.status(M::POST, "/v1/class", RIVKA, new.clone()).await?,
            StatusCode::PAYMENT_REQUIRED
        );
        assert_eq!(
            api.status(M::POST, &format!("{path}/student"), RIVKA, more.clone())
                .await?,
            StatusCode::PAYMENT_REQUIRED
        );
        // What they already have stays theirs to see
        assert_eq!(
            api.status(M::GET, &path, RIVKA, json!(null)).await?,
            StatusCode::OK
        );
    }

    api.set_tier(PRO).await?;
    sqlx::query("delete from user_scope where scope = $1")
        .bind(CLASSMATE_SCOPE)
        .execute(&api.db)
        .await?;
    for (method, path, body) in [
        (M::GET, "/v1/class", json!(null)),
        (M::POST, "/v1/class", new),
    ] {
        assert_eq!(
            api.status(method, path, RIVKA, body).await?,
            StatusCode::FORBIDDEN
        );
    }
    Ok(())
}

#[sqlx::test]
async fn passwords_are_unique_and_stored_encrypted(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let api = Api::new(pool_opts, conn_opts).await?;
    let names: Vec<String> = (0..120).map(|n| format!("Student {n}")).collect();
    let class = api
        .create(RIVKA, &names.iter().map(String::as_str).collect::<Vec<_>>())
        .await?;

    let passwords: HashSet<&str> = class.students.iter().map(|s| s.password.as_str()).collect();
    assert_eq!(passwords.len(), 120);

    let rows: Vec<(String, String)> =
        sqlx::query_as("select password_enc, card_token_enc from class_student")
            .fetch_all(&api.db)
            .await?;
    for (password, token) in rows {
        assert!(password.starts_with("v2.local.") && token.starts_with("v2.local."));
    }

    // Too many for one class: nothing is added
    let more: Vec<String> = (0..100).map(|n| format!("More {n}")).collect();
    let path = format!("/v1/class/{}/student", class.summary.id);
    let status = api
        .status(M::POST, &path, RIVKA, json!({ "names": more }))
        .await?;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert_eq!(api.get(RIVKA, class.summary.id).await?.students.len(), 120);
    Ok(())
}

#[sqlx::test]
async fn a_new_password_replaces_the_card_too(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let api = Api::new(pool_opts, conn_opts).await?;
    let class = api.create(RIVKA, &["Noa", "Dan"]).await?;
    sqlx::query(
        "update class_student set failed_tries = 4, wait_until = now() + interval '1 minute'",
    )
    .execute(&api.db)
    .await?;

    let old = &class.students[0];
    let path = format!("/v1/class/{}/student/{}/password", class.summary.id, old.id);
    let new: Student = api
        .send(M::PUT, &path, RIVKA, json!(null))
        .await?
        .json()
        .await?;
    assert_ne!(new.password, old.password);
    assert_ne!(new.card_token, old.card_token);

    let after = api.get(RIVKA, class.summary.id).await?;
    assert_eq!(after.students[0].password, new.password);
    assert_eq!(after.students[1].password, class.students[1].password);
    let waits: Vec<bool> =
        sqlx::query_scalar("select wait_until is not null from class_student order by idx")
            .fetch_all(&api.db)
            .await?;
    assert_eq!(waits, [false, true]);
    Ok(())
}

#[sqlx::test]
async fn students_never_get_video_or_embed(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let api = Api::new(pool_opts, conn_opts).await?;
    let class = api.create(RIVKA, &[]).await?;
    let path = format!("/v1/class/{}", class.summary.id);

    for kind in [ModuleKind::Video, ModuleKind::Embed, ModuleKind::Cover] {
        let modules = json!([ModuleKind::Matching, kind]);
        assert_eq!(
            api.status(M::PATCH, &path, RIVKA, json!({ "modules": modules }))
                .await?,
            StatusCode::BAD_REQUEST
        );
        let new =
            json!({ "name": "A", "ageRange": "tenAndOver", "modules": modules, "students": [] });
        assert_eq!(
            api.status(M::POST, "/v1/class", RIVKA, new).await?,
            StatusCode::BAD_REQUEST
        );
    }

    // Switches can go past the age range's own list
    let modules = vec![ModuleKind::WordPuzzles, ModuleKind::Matching];
    let body = json!({ "ageRange": "upToSix", "modules": modules });
    assert_eq!(
        api.status(M::PATCH, &path, RIVKA, body).await?,
        StatusCode::NO_CONTENT
    );
    assert_eq!(api.get(RIVKA, class.summary.id).await?.modules, modules);

    // A new age range alone brings its own list
    let body = json!({ "ageRange": "upToSix" });
    assert_eq!(
        api.status(M::PATCH, &path, RIVKA, body).await?,
        StatusCode::NO_CONTENT
    );
    let after = api.get(RIVKA, class.summary.id).await?;
    assert_eq!(after.modules, ClassAgeRange::UpToSix.default_modules());
    Ok(())
}

#[sqlx::test]
async fn an_archived_class_can_be_seen_and_deleted_but_not_changed(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let api = Api::new(pool_opts, conn_opts).await?;
    let class = api.create(RIVKA, &["Noa", "Dan"]).await?;
    let path = format!("/v1/class/{}", class.summary.id);
    let student = format!("{path}/student/{}", class.students[0].id);

    assert_eq!(
        api.status(M::PUT, &format!("{path}/archive"), RIVKA, json!(null))
            .await?,
        StatusCode::NO_CONTENT
    );
    assert!(api
        .get(RIVKA, class.summary.id)
        .await?
        .summary
        .archived_at
        .is_some());
    for (method, path, body) in [
        (M::PATCH, path.clone(), json!({ "name": "New" })),
        (
            M::POST,
            format!("{path}/student"),
            json!({ "names": ["Extra"] }),
        ),
        (M::PUT, format!("{student}/password"), json!(null)),
    ] {
        assert_eq!(
            api.status(method, &path, RIVKA, body).await?,
            StatusCode::CONFLICT
        );
    }

    // A child's data can always be removed
    assert_eq!(
        api.status(M::DELETE, &student, RIVKA, json!(null)).await?,
        StatusCode::NO_CONTENT
    );
    assert_eq!(
        api.status(M::DELETE, &path, RIVKA, json!(null)).await?,
        StatusCode::NO_CONTENT
    );
    let left: i64 = sqlx::query_scalar("select count(*) from class_student")
        .fetch_one(&api.db)
        .await?;
    assert_eq!(left, 0);
    Ok(())
}

#[sqlx::test]
async fn only_an_admin_can_turn_early_access_on(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let api = Api::new(pool_opts, conn_opts).await?;
    let path = format!("/v1/admin/users/{MOSHE_ID}/classmate");
    let set = |on: bool| json!({ "enabled": on });

    // A teacher with access can't change anyone's, their own included
    let status = api.status(M::PUT, &path, MOSHE, set(false)).await?;
    assert_eq!(status, StatusCode::FORBIDDEN);

    for (on, expected) in [
        (false, StatusCode::FORBIDDEN),
        (true, StatusCode::OK),
        (true, StatusCode::OK),
    ] {
        let req = api.client.put(api.url(&path)).login().json(&set(on));
        assert_eq!(req.send().await?.status(), StatusCode::NO_CONTENT);
        let status = api.status(M::GET, "/v1/class", MOSHE, json!(null)).await?;
        assert_eq!(status, expected);
    }
    Ok(())
}

/// Leaves one code in ten free, then checks neither kind ever takes the other's.
#[sqlx::test]
async fn class_codes_and_play_codes_never_match(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let api = Api::new(pool_opts, conn_opts).await?;
    let jig: uuid::Uuid = sqlx::query_scalar("select id from jig limit 1")
        .fetch_one(&api.db)
        .await?;

    let play_code = |api: &Api| {
        let body = json!({ "jigId": jig, "name": null, "settings": JigPlayerSettings::default() });
        api.client
            .post(api.url("/v1/jig/codes"))
            .login_as(RIVKA)
            .json(&body)
            .send()
    };
    let resp = play_code(&api).await?;
    assert_eq!(resp.status(), StatusCode::CREATED);
    let first: JigCodeResponse = resp.json().await?;

    // Every code below 900,000 becomes a play code, so nine in ten tries hit a used one.
    // Skipping the foreign key checks keeps this quick.
    let mut txn = api.db.begin().await?;
    sqlx::query("set local session_replication_role = replica")
        .execute(&mut *txn)
        .await?;
    sqlx::query(
        "insert into jig_code (jig_id, creator_id, code, expires_at) \
         select $1, $2::uuid, n, now() + interval '1 day' from generate_series(0, 899999) n \
         on conflict do nothing",
    )
    .bind(jig)
    .bind(RIVKA_ID)
    .execute(&mut *txn)
    .await?;
    txn.commit().await?;

    let mut codes = HashSet::from([first.index.0]);
    for _ in 0..15 {
        let class = api.create(RIVKA, &[]).await?;
        assert!(class.summary.code.0 >= 900_000);
        assert!(codes.insert(class.summary.code.0));
        let resp = play_code(&api).await?;
        assert_eq!(resp.status(), StatusCode::CREATED);
        let code: JigCodeResponse = resp.json().await?;
        assert!(code.index.0 >= 900_000);
        assert!(codes.insert(code.index.0));
    }
    Ok(())
}
