//! KidZone: students signing in at `/kids`.

use http::StatusCode;
use reqwest::Method as M;
use serde_json::{json, Value};
use shared::domain::class::{Class, StudentId};
use sqlx::postgres::{PgConnectOptions, PgPoolOptions};

use crate::class::{Api, MOSHE, RIVKA};

pub const SCHOOL: &str = "203.0.113.9";
pub const HOME: &str = "198.51.100.4";

/// A student's side of the API: no teacher session, only what the browser would send.
impl Api {
    pub async fn kids(
        &self,
        method: M,
        path: &str,
        from: &str,
        cookie: Option<&str>,
        body: Value,
    ) -> anyhow::Result<reqwest::Response> {
        let mut req = self
            .client
            .request(method, self.url(path))
            .header("X-Forwarded-For", from);
        if let Some(cookie) = cookie {
            req = req.header("Cookie", cookie);
        }
        if !body.is_null() {
            req = req.json(&body);
        }
        Ok(req.send().await?)
    }

    async fn enter(&self, from: &str, code: i32) -> anyhow::Result<reqwest::Response> {
        self.kids(
            M::POST,
            "/v1/kids/code",
            from,
            None,
            json!({ "code": code }),
        )
        .await
    }

    async fn sign_in(
        &self,
        from: &str,
        class: &Class,
        student: StudentId,
        password: &str,
    ) -> anyhow::Result<reqwest::Response> {
        let body = json!({ "code": class.summary.code, "student": student, "password": password });
        self.kids(M::POST, "/v1/kids/session", from, None, body)
            .await
    }

    async fn scan(&self, token: &str) -> anyhow::Result<reqwest::Response> {
        let body = json!({ "token": token });
        self.kids(M::POST, "/v1/kids/session/card", SCHOOL, None, body)
            .await
    }

    /// Signs in the student at `index` and gives back their cookie.
    pub async fn student_cookie(&self, class: &Class, index: usize) -> anyhow::Result<String> {
        let resp = self.scan(&class.students[index].card_token).await?;
        assert_eq!(resp.status(), StatusCode::CREATED);
        Ok(cookie(&resp))
    }

    async fn who(&self, cookie: &str) -> anyhow::Result<Value> {
        let resp = self
            .kids(
                M::GET,
                "/v1/kids/session",
                SCHOOL,
                Some(cookie),
                json!(null),
            )
            .await?;
        assert_eq!(resp.status(), StatusCode::OK);
        Ok(resp.json::<Value>().await?["student"]["name"].clone())
    }
}

fn cookie(resp: &reqwest::Response) -> String {
    let set = resp.headers()["set-cookie"].to_str().unwrap();
    assert!(
        set.starts_with("X-STUDENT=") && set.contains("HttpOnly"),
        "{set}"
    );
    set.split(';').next().unwrap().to_owned()
}

fn wrong(password: &str) -> String {
    (if password == "1000" { "1001" } else { "1000" }).to_owned()
}

#[sqlx::test]
async fn a_class_code_shows_first_names_only(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let api = Api::new(pool_opts, conn_opts).await?;
    let class = api
        .create(RIVKA, &["Noa Barzilay", "Noa Adler", "Daniel Peretz"])
        .await?;

    let resp = api.enter(SCHOOL, class.summary.code.0).await?;
    assert_eq!(resp.status(), StatusCode::OK);
    let text = resp.text().await?;
    for hidden in ["Barzilay", "Adler", "Peretz"] {
        assert!(!text.contains(hidden), "{text}");
    }
    let body: Value = serde_json::from_str(&text)?;
    let names: Vec<&str> = body["class"]["students"]
        .as_array()
        .unwrap()
        .iter()
        .map(|s| s["name"].as_str().unwrap())
        .collect();
    assert_eq!(names, ["Noa B", "Noa A", "Daniel"]);
    for secret in [&class.students[0].password, &class.students[0].card_token] {
        assert!(!text.contains(secret.as_str()));
    }

    let jig: uuid::Uuid = sqlx::query_scalar("select id from jig limit 1")
        .fetch_one(&api.db)
        .await?;
    let unused = (0..).find(|n| *n != class.summary.code.0).unwrap();
    assert_eq!(
        api.enter(SCHOOL, unused).await?.status(),
        StatusCode::NOT_FOUND
    );
    sqlx::query(
        "insert into jig_code (jig_id, creator_id, code, expires_at) \
         values ($1, $2::uuid, $3, now() + interval '1 day')",
    )
    .bind(jig)
    .bind(crate::class::RIVKA_ID)
    .bind(unused)
    .execute(&api.db)
    .await?;
    let body: Value = api.enter(SCHOOL, unused).await?.json().await?;
    assert_eq!(body, json!("playCode"));
    Ok(())
}

