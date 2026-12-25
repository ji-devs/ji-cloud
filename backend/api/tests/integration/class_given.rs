//! ClassMate: giving JIGs to a class, and recording who played them.

use http::StatusCode;
use reqwest::Method as M;
use serde_json::{json, Value};
use shared::domain::class::{Class, ClassId, GivenJig, GivenJigListResponse};
use sqlx::postgres::{PgConnectOptions, PgPoolOptions};

use crate::{
    class::{Api, MOSHE, RIVKA, RIVKA_ID},
    student::{HOME, SCHOOL},
};

/// Published, public, by another author
const JIG: &str = "0cc084bc-7c83-11eb-9f77-e3218dffb008";
const OTHER_JIG: &str = "3a71522a-cd77-11eb-8dc1-af3e35f7c743";

impl Api {
    async fn give(&self, teacher: &str, class: ClassId, jig: &str) -> anyhow::Result<GivenJig> {
        let resp = self
            .send(
                M::POST,
                &given_path(class),
                teacher,
                json!({ "jigId": jig }),
            )
            .await?;
        assert_eq!(resp.status(), StatusCode::CREATED);
        Ok(resp.json().await?)
    }

    async fn give_status(
        &self,
        teacher: &str,
        class: ClassId,
        jig: &str,
    ) -> anyhow::Result<StatusCode> {
        self.status(
            M::POST,
            &given_path(class),
            teacher,
            json!({ "jigId": jig }),
        )
        .await
    }

    async fn given(&self, class: ClassId) -> anyhow::Result<Vec<GivenJig>> {
        let resp = self
            .send(M::GET, &given_path(class), RIVKA, json!(null))
            .await?;
        assert_eq!(resp.status(), StatusCode::OK);
        Ok(resp.json::<GivenJigListResponse>().await?.jigs)
    }

    /// What a student sees
    async fn from_teacher(&self, cookie: &str) -> anyhow::Result<Vec<Value>> {
        let resp = self
            .kids(M::GET, "/v1/kids/given", SCHOOL, Some(cookie), json!(null))
            .await?;
        assert_eq!(resp.status(), StatusCode::OK);
        Ok(resp.json::<Value>().await?["jigs"]
            .as_array()
            .unwrap()
            .clone())
    }

    async fn play(&self, cookie: &str, given: &GivenJig) -> anyhow::Result<reqwest::Response> {
        let path = format!("/v1/kids/given/{}/play", given.id.0);
        self.kids(M::POST, &path, SCHOOL, Some(cookie), json!(null))
            .await
    }

    async fn finish(&self, from: &str, token: &str, name: Value) -> anyhow::Result<()> {
        let body = json!({ "token": token, "session": {}, "playersName": name });
        let resp = self
            .kids(M::POST, "/v1/jig/codes/instance/complete", from, None, body)
            .await?;
        assert_eq!(resp.status(), StatusCode::NO_CONTENT);
        Ok(())
    }

    async fn sql(&self, query: &'static str) -> anyhow::Result<()> {
        sqlx::query(query).execute(&self.db).await?;
        Ok(())
    }

    async fn enter_code(&self, code: i32) -> anyhow::Result<StatusCode> {
        let body = json!({ "code": code });
        Ok(self
            .kids(M::POST, "/v1/jig/codes/instance", SCHOOL, None, body)
            .await?
            .status())
    }
}

fn given_path(class: ClassId) -> String {
    format!("/v1/class/{}/given", class.0)
}

