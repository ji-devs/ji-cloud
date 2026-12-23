//! What teachers do with their students' JIGs, and the family link.

use http::StatusCode;
use reqwest::Method as M;
use serde_json::{json, Value};
use shared::domain::class::Class;
use sqlx::postgres::{PgConnectOptions, PgPoolOptions};

use crate::{
    class::{Api, MOSHE, RIVKA, RIVKA_ID},
    student::{HOME, SCHOOL},
    student_jig::{animals, memory, pass},
};

const YES: [StatusCode; 2] = [StatusCode::OK; 2];
const NO: [StatusCode; 2] = [StatusCode::NOT_FOUND; 2];

/// Noa's submitted JIG, and what can be done with it
struct Creation {
    api: Api,
    class: Class,
    noa: String,
    id: String,
}

impl Creation {
    async fn new(pool_opts: PgPoolOptions, conn_opts: PgConnectOptions) -> anyhow::Result<Self> {
        let api = Api::new(pool_opts, conn_opts).await?;
        let class = api
            .create(RIVKA, &["Noa Barzilay", "Daniel Peretz"])
            .await?;
        let noa = api.student_cookie(&class, 0).await?;
        let id = api.make_jig(&noa).await;
        api.submit_jig(&noa, &id).await;
        Ok(Self {
            api,
            class,
            noa,
            id,
        })
    }

    async fn as_teacher(&self, who: &str, method: M, rest: &str, body: Value) -> StatusCode {
        let path = format!(
            "/v1/class/{}/creations/{}{rest}",
            self.class.summary.id.0, self.id
        );
        let resp = self.api.send(method, &path, who, body).await.unwrap();
        resp.status()
    }

    async fn creations(&self) -> Vec<Value> {
        let path = format!("/v1/class/{}/creations", self.class.summary.id.0);
        let resp = self
            .api
            .send(M::GET, &path, RIVKA, json!(null))
            .await
            .unwrap();
        let body: Value = resp.json().await.unwrap();
        body["creations"].as_array().unwrap().clone()
    }

    async fn version(&self) -> i32 {
        sqlx::query_scalar("select version from student_jig")
            .fetch_one(&self.api.db)
            .await
            .unwrap()
    }

    /// Approves the version that's there now. Returns the token of the link.
    async fn approve(&self) -> String {
        let body = json!({ "version": self.version().await });
        let status = self.as_teacher(RIVKA, M::POST, "/approve", body).await;
        assert_eq!(status, StatusCode::NO_CONTENT);
        self.creations().await[0]["familyToken"]
            .as_str()
            .unwrap()
            .to_owned()
    }

    /// Opens the link as someone who isn't signed in
    async fn family(&self, token: &str) -> (StatusCode, String) {
        let resp = self
            .api
            .kids(M::POST, "/v1/family", HOME, None, json!({ "token": token }))
            .await
            .unwrap();
        (resp.status(), resp.text().await.unwrap())
    }

    /// A pass for someone who opened the link
    async fn family_pass(&self, token: &str) -> String {
        let (status, text) = self.family(token).await;
        assert_eq!(status, StatusCode::OK, "{text}");
        let body: Value = serde_json::from_str(&text).unwrap();
        let pass = pass(&json!({ "url": body["playUrl"] }));
        pass
    }

    async fn is_closed(&self, token: &str, pass: &str) {
        assert_eq!(self.family(token).await.0, StatusCode::NOT_FOUND);
        assert_eq!(self.api.open_with(&self.id, pass).await, NO);
    }

    async fn as_noa(&self, method: M, rest: &str, body: Value) -> (StatusCode, Value) {
        let path = format!("/v1/kids/jigs{rest}");
        let resp = self
            .api
            .kids(method, &path, SCHOOL, Some(&self.noa), body)
            .await
            .unwrap();
        (resp.status(), resp.json().await.unwrap_or_default())
    }
}