#[sqlx::test]
async fn a_student_and_a_teacher_cannot_pass_for_each_other(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let api = Api::new(pool_opts, conn_opts).await?;
    let class = api.create(RIVKA, &["Noa Barzilay", "Dan"]).await?;
    let noa = &class.students[0];

    let resp = api.sign_in(SCHOOL, &class, noa.id, &noa.password).await?;
    assert_eq!(resp.status(), StatusCode::CREATED);
    let cookie = cookie(&resp);
    let me: Value = resp.json().await?;
    assert_eq!(me["name"], "Noa");
    assert_eq!(api.who(&cookie).await?, "Noa");

    // The student's cookie, as it is and dressed up as a teacher's
    let token = cookie.trim_start_matches("X-STUDENT=");
    for path in [
        "/v1/class".to_owned(),
        format!("/v1/class/{}", class.summary.id),
    ] {
        for cookie in [cookie.clone(), format!("X-AUTH={token}")] {
            let resp = api
                .client
                .get(api.url(&path))
                .header("Cookie", &cookie)
                .header("X-CSRF", "x")
                .send()
                .await?;
            assert_eq!(resp.status(), StatusCode::UNAUTHORIZED);
        }
        let resp = api.client.get(api.url(&path)).bearer_auth(token).send();
        assert_eq!(resp.await?.status(), StatusCode::UNAUTHORIZED);
    }

    // A teacher's session is nobody at /kids
    let resp: Value = api
        .send(M::GET, "/v1/kids/session", RIVKA, json!(null))
        .await?
        .json()
        .await?;
    assert_eq!(resp, json!({ "student": null }));

    // A password only works through its own class
    let theirs = api.create(MOSHE, &["Ari"]).await?;
    let resp = api.sign_in(SCHOOL, &theirs, noa.id, &noa.password).await?;
    assert_eq!(resp.status(), StatusCode::UNAUTHORIZED);

    let resp = api
        .kids(
            M::DELETE,
            "/v1/kids/session",
            SCHOOL,
            Some(&cookie),
            json!(null),
        )
        .await?;
    assert_eq!(resp.status(), StatusCode::NO_CONTENT);
    assert_eq!(api.who(&cookie).await?, json!(null));
    Ok(())
}

#[sqlx::test]
async fn five_wrong_passwords_mean_a_wait(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let api = Api::new(pool_opts, conn_opts).await?;
    let class = api.create(RIVKA, &["Noa", "Dan"]).await?;
    let (noa, dan) = (&class.students[0], &class.students[1]);
    let bad = wrong(&noa.password);

    // A right one starts the count again
    for _ in 0..4 {
        let resp = api.sign_in(SCHOOL, &class, noa.id, &bad).await?;
        assert_eq!(resp.status(), StatusCode::UNAUTHORIZED);
    }
    let resp = api.sign_in(SCHOOL, &class, noa.id, &noa.password).await?;
    assert_eq!(resp.status(), StatusCode::CREATED);

    // Sent all at once, still only five are looked at
    let tries = (0..12).map(|_| api.sign_in(SCHOOL, &class, noa.id, &bad));
    let mut statuses = Vec::new();
    for resp in futures::future::join_all(tries).await {
        statuses.push(resp?.status());
    }
    let count = |status| statuses.iter().filter(|s| **s == status).count();
    assert_eq!(count(StatusCode::UNAUTHORIZED), 4);
    assert_eq!(count(StatusCode::LOCKED), 8);

    // Now the right one has to wait too, from anywhere. Another student doesn't, nor does a card.
    let resp = api.sign_in(HOME, &class, noa.id, &noa.password).await?;
    assert_eq!(resp.status(), StatusCode::LOCKED);
    let resp = api.sign_in(SCHOOL, &class, dan.id, &dan.password).await?;
    assert_eq!(resp.status(), StatusCode::CREATED);

    let seconds: f64 = sqlx::query_scalar(
        "select extract(epoch from wait_until - now())::float8 from class_student where id = $1",
    )
    .bind(noa.id.0)
    .fetch_one(&api.db)
    .await?;
    assert!((50.0..=60.0).contains(&seconds), "{seconds}");
    sqlx::query("update class_student set wait_until = now() - interval '1 second' where id = $1")
        .bind(noa.id.0)
        .execute(&api.db)
        .await?;
    let resp = api.sign_in(SCHOOL, &class, noa.id, &noa.password).await?;
    assert_eq!(resp.status(), StatusCode::CREATED);

    for _ in 0..5 {
        api.sign_in(SCHOOL, &class, noa.id, &bad).await?;
    }
    assert_eq!(
        api.scan(&noa.card_token).await?.status(),
        StatusCode::CREATED
    );
    Ok(())
}