async fn setup(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<(Api, Class)> {
    let api = Api::new(pool_opts, conn_opts).await?;
    let class = api
        .create(RIVKA, &["Noa Barzilay", "Daniel Peretz"])
        .await?;
    Ok((api, class))
}

#[sqlx::test]
async fn only_jigs_a_teacher_may_use_can_be_given(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (api, class) = setup(pool_opts, conn_opts).await?;
    let id = class.summary.id;

    assert_eq!(
        api.give_status(MOSHE, id, JIG).await?,
        StatusCode::NOT_FOUND
    );

    // Someone else's unlisted, unpublished or blocked JIG
    let live = "update jig_data set privacy_level = 1 where id = (select live_id from jig where id = '0cc084bc-7c83-11eb-9f77-e3218dffb008')";
    api.sql(live).await?;
    assert_eq!(
        api.give_status(RIVKA, id, JIG).await?,
        StatusCode::NOT_FOUND
    );
    // The teacher's own can be unlisted
    sqlx::query("update jig set author_id = $1 where id = $2")
        .bind(RIVKA_ID.parse::<uuid::Uuid>()?)
        .bind(JIG.parse::<uuid::Uuid>()?)
        .execute(&api.db)
        .await?;
    let given = api.give(RIVKA, id, JIG).await?;
    assert_eq!(given.title, "name");
    assert!(given.jig.unwrap().module.is_some());
    assert_eq!(
        api.give_status(RIVKA, id, JIG).await?,
        StatusCode::BAD_REQUEST
    );

    api.sql("update jig set published_at = null where id = '3a71522a-cd77-11eb-8dc1-af3e35f7c743'")
        .await?;
    assert_eq!(
        api.give_status(RIVKA, id, OTHER_JIG).await?,
        StatusCode::NOT_FOUND
    );

    api.sql("update account set tier_override = 1").await?;
    assert_eq!(
        api.give_status(RIVKA, id, OTHER_JIG).await?,
        StatusCode::PAYMENT_REQUIRED
    );
    // A lapsed plan still shows what was given
    assert_eq!(api.given(id).await?.len(), 1);
    Ok(())
}

#[sqlx::test]
async fn a_finished_play_counts_for_the_signed_in_student(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (api, class) = setup(pool_opts, conn_opts).await?;
    let id = class.summary.id;
    let given = api.give(RIVKA, id, JIG).await?;
    let (noa, daniel) = (
        api.student_cookie(&class, 0).await?,
        api.student_cookie(&class, 1).await?,
    );
    assert_eq!(api.from_teacher(&noa).await?[0]["played"], false);

    let resp = api.play(&noa, &given).await?;
    assert_eq!(resp.status(), StatusCode::CREATED);
    let token = resp.json::<Value>().await?["token"]
        .as_str()
        .unwrap()
        .to_owned();
    // Started but not finished
    assert_eq!(api.given(id).await?[0].played_count, 0);

    // A name sent by the browser changes nothing, and neither does a new address
    api.finish(HOME, &token, json!("Daniel")).await?;
    assert_eq!(api.given(id).await?[0].played_count, 1);
    assert_eq!(api.from_teacher(&noa).await?[0]["played"], true);
    assert_eq!(api.from_teacher(&daniel).await?[0]["played"], false);

    let sessions = format!("/v1/jig/codes/{:06}/sessions", given.code.unwrap().0);
    // Another teacher's code is not found
    assert_eq!(
        api.status(M::GET, &sessions, MOSHE, json!(null)).await?,
        StatusCode::NOT_FOUND
    );
    let sessions: Value = api
        .send(M::GET, &sessions, RIVKA, json!(null))
        .await?
        .json()
        .await?;
    assert_eq!(sessions["sessions"][0]["players_name"], "Noa Barzilay");

    // Playing again is still one student
    let again = api.play(&noa, &given).await?.json::<Value>().await?;
    api.finish(SCHOOL, again["token"].as_str().unwrap(), json!(null))
        .await?;
    assert_eq!(api.given(id).await?[0].played_count, 1);

    // Someone who only typed the code is nobody's play
    let resp = api
        .kids(
            M::POST,
            "/v1/jig/codes/instance",
            SCHOOL,
            Some(&daniel),
            json!({ "code": given.code.unwrap().0 }),
        )
        .await?
        .json::<Value>()
        .await?;
    api.finish(SCHOOL, resp["token"].as_str().unwrap(), json!("Noa"))
        .await?;
    assert_eq!(api.given(id).await?[0].played_count, 1);

    // Another class, and nobody
    let other = api.create(MOSHE, &["Maya"]).await?;
    let maya = api.student_cookie(&other, 0).await?;
    assert!(api.from_teacher(&maya).await?.is_empty());
    assert_eq!(
        api.play(&maya, &given).await?.status(),
        StatusCode::NOT_FOUND
    );
    assert_eq!(
        api.play("X-STUDENT=none", &given).await?.status(),
        StatusCode::UNAUTHORIZED
    );

    // Removing the student removes their plays and scores
    let path = format!("/v1/class/{}/student/{}", id.0, class.students[0].id.0);
    assert_eq!(
        api.status(M::DELETE, &path, RIVKA, json!(null)).await?,
        StatusCode::NO_CONTENT
    );
    assert_eq!(api.given(id).await?[0].played_count, 0);
    let left: i64 = sqlx::query_scalar("select count(*) from jig_code_session where players_name is distinct from 'Noa' and code = $1")
        .bind(given.code.unwrap().0)
        .fetch_one(&api.db)
        .await?;
    assert_eq!(left, 0);
    Ok(())
}

#[sqlx::test]
async fn a_jig_that_is_gone_disappears_for_students_only(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (api, class) = setup(pool_opts, conn_opts).await?;
    let id = class.summary.id;
    let given = api.give(RIVKA, id, JIG).await?;
    let noa = api.student_cookie(&class, 0).await?;
    let play = api.play(&noa, &given).await?.json::<Value>().await?;
    api.finish(SCHOOL, play["token"].as_str().unwrap(), json!(null))
        .await?;

    api.sql("update jig set published_at = null where id = '0cc084bc-7c83-11eb-9f77-e3218dffb008'")
        .await?;
    assert!(api.from_teacher(&noa).await?.is_empty());
    assert_eq!(
        api.play(&noa, &given).await?.status(),
        StatusCode::NOT_FOUND
    );
    assert!(api.given(id).await?[0].jig.is_none());

    api.sql("delete from jig where id = '0cc084bc-7c83-11eb-9f77-e3218dffb008'")
        .await?;
    assert!(api.from_teacher(&noa).await?.is_empty());
    let left = &api.given(id).await?[0];
    assert_eq!((left.title.as_str(), left.played_count), ("name", 1));
    assert!(left.jig.is_none() && left.code.is_none());
    Ok(())
}

#[sqlx::test]
async fn given_jigs_can_be_changed_and_taken_back(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (api, class) = setup(pool_opts, conn_opts).await?;
    let id = class.summary.id;
    let given = api.give(RIVKA, id, JIG).await?;
    let path = format!("{}/{}", given_path(id), given.id.0);
    let noa = api.student_cookie(&class, 0).await?;

    let words = |text: &str| json!({ "instructions": text });
    let patch = |teacher, body| api.status(M::PATCH, &path, teacher, body);
    assert_eq!(patch(MOSHE, words("Hi")).await?, StatusCode::NOT_FOUND);
    assert_eq!(
        patch(RIVKA, words(&"א".repeat(401))).await?,
        StatusCode::BAD_REQUEST
    );
    assert_eq!(
        patch(RIVKA, words(" Match each word\nto its picture. ")).await?,
        StatusCode::NO_CONTENT
    );
    assert_eq!(
        api.from_teacher(&noa).await?[0]["instructions"],
        "Match each word\nto its picture."
    );

    // Said by the teacher. Saving only words, as an older page does, keeps the recording.
    let recording: uuid::Uuid =
        sqlx::query_scalar("insert into user_audio_library default values returning id")
            .fetch_one(&api.db)
            .await?;
    let said = |audio| json!({ "instructions": "", "instructionsAudio": audio });
    let nobodys = json!(uuid::Uuid::from_u128(1));
    assert_eq!(patch(RIVKA, said(nobodys)).await?, StatusCode::BAD_REQUEST);
    for (body, expected) in [
        (said(json!(recording)), json!(recording)),
        (words("Hi"), json!(recording)),
        (said(json!(null)), json!(null)),
        (said(json!(recording)), json!(recording)),
    ] {
        assert_eq!(patch(RIVKA, body).await?, StatusCode::NO_CONTENT);
        assert_eq!(
            api.from_teacher(&noa).await?[0]["instructionsAudio"],
            expected
        );
    }
    sqlx::query("delete from user_audio_library")
        .execute(&api.db)
        .await?;
    assert!(api.from_teacher(&noa).await?[0]["instructionsAudio"].is_null());

    let resp = api
        .send(M::POST, &format!("{path}/code"), RIVKA, json!(null))
        .await?;
    assert_eq!(resp.status(), StatusCode::CREATED);
    let renewed: GivenJig = resp.json().await?;
    assert_ne!(renewed.code.unwrap().0, given.code.unwrap().0);
    let code = renewed.code.unwrap().0;
    assert_eq!(api.enter_code(code).await?, StatusCode::CREATED);

    assert_eq!(
        api.status(M::DELETE, &path, MOSHE, json!(null)).await?,
        StatusCode::NOT_FOUND
    );
    assert_eq!(
        api.status(M::DELETE, &path, RIVKA, json!(null)).await?,
        StatusCode::NO_CONTENT
    );
    assert!(api.from_teacher(&noa).await?.is_empty());
    assert_eq!(api.enter_code(code).await?, StatusCode::NOT_FOUND);

    // Deleting a class stops its codes too, and an archived one can't be changed
    let code = api.give(RIVKA, id, JIG).await?.code.unwrap().0;
    let class_path = format!("/v1/class/{}", id.0);
    api.status(M::PUT, &format!("{class_path}/archive"), RIVKA, json!(null))
        .await?;
    assert_eq!(
        api.give_status(RIVKA, id, OTHER_JIG).await?,
        StatusCode::CONFLICT
    );
    assert_eq!(
        api.status(M::DELETE, &class_path, RIVKA, json!(null))
            .await?,
        StatusCode::NO_CONTENT
    );
    assert_eq!(api.enter_code(code).await?, StatusCode::NOT_FOUND);
    Ok(())
}