#[sqlx::test]
async fn feedback_reaches_the_student(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let c = Creation::new(pool_opts, conn_opts).await?;
    let list = c.creations().await;
    assert_eq!(list.len(), 1);
    assert_eq!(list[0]["state"], "submitted");
    assert_eq!(list[0]["studentId"], json!(c.class.students[0].id));

    for (body, status) in [
        (json!({ "sticker": "bravo", "comment": "" }), 201),
        (json!({ "sticker": null, "comment": "  כל הכבוד!  " }), 201),
        (json!({ "sticker": null, "comment": "   " }), 400),
        (
            json!({ "sticker": "bravo", "comment": "a".repeat(601) }),
            400,
        ),
    ] {
        let got = c.as_teacher(RIVKA, M::POST, "/feedback", body).await;
        assert_eq!(got.as_u16(), status);
    }
    let (_, mine) = c.as_noa(M::GET, "", json!(null)).await;
    let feedback = &mine["jigs"][0]["feedback"];
    assert_eq!(feedback[0]["sticker"], "bravo");
    assert_eq!(feedback[1]["comment"], "כל הכבוד!");
    assert_eq!(feedback, &c.creations().await[0]["feedback"]);

    let path = format!("/feedback/{}", feedback[0]["id"].as_str().unwrap());
    let status = c.as_teacher(RIVKA, M::DELETE, &path, json!(null)).await;
    assert_eq!(status, StatusCode::NO_CONTENT);
    let status = c.as_teacher(RIVKA, M::DELETE, &path, json!(null)).await;
    assert_eq!(status, StatusCode::NOT_FOUND);
    assert_eq!(
        c.creations().await[0]["feedback"].as_array().unwrap().len(),
        1
    );
    Ok(())
}

/// Another teacher, and the teacher herself while it's a draft
#[sqlx::test]
async fn only_the_teacher_and_only_once_shown(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let c = Creation::new(pool_opts, conn_opts).await?;
    let requests = [
        (M::POST, "/approve", json!({ "version": 1 })),
        (M::POST, "/stop-sharing", json!(null)),
        (
            M::POST,
            "/feedback",
            json!({ "sticker": "bravo", "comment": "" }),
        ),
        (M::DELETE, "", json!(null)),
    ];
    for (method, path, body) in &requests {
        let status = c
            .as_teacher(MOSHE, method.clone(), path, body.clone())
            .await;
        assert_eq!(status, StatusCode::NOT_FOUND, "{path}");
    }
    let path = format!("/v1/class/{}/creations", c.class.summary.id.0);
    let status = c.api.status(M::GET, &path, MOSHE, json!(null)).await?;
    assert_eq!(status, StatusCode::NOT_FOUND);

    c.as_noa(M::PUT, &format!("/{}", c.id), animals()).await;
    assert!(c.creations().await.is_empty());
    for (method, path, body) in &requests {
        let status = c
            .as_teacher(RIVKA, method.clone(), path, body.clone())
            .await;
        assert_eq!(status, StatusCode::NOT_FOUND, "{path}");
    }
    Ok(())
}

#[sqlx::test]
async fn approval_is_for_the_version_the_teacher_saw(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let c = Creation::new(pool_opts, conn_opts).await?;
    let seen = c.version().await;
    let changed = json!({ "title": "Something else", "body": memory(&["a", "b", "c"]) });
    c.as_noa(M::PUT, &format!("/{}", c.id), changed).await;
    c.api.submit_jig(&c.noa, &c.id).await;

    let approve =
        |version: i32| c.as_teacher(RIVKA, M::POST, "/approve", json!({ "version": version }));
    assert_eq!(approve(seen).await, StatusCode::PRECONDITION_FAILED);
    assert_eq!(c.creations().await[0]["state"], "submitted");
    assert!(c.creations().await[0]["familyToken"].is_null());

    // Approving twice keeps the link that the student may already have sent
    let token = c.approve().await;
    assert_eq!(c.approve().await, token);
    let (_, mine) = c.as_noa(M::GET, "", json!(null)).await;
    assert_eq!(mine["jigs"][0]["familyToken"], json!(token));
    assert_eq!(mine["jigs"][0]["state"], "approved");
    Ok(())
}