#[sqlx::test]
async fn a_network_with_many_wrong_tries_has_to_wait(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let api = Api::new(pool_opts, conn_opts).await?;
    let class = api.create(RIVKA, &["Noa"]).await?;
    let noa = &class.students[0];
    let unused = (0..).find(|n| *n != class.summary.code.0).unwrap();

    // One miss through the API, ninety-eight more straight into the table
    assert_eq!(
        api.enter(SCHOOL, unused).await?.status(),
        StatusCode::NOT_FOUND
    );
    sqlx::query(
        "insert into student_sign_in_miss (network) \
         select network from student_sign_in_miss, generate_series(1, 98)",
    )
    .execute(&api.db)
    .await?;
    let bad = wrong(&noa.password);
    let resp = api.sign_in(SCHOOL, &class, noa.id, &bad).await?;
    assert_eq!(resp.status(), StatusCode::UNAUTHORIZED);

    // Made-up addresses in front of the real one don't help
    for from in [SCHOOL.to_owned(), format!("192.0.2.77, {SCHOOL}")] {
        let resp = api.sign_in(&from, &class, noa.id, &noa.password).await?;
        assert_eq!(resp.status(), StatusCode::TOO_MANY_REQUESTS);
        let resp = api.enter(&from, class.summary.code.0).await?;
        assert_eq!(resp.status(), StatusCode::TOO_MANY_REQUESTS);
    }
    assert_eq!(
        api.scan(&noa.card_token).await?.status(),
        StatusCode::CREATED
    );
    let resp = api.sign_in(HOME, &class, noa.id, &noa.password).await?;
    assert_eq!(resp.status(), StatusCode::CREATED);

    // The address itself is nowhere in the table, and the wait ends
    sqlx::query("update student_sign_in_miss set at = now() - interval '16 minutes'")
        .execute(&api.db)
        .await?;
    let resp = api.sign_in(SCHOOL, &class, noa.id, &noa.password).await?;
    assert_eq!(resp.status(), StatusCode::CREATED);
    Ok(())
}

#[sqlx::test]
async fn sessions_end_when_they_should(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let api = Api::new(pool_opts, conn_opts).await?;
    let class = api.create(RIVKA, &["Noa", "Dan", "Maya"]).await?;
    let path = format!("/v1/class/{}", class.summary.id);
    let (noa, dan) = (&class.students[0], &class.students[1]);
    let first = api.student_cookie(&class, 0).await?;
    let other = api.student_cookie(&class, 1).await?;

    // New password: the old password, card and session all stop, for that student only
    let new = format!("{path}/student/{}/password", noa.id);
    let status = api.status(M::PUT, &new, RIVKA, json!(null)).await?;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(api.who(&first).await?, json!(null));
    let resp = api.sign_in(SCHOOL, &class, noa.id, &noa.password).await?;
    assert_eq!(resp.status(), StatusCode::UNAUTHORIZED);
    assert_eq!(
        api.scan(&noa.card_token).await?.status(),
        StatusCode::UNAUTHORIZED
    );
    assert_eq!(api.who(&other).await?, "Dan");

    // Removed
    let removed = format!("{path}/student/{}", dan.id);
    api.status(M::DELETE, &removed, RIVKA, json!(null)).await?;
    assert_eq!(api.who(&other).await?, json!(null));
    assert_eq!(
        api.scan(&dan.card_token).await?.status(),
        StatusCode::UNAUTHORIZED
    );

    // An hour without activity, or eight hours in all
    for (column, ago) in [("last_used", "61 minutes"), ("expires_at", "1 second")] {
        let maya = api.student_cookie(&class, 2).await?;
        assert_eq!(api.who(&maya).await?, "Maya");
        let age = format!("update student_session set {column} = now() - interval '{ago}'");
        sqlx::query(sqlx::AssertSqlSafe(age))
            .execute(&api.db)
            .await?;
        assert_eq!(api.who(&maya).await?, json!(null), "{column}");
    }

    // Archived
    let maya = api.student_cookie(&class, 2).await?;
    let archive = format!("{path}/archive");
    api.status(M::PUT, &archive, RIVKA, json!(null)).await?;
    assert_eq!(api.who(&maya).await?, json!(null));
    let resp = api.scan(&class.students[2].card_token).await?;
    assert_eq!(resp.status(), StatusCode::UNAUTHORIZED);
    let resp = api.enter(HOME, class.summary.code.0).await?;
    assert_eq!(resp.status(), StatusCode::NOT_FOUND);
    Ok(())
}