/// The whole answer, and everything the player then loads, checked as raw text
#[sqlx::test]
async fn the_family_page_gives_away_only_the_first_name(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let c = Creation::new(pool_opts, conn_opts).await?;
    sqlx::query(
        "insert into user_profile (user_id, username, over_18, given_name, family_name, timezone, \
         opt_into_edu_resources) values ($1::uuid, 'rivka_teaches', true, 'Rivka', 'Feldheim', 'UTC', \
         false)",
    )
    .bind(RIVKA_ID)
    .execute(&c.api.db)
    .await?;
    let to_do = json!({ "text": "Find the pairs", "audio": { "id": uuid::Uuid::from_u128(7), "lib": "User" } });
    sqlx::query(
        "update jig_data_module set contents = \
         jsonb_set(contents::jsonb, '{content,base,instructions}', $1) \
         where jig_data_id = (select draft_id from jig where id = $2::uuid)",
    )
    .bind(&to_do)
    .bind(&c.id)
    .execute(&c.api.db)
    .await?;
    let token = c.approve().await;
    let (_, text) = c.family(&token).await;
    let body: Value = serde_json::from_str(&text)?;
    let mut keys: Vec<_> = body.as_object().unwrap().keys().collect();
    keys.sort();
    assert_eq!(
        keys,
        ["firstName", "id", "instructions", "playUrl", "title"]
    );
    assert_eq!(body["firstName"], "Noa");
    assert_eq!(body["instructions"]["text"], to_do["text"]);
    assert_eq!(body["instructions"]["audio"], to_do["audio"]);

    let mut texts = vec![text.clone()];
    let pass = c.family_pass(&token).await;
    let module: String = sqlx::query_scalar(
        "select m.id::text from jig join jig_data_module m on m.jig_data_id = draft_id \
         where jig.id = $1::uuid",
    )
    .bind(&c.id)
    .fetch_one(&c.api.db)
    .await?;
    for path in [
        format!("/v1/jig/{}/draft", c.id),
        format!("/v1/jig/module/draft/{module}"),
    ] {
        let resp = c
            .api
            .client
            .get(c.api.url(&path))
            .header("x-jig-pass", &pass)
            .send()
            .await?;
        assert_eq!(resp.status(), StatusCode::OK);
        texts.push(resp.text().await?);
    }
    let class = &c.class.summary;
    for text in texts {
        for secret in [
            "Barzilay",
            RIVKA_ID,
            &class.id.0.to_string(),
            &class.name,
            &class.code.to_string(),
            &c.class.students[0].id.0.to_string(),
            "rivka_teaches",
            "Rivka",
            "Feldheim",
        ] {
            assert!(
                !secret.is_empty() && !text.contains(secret),
                "{secret}: {text}"
            );
        }
    }
    Ok(())
}

/// Each way of closing a link works on the next request, for the link and for a page that was
/// already open. A new approval makes a new link, and doesn't bring the old one back.
#[sqlx::test]
async fn a_family_link_closes_at_once(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let c = Creation::new(pool_opts, conn_opts).await?;
    let nobody = uuid::Uuid::new_v4().to_string();
    assert_eq!(c.family(&nobody).await.0, StatusCode::NOT_FOUND);

    let token = c.approve().await;
    let first = c.family_pass(&token).await;
    assert_eq!(c.api.open_with(&c.id, &first).await, YES);

    let stop = c.as_teacher(RIVKA, M::POST, "/stop-sharing", json!(null));
    assert_eq!(stop.await, StatusCode::NO_CONTENT);
    c.is_closed(&token, &first).await;
    assert_eq!(c.creations().await[0]["state"], "submitted");
    assert_eq!(c.creations().await[0]["changed"], false);

    // Edited by the student
    let second = c.approve().await;
    assert_ne!(second, token);
    c.is_closed(&token, &first).await;
    let pass = c.family_pass(&second).await;
    c.as_noa(M::PUT, &format!("/{}", c.id), animals()).await;
    c.is_closed(&second, &pass).await;

    // Run out. The teacher can approve again
    c.api.submit_jig(&c.noa, &c.id).await;
    assert_eq!(c.creations().await[0]["changed"], true);
    let third = c.approve().await;
    let pass = c.family_pass(&third).await;
    sqlx::query("update student_jig set family_expires_at = now() - interval '1 second'")
        .execute(&c.api.db)
        .await?;
    c.is_closed(&third, &pass).await;
    assert!(c.creations().await[0]["familyToken"].is_null());

    // Archived
    let fourth = c.approve().await;
    assert_ne!(fourth, third);
    let days: f64 = sqlx::query_scalar(
        "select (extract(epoch from family_expires_at - now()) / 86400)::float8 from student_jig",
    )
    .fetch_one(&c.api.db)
    .await?;
    assert!((364.0..367.0).contains(&days));
    let pass = c.family_pass(&fourth).await;
    let path = format!("/v1/class/{}/archive", c.class.summary.id.0);
    let status = c.api.status(M::PUT, &path, RIVKA, json!(null)).await?;
    assert!(status.is_success(), "{status}");
    c.is_closed(&fourth, &pass).await;
    let body = json!({ "version": c.version().await });
    let status = c.as_teacher(RIVKA, M::POST, "/approve", body).await;
    assert_eq!(status, StatusCode::CONFLICT);

    // The teacher can still delete it
    let status = c.as_teacher(RIVKA, M::DELETE, "", json!(null)).await;
    assert_eq!(status, StatusCode::NO_CONTENT);
    assert!(c.creations().await.is_empty());
    let left: i64 = sqlx::query_scalar("select count(*) from jig where gated")
        .fetch_one(&c.api.db)
        .await?;
    assert_eq!(left, 0);
    Ok(())
}

/// Deleting the JIG or its student closes the link too
#[sqlx::test]
async fn a_family_link_goes_with_the_student(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let c = Creation::new(pool_opts, conn_opts).await?;
    let token = c.approve().await;
    let pass = c.family_pass(&token).await;
    let path = format!(
        "/v1/class/{}/student/{}",
        c.class.summary.id.0, c.class.students[0].id.0
    );
    let status = c.api.status(M::DELETE, &path, RIVKA, json!(null)).await?;
    assert!(status.is_success());
    assert_eq!(c.family(&token).await.0, StatusCode::NOT_FOUND);
    let resp = c
        .api
        .client
        .get(c.api.url(&format!("/v1/jig/{}/draft", c.id)))
        .header("x-jig-pass", &pass)
        .send()
        .await?;
    assert_eq!(resp.status(), StatusCode::NOT_FOUND);
    Ok(())
}

/// Without a plan, a teacher can still look, stop sharing and delete, and links go on working.
/// Approving makes a new link, so that and feedback need the plan.
#[sqlx::test]
async fn a_lapsed_plan_adds_nothing(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let c = Creation::new(pool_opts, conn_opts).await?;
    let token = c.approve().await;
    let version = json!({ "version": c.version().await });
    c.api.set_tier(0).await?;

    assert_eq!(c.family(&token).await.0, StatusCode::OK);
    assert_eq!(c.creations().await.len(), 1);
    let nice = json!({ "sticker": "bravo", "comment": "" });
    let feedback = c.as_teacher(RIVKA, M::POST, "/feedback", nice).await;
    assert_eq!(feedback, StatusCode::PAYMENT_REQUIRED);
    let stop = c.as_teacher(RIVKA, M::POST, "/stop-sharing", json!(null));
    assert_eq!(stop.await, StatusCode::NO_CONTENT);
    let approve = c.as_teacher(RIVKA, M::POST, "/approve", version).await;
    assert_eq!(approve, StatusCode::PAYMENT_REQUIRED);
    let status = c.as_teacher(RIVKA, M::DELETE, "", json!(null)).await;
    assert_eq!(status, StatusCode::NO_CONTENT);
    Ok(())
}
