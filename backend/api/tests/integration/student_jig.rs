//! JIGs that students make, and the gate that keeps them private.

use http::StatusCode;
use reqwest::Method as M;
use serde_json::{json, Value};
use shared::domain::{
    class::{Class, STUDENT_MODULES},
    module::{
        body::{drag_drop, find_answer, poster, tapping_board, Body, BodyExt, ThemeId},
        ModuleKind,
    },
};
use sqlx::postgres::{PgConnectOptions, PgPoolOptions};

use crate::{
    class::{Api, MOSHE, RIVKA, RIVKA_ID},
    student::SCHOOL,
};

/// The Jigzi admin in the user fixture
const ADMIN: &str = "Uv9rrKftNlHV0w2cbCHhf7wmtt5wQq8V";
const WORKSHEET: &str = "a9219e7c-519e-11ec-ab46-63ad4c3d4eeb";
const TITLE: &str = "Noa's animals";

pub fn memory(words: &[&str]) -> Value {
    let card = |word: &str| json!({ "audio": null, "card_content": { "Text": word } });
    let assist = json!({ "text": null, "audio": null });
    json!({ "memoryGame": { "content": {
        "base": {
            "editor_state": { "step": "One", "steps_completed": [] },
            "instructions": assist, "feedback": assist, "mode": "Duplicate",
            "pairs": words.iter().map(|word| json!([card(word), card(word)])).collect::<Vec<_>>(),
            "theme": "Jigzi", "background": null,
        },
        "player_settings": { "time_limit": null, "pairs_to_display": null },
    } } })
}

pub fn animals() -> Value {
    json!({ "title": TITLE, "body": memory(&["cat", "dog", "כלב"]) })
}

impl Api {
    async fn my(&self, method: M, path: &str, cookie: &str, body: Value) -> (StatusCode, Value) {
        let path = format!("/v1/kids/jigs{path}");
        let resp = self
            .kids(method, &path, SCHOOL, Some(cookie), body)
            .await
            .unwrap();
        let status = resp.status();
        (status, resp.json().await.unwrap_or_default())
    }

    pub async fn make_jig(&self, cookie: &str) -> String {
        let (status, body) = self.my(M::POST, "", cookie, animals()).await;
        assert_eq!(status, StatusCode::CREATED, "{body}");
        body["id"].as_str().unwrap().to_owned()
    }

    pub async fn submit_jig(&self, cookie: &str, id: &str) -> StatusCode {
        self.my(M::POST, &format!("/{id}/submit"), cookie, json!(null))
            .await
            .0
    }

    /// `(jig, module)` status for someone holding this pass
    pub async fn open_with(&self, id: &str, pass: &str) -> [StatusCode; 2] {
        let mut statuses = [StatusCode::OK; 2];
        let module = self.module(id, "draft").await;
        for (status, path) in statuses.iter_mut().zip([
            format!("/v1/jig/{id}/draft"),
            format!("/v1/jig/module/draft/{module}"),
        ]) {
            let resp = self
                .client
                .get(self.url(&path))
                .header("x-jig-pass", pass)
                .send()
                .await
                .unwrap();
            *status = resp.status();
        }
        statuses
    }

    /// The id of a JIG's first module
    async fn module(&self, id: &str, copy: &str) -> String {
        let query = if copy == "live" {
            "select m.id::text from jig join jig_data_module m on m.jig_data_id = live_id \
             where jig.id = $1::uuid"
        } else {
            "select m.id::text from jig join jig_data_module m on m.jig_data_id = draft_id \
             where jig.id = $1::uuid"
        };
        sqlx::query_scalar(query)
            .bind(id)
            .fetch_optional(&self.db)
            .await
            .unwrap()
            .unwrap_or_else(|| uuid::Uuid::nil().to_string())
    }

    async fn request(
        &self,
        method: &M,
        path: &str,
        session: Option<&str>,
        body: &Value,
    ) -> (StatusCode, String) {
        let resp = match session {
            Some(session) => self
                .send(method.clone(), path, session, body.clone())
                .await
                .unwrap(),
            None => self
                .kids(method.clone(), path, SCHOOL, None, body.clone())
                .await
                .unwrap(),
        };
        (resp.status(), resp.text().await.unwrap())
    }

    async fn count_rows(&self, query: &'static str) -> i64 {
        sqlx::query_scalar(query).fetch_one(&self.db).await.unwrap()
    }
}

pub fn pass(play: &Value) -> String {
    let url = play["url"].as_str().unwrap();
    let (address, pass) = url.split_once("#pass=").unwrap();
    assert!(!address.contains(pass));
    pass.to_owned()
}

async fn setup(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<(Api, Class, String)> {
    let api = Api::new(pool_opts, conn_opts).await?;
    let class = api
        .create(RIVKA, &["Noa Barzilay", "Daniel Peretz"])
        .await?;
    let noa = api.student_cookie(&class, 0).await?;
    Ok((api, class, noa))
}

/// Every route that takes a JIG, with someone it works for when the JIG is an ordinary one.
async fn requests(api: &Api, id: &str) -> Vec<(M, String, Value, Option<&'static str>)> {
    let (live, draft) = (api.module(id, "live").await, api.module(id, "draft").await);
    let jig = |rest: &str| format!("/v1/jig/{id}{rest}");
    let body = memory(&["one", "two", "three"]);
    vec![
        (M::GET, jig("/live"), json!(null), None),
        (M::GET, jig("/draft"), json!(null), None),
        (
            M::GET,
            format!("/v1/jig/module/live/{live}"),
            json!(null),
            None,
        ),
        (
            M::GET,
            format!("/v1/jig/module/draft/{draft}"),
            json!(null),
            None,
        ),
        (M::POST, jig("/share-url"), json!({}), None),
        (
            M::POST,
            "/v1/jig/codes".into(),
            json!({ "jigId": id, "name": null, "settings": {} }),
            Some(RIVKA),
        ),
        (M::POST, jig("/clone"), json!(null), Some(RIVKA)),
        (
            M::PATCH,
            jig(""),
            json!({ "displayName": "Mine now" }),
            Some(RIVKA),
        ),
        (
            M::POST,
            "/v1/module/draft".into(),
            json!({ "jigId": id, "body": body }),
            Some(RIVKA),
        ),
        (
            M::PATCH,
            format!("/v1/module/draft/{draft}"),
            json!({ "jigId": id, "body": body }),
            Some(RIVKA),
        ),
        (
            M::POST,
            "/v1/additional-resource/draft".into(),
            json!({ "jigId": id, "displayName": "x", "resourceTypeId": WORKSHEET,
                    "link": "https://example.org" }),
            Some(RIVKA),
        ),
        (M::PUT, jig("/play"), json!(null), None),
        (M::PUT, jig("/user-play"), json!(null), Some(ADMIN)),
        (M::PUT, jig("/like"), json!(null), Some(MOSHE)),
        (
            M::PATCH,
            jig("/admin"),
            json!({ "curated": true }),
            Some(ADMIN),
        ),
        (M::GET, jig("/curation"), json!(null), Some(ADMIN)),
        (
            M::PATCH,
            jig("/curation"),
            json!({ "displayName": true }),
            Some(ADMIN),
        ),
        (
            M::POST,
            "/v1/jig/admin/transfer".into(),
            json!({ "from": RIVKA_ID, "to": "c1a55000-0000-4000-8000-000000000002",
                    "jigIds": [id] }),
            Some(ADMIN),
        ),
        (M::PUT, jig("/draft/publish"), json!(null), Some(ADMIN)),
        (
            M::DELETE,
            format!("/v1/module/draft/{draft}"),
            json!({ "jigId": id }),
            Some(ADMIN),
        ),
    ]
}

/// The whole table on an ordinary JIG. It shows that each request in it is a good one, so when it
/// is refused for a student's JIG that is because of the gate, and that the gate leaves everything
/// else alone.
#[sqlx::test]
async fn an_ordinary_jig_works_as_before(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let api = Api::new(pool_opts, conn_opts).await?;
    let (_, created) = api
        .request(&M::POST, "/v1/jig", Some(RIVKA), &json!({}))
        .await;
    let id = serde_json::from_str::<Value>(&created)?["id"]
        .as_str()
        .unwrap()
        .to_owned();
    let body = json!({ "jigId": id, "body": memory(&["one", "two", "three"]) });
    api.request(&M::POST, "/v1/module/draft", Some(RIVKA), &body)
        .await;
    let publish = format!("/v1/jig/{id}/draft/publish");
    let (status, text) = api
        .request(&M::PUT, &publish, Some(RIVKA), &json!(null))
        .await;
    assert!(status.is_success(), "{text}");

    for (method, path, body, who) in requests(&api, &id).await {
        let (status, text) = api.request(&method, &path, who, &body).await;
        assert!(status.is_success(), "{method} {path}: {status} {text}");
        if path.ends_with("/live") && path.starts_with("/v1/jig/") && !path.contains("module") {
            assert_eq!(serde_json::from_str::<Value>(&text)?["authorId"], RIVKA_ID);
        }
    }
    Ok(())
}

/// The same table on a student's JIG that has been submitted, so its teacher and admins may play
/// it. None of the ordinary routes work for anyone, even with the right id.
#[sqlx::test]
async fn no_ordinary_route_opens_or_changes_a_students_jig(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (api, class, noa) = setup(pool_opts, conn_opts).await?;
    let id = api.make_jig(&noa).await;
    assert_eq!(api.submit_jig(&noa, &id).await, StatusCode::NO_CONTENT);
    let jigs = api.count_rows("select count(*) from jig").await;

    let mut table = requests(&api, &id).await;
    table.push((
        M::PUT,
        format!("/v1/jig/{id}/assess-review/theme"),
        json!({ "theme": "blank" }),
        None,
    ));
    for path in ["question-bank/live", "question-bank/draft"] {
        table.push((M::GET, format!("/v1/jig/{id}/{path}"), json!(null), None));
    }
    // Not in the shared table, because search is off in tests and this route needs it
    table.push((M::DELETE, format!("/v1/jig/{id}"), json!(null), None));
    table.push((
        M::POST,
        format!("/v1/jig/{id}/report"),
        json!({ "reportType": "Spam" }),
        None,
    ));
    table.push((
        M::POST,
        format!("/v1/class/{}/given", class.summary.id.0),
        json!({ "jigId": id }),
        None,
    ));
    for (method, path, body, _) in &table {
        for who in [None, Some(MOSHE), Some(RIVKA), Some(ADMIN)] {
            let (status, text) = api.request(method, path, who, body).await;
            assert!(!status.is_success(), "{method} {path} as {who:?}: {status}");
            assert!(!text.contains(TITLE), "{method} {path}: {text}");
        }
    }

    // Lists
    let featured = json!({ "jigs": [id] });
    api.request(&M::PUT, "/v1/jig/featured", Some(ADMIN), &featured)
        .await;
    for (path, who) in [
        ("/v1/jig/browse?authorId=me".to_owned(), Some(RIVKA)),
        (
            "/v1/jig/browse?authorId=me&draftOrLive=draft".into(),
            Some(RIVKA),
        ),
        ("/v1/jig/browse?pageLimit=100".into(), Some(ADMIN)),
        (format!("/v1/jig/browse?authorId={RIVKA_ID}"), Some(ADMIN)),
        ("/v1/jig/featured".into(), None),
        ("/v1/jig/likes".into(), Some(RIVKA)),
        ("/v1/jig/played".into(), Some(RIVKA)),
        (format!("/v1/jig/{id}/playlists"), None),
        ("/v1/jig/codes/jig-codes".into(), Some(RIVKA)),
        (format!("/v1/user/{RIVKA_ID}/public/jig/browse"), None),
        (
            format!("/v1/user/{RIVKA_ID}/public/jig/browse"),
            Some(RIVKA),
        ),
    ] {
        let (status, text) = api.request(&M::GET, &path, who, &json!(null)).await;
        assert!(status.is_success(), "{path}: {status} {text}");
        assert!(!text.contains(&id), "{path}: {text}");
    }

    // And nothing happened to it
    assert_eq!(api.count_rows("select count(*) from jig").await, jigs);
    let (_, jig) = api.my(M::GET, &format!("/{id}"), &noa, json!(null)).await;
    assert_eq!(
        (&jig["title"], &jig["state"]),
        (&json!(TITLE), &json!("submitted"))
    );
    Ok(())
}

/// Who a pass works for, in every state, checked again on every request.
#[sqlx::test]
async fn a_pass_stops_working_when_its_holder_may_no_longer_look(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    const YES: [StatusCode; 2] = [StatusCode::OK; 2];
    const NO: [StatusCode; 2] = [StatusCode::NOT_FOUND; 2];
    let (api, class, noa) = setup(pool_opts, conn_opts).await?;
    let id = api.make_jig(&noa).await;
    let teacher_path = format!("/v1/class/{}/creations/{id}/play", class.summary.id.0);
    let admin_path = format!("/v1/admin/student-jigs/{id}/play");
    let play = |path: String, who: &'static str| {
        let api = &api;
        async move {
            let (status, text) = api.request(&M::POST, &path, Some(who), &json!(null)).await;
            (
                status,
                serde_json::from_str::<Value>(&text).unwrap_or_default(),
            )
        }
    };

    // A draft: only the student
    let (_, own) = api
        .my(M::POST, &format!("/{id}/play"), &noa, json!(null))
        .await;
    let student = pass(&own);
    assert_eq!(api.open_with(&id, &student).await, YES);
    assert_eq!(
        play(teacher_path.clone(), RIVKA).await.0,
        StatusCode::NOT_FOUND
    );
    assert_eq!(
        play(admin_path.clone(), ADMIN).await.0,
        StatusCode::NOT_FOUND
    );
    let daniel = api.student_cookie(&class, 1).await?;
    for (method, path) in [
        (M::GET, ""),
        (M::POST, "/play"),
        (M::POST, "/submit"),
        (M::DELETE, ""),
    ] {
        let (status, _) = api
            .my(method, &format!("/{id}{path}"), &daniel, json!(null))
            .await;
        assert_eq!(status, StatusCode::NOT_FOUND);
    }

    // Submitted: the teacher and admins too, and each admin view is recorded
    api.submit_jig(&noa, &id).await;
    let (_, body) = play(teacher_path.clone(), RIVKA).await;
    let teacher = pass(&body);
    let (_, body) = play(admin_path.clone(), ADMIN).await;
    let admin = pass(&body);
    for holder in [&student, &teacher, &admin] {
        assert_eq!(api.open_with(&id, holder).await, YES);
    }
    let views = "select count(*) from student_jig_admin_view";
    assert_eq!(api.count_rows(views).await, 1);
    assert_eq!(
        play(teacher_path.clone(), MOSHE).await.0,
        StatusCode::NOT_FOUND
    );
    assert!(!play(admin_path.clone(), RIVKA).await.0.is_success());

    // What the player gets doesn't say who the teacher is
    let resp = api
        .client
        .get(api.url(&format!("/v1/jig/{id}/draft")))
        .header("x-jig-pass", &student)
        .send()
        .await?;
    let text = resp.text().await?;
    assert!(text.contains(TITLE) && !text.contains(RIVKA_ID), "{text}");

    // A pass opens one JIG, and only the copy the student works on
    let other = api.make_jig(&noa).await;
    assert_eq!(api.open_with(&other, &student).await, NO);
    let live = api
        .client
        .get(api.url(&format!("/v1/jig/{id}/live")))
        .header("x-jig-pass", &student)
        .send()
        .await?;
    assert_eq!(live.status(), StatusCode::NOT_FOUND);
    assert_eq!(api.open_with(&id, "nonsense").await, NO);

    // Changed: a draft again, so the teacher and admins are out at once
    let path = format!("/{id}");
    let (status, _) = api.my(M::PUT, &path, &noa, animals()).await;
    assert_eq!(status, StatusCode::NO_CONTENT);
    assert_eq!(api.open_with(&id, &student).await, YES);
    assert_eq!(api.open_with(&id, &teacher).await, NO);
    assert_eq!(api.open_with(&id, &admin).await, NO);

    // Signed out
    api.kids(
        M::DELETE,
        "/v1/kids/session",
        SCHOOL,
        Some(&noa),
        json!(null),
    )
    .await?;
    assert_eq!(api.open_with(&id, &student).await, NO);
    Ok(())
}

#[sqlx::test]
async fn students_make_only_what_their_class_allows(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (api, class, noa) = setup(pool_opts, conn_opts).await?;
    let id = api.make_jig(&noa).await;

    // Video and Embed are never allowed, whatever the class says
    for body in [
        json!({ "video": { "content": null } }),
        json!({ "embed": { "content": null } }),
    ] {
        let (status, _) = api
            .my(M::POST, "", &noa, json!({ "title": "x", "body": body }))
            .await;
        assert_eq!(status, StatusCode::FORBIDDEN);
    }
    let class_path = format!("/v1/class/{}", class.summary.id.0);
    let modules = json!({ "modules": [ModuleKind::Matching] });
    let status = api.status(M::PATCH, &class_path, RIVKA, modules).await?;
    assert!(status.is_success(), "{status}");
    let (status, _) = api.my(M::POST, "", &noa, animals()).await;
    assert_eq!(status, StatusCode::FORBIDDEN);

    // What was made before can still be changed, but not into another activity
    let path = format!("/{id}");
    let (status, _) = api.my(M::PUT, &path, &noa, animals()).await;
    assert_eq!(status, StatusCode::NO_CONTENT);
    let matching = json!({ "title": "x", "body": { "matching": { "content": null } } });
    let (status, _) = api.my(M::PUT, &path, &noa, matching).await;
    assert_eq!(status, StatusCode::BAD_REQUEST);

    // An unfinished one can be saved but not submitted, and a name is needed
    let unfinished = json!({ "title": "One word", "body": memory(&["one"]) });
    let (status, _) = api.my(M::PUT, &path, &noa, unfinished).await;
    assert_eq!(status, StatusCode::NO_CONTENT);
    assert_eq!(api.submit_jig(&noa, &id).await, StatusCode::BAD_REQUEST);
    let nameless = json!({ "title": "  ", "body": memory(&["one", "two", "three"]) });
    let (status, _) = api.my(M::PUT, &path, &noa, nameless).await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    Ok(())
}

/// Without a plan, a teacher's students can go on with what they have, but new JIGs count toward
/// the teacher's three.
#[sqlx::test]
async fn a_lapsed_plan_stops_new_jigs_only(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (api, _, noa) = setup(pool_opts, conn_opts).await?;
    let id = api.make_jig(&noa).await;
    api.set_tier(0).await?;
    api.make_jig(&noa).await;
    api.make_jig(&noa).await;
    let (status, _) = api.my(M::POST, "", &noa, animals()).await;
    assert_eq!(status, StatusCode::PAYMENT_REQUIRED);
    let teachers_own = api.status(M::POST, "/v1/jig", RIVKA, json!({})).await?;
    assert!(!teachers_own.is_success());

    let (status, _) = api.my(M::PUT, &format!("/{id}"), &noa, animals()).await;
    assert_eq!(status, StatusCode::NO_CONTENT);
    assert_eq!(api.submit_jig(&noa, &id).await, StatusCode::NO_CONTENT);
    Ok(())
}

/// An admin signed in as the teacher would see the students' work without it being recorded, and
/// could get a child's new password and sign in as them.
#[sqlx::test]
async fn an_admin_signed_in_as_the_teacher_gets_no_class(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (api, _, _) = setup(pool_opts, conn_opts).await?;
    let classes = "/v1/class";
    let status = api.status(M::GET, classes, RIVKA, json!(null)).await?;
    assert_eq!(status, StatusCode::OK);
    sqlx::query("update session set impersonator_id = (select user_id from session where token = $1) where token = $2")
        .bind(ADMIN)
        .bind(RIVKA)
        .execute(&api.db)
        .await?;
    let status = api.status(M::GET, classes, RIVKA, json!(null)).await?;
    assert_eq!(status, StatusCode::FORBIDDEN);
    Ok(())
}

/// A child's work must really be gone: the JIG, its text and its activity.
#[sqlx::test]
async fn deleting_leaves_nothing_behind(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (api, class, noa) = setup(pool_opts, conn_opts).await?;
    let daniel = api.student_cookie(&class, 1).await?;
    let all = "select (select count(*) from jig) + (select count(*) from jig_data) \
               + (select count(*) from jig_data_module) + (select count(*) from student_jig)";
    let before = api.count_rows(all).await;

    let id = api.make_jig(&noa).await;
    assert!(api.count_rows(all).await > before);
    let (status, _) = api
        .my(M::DELETE, &format!("/{id}"), &noa, json!(null))
        .await;
    assert_eq!(status, StatusCode::NO_CONTENT);
    assert_eq!(api.count_rows(all).await, before);

    api.make_jig(&noa).await;
    let class_path = format!("/v1/class/{}", class.summary.id.0);
    let student = format!("{class_path}/student/{}", class.students[0].id.0);
    let status = api.status(M::DELETE, &student, RIVKA, json!(null)).await?;
    assert!(status.is_success(), "{status}");
    assert_eq!(api.count_rows(all).await, before);

    api.make_jig(&daniel).await;
    let status = api
        .status(M::DELETE, &class_path, RIVKA, json!(null))
        .await?;
    assert!(status.is_success());
    assert_eq!(api.count_rows(all).await, before);
    Ok(())
}

/// The site calls Unlisted JIGs "Private", so a profile page must not list them to visitors.
#[sqlx::test]
async fn a_profile_lists_only_public_jigs(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    const JIG: &str = "0cc084bc-7c83-11eb-9f77-e3218dffb008";
    const AUTHOR: &str = "1f241e1b-b537-493f-a230-075cb16315be";
    let api = Api::new(pool_opts, conn_opts).await?;
    let path = format!("/v1/user/{AUTHOR}/public/jig/browse?pageLimit=100");
    let listed = |who: Option<&'static str>| {
        let (api, path) = (&api, &path);
        async move {
            api.request(&M::GET, path, who, &json!(null))
                .await
                .1
                .contains(JIG)
        }
    };
    assert!(listed(None).await);
    sqlx::query("update jig_data set privacy_level = 1 where id = (select live_id from jig where id = $1::uuid)")
        .bind(JIG)
        .execute(&api.db)
        .await?;
    assert!(!listed(None).await);
    assert!(!listed(Some(RIVKA)).await);
    // The author still sees their own
    assert!(listed(Some(ADMIN)).await);
    Ok(())
}

/// A student's files belong to them alone, go with their JIG, and leave a note to delete them from
/// storage too.
#[sqlx::test]
async fn files_belong_to_one_student_and_go_with_the_jig(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (api, class, noa) = setup(pool_opts, conn_opts).await?;
    let daniel = api.student_cookie(&class, 1).await?;
    let picture = |student: usize| {
        let (db, id) = (&api.db, class.students[student].id.0);
        async move {
            sqlx::query_scalar::<_, uuid::Uuid>(
                "insert into student_media (student_id, kind) values ($1, 0) returning id",
            )
            .bind(id)
            .fetch_one(db)
            .await
            .unwrap()
        }
    };
    let with = |id: uuid::Uuid| {
        let mut jig = animals();
        jig["body"]["memoryGame"]["content"]["base"]["pairs"][0][1]["card_content"] =
            json!({ "Image": { "id": id, "lib": "User", "kind": "png" } });
        jig
    };
    let (first, second) = (picture(0).await, picture(0).await);

    // Someone else's picture, one that doesn't exist, and one from another JIG
    let (status, _) = api.my(M::POST, "", &daniel, with(first)).await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    let (status, _) = api.my(M::POST, "", &noa, with(uuid::Uuid::new_v4())).await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    let (status, made) = api.my(M::POST, "", &noa, with(first)).await;
    assert_eq!(status, StatusCode::CREATED, "{made}");
    let (status, _) = api.my(M::POST, "", &noa, with(first)).await;
    assert_eq!(status, StatusCode::BAD_REQUEST);

    // Another picture instead: the first is let go of, and can be used again
    let path = format!("/{}", made["id"].as_str().unwrap());
    for id in [second, first, second] {
        let (status, _) = api.my(M::PUT, &path, &noa, with(id)).await;
        assert_eq!(status, StatusCode::NO_CONTENT);
    }
    let unused = "select count(*) from student_media where jig_id is null";
    assert_eq!(api.count_rows(unused).await, 1);

    let (status, _) = api.my(M::DELETE, &path, &noa, json!(null)).await;
    assert_eq!(status, StatusCode::NO_CONTENT);
    let gone = "select count(*) from student_media_to_delete";
    assert_eq!(api.count_rows(gone).await, 1);
    let class_path = format!("/v1/class/{}", class.summary.id.0);
    api.status(M::DELETE, &class_path, RIVKA, json!(null))
        .await?;
    assert_eq!(api.count_rows(gone).await, 2);
    Ok(())
}

/// A teacher or a visitor can't look for or add pictures here.
#[sqlx::test]
async fn picture_routes_need_a_student(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (api, _, _) = setup(pool_opts, conn_opts).await?;
    for (method, path) in [
        (M::GET, "/v1/kids/pictures/web?q=cat"),
        (M::GET, "/v1/kids/pictures/library?q=cat"),
        (M::POST, "/v1/kids/pictures"),
        (M::POST, "/v1/kids/pictures/web"),
        (M::POST, "/v1/kids/recordings"),
    ] {
        for who in [None, Some(RIVKA)] {
            let (status, _) = api.request(&method, path, who, &json!(null)).await;
            assert!(!status.is_success(), "{method} {path} as {who:?}");
        }
    }
    Ok(())
}

/// Recordings are found wherever they are in an activity.
#[sqlx::test]
async fn a_recording_belongs_to_one_student(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (api, class, noa) = setup(pool_opts, conn_opts).await?;
    let daniel = api.student_cookie(&class, 1).await?;
    let recording: uuid::Uuid = sqlx::query_scalar(
        "insert into student_media (student_id, kind) values ($1, 1) returning id",
    )
    .bind(class.students[0].id.0)
    .fetch_one(&api.db)
    .await?;
    let mut jig = animals();
    jig["body"]["memoryGame"]["content"]["base"]["instructions"]["audio"] =
        json!({ "id": recording, "lib": "User" });
    let (status, _) = api.my(M::POST, "", &daniel, jig.clone()).await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    let (status, made) = api.my(M::POST, "", &noa, jig).await;
    assert_eq!(status, StatusCode::CREATED);

    // Deleting the JIG deletes it
    let path = format!("/{}", made["id"].as_str().unwrap());
    let (status, _) = api.my(M::DELETE, &path, &noa, json!(null)).await;
    assert_eq!(status, StatusCode::NO_CONTENT);
    let deleted: Vec<uuid::Uuid> = sqlx::query_scalar("select id from student_media_to_delete")
        .fetch_all(&api.db)
        .await?;
    assert_eq!(deleted, [recording]);
    Ok(())
}

/// Every activity that a class can allow can be saved, and none can bring in another website.
#[sqlx::test]
async fn every_activity_can_be_saved(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (api, class, noa) = setup(pool_opts, conn_opts).await?;
    api.set_tier(2).await?;
    let class_path = format!("/v1/class/{}", class.summary.id.0);
    let all = json!({ "modules": STUDENT_MODULES });
    let status = api.status(M::PATCH, &class_path, RIVKA, all).await?;
    assert!(status.is_success(), "{status}");
    for kind in STUDENT_MODULES {
        let body = json!({ "title": "x", "body": Body::new(kind) });
        let (status, made) = api.my(M::POST, "", &noa, body).await;
        assert_eq!(status, StatusCode::CREATED, "{kind:?}: {made}");
        let id = made["id"].as_str().unwrap();
        assert_eq!(
            api.submit_jig(&noa, id).await,
            StatusCode::BAD_REQUEST,
            "an empty {kind:?}"
        );
    }

    // Left before anything was chosen, as the studio saves it
    let jigzi = ThemeId::Jigzi;
    for body in [
        poster::ModuleData::new_with_mode_and_theme(poster::Mode::Poster, jigzi).as_body(),
        tapping_board::ModuleData::new_with_mode_and_theme(tapping_board::Mode::Scene, jigzi)
            .as_body(),
        find_answer::ModuleData::new_with_mode_and_theme(find_answer::Mode::Scene, jigzi).as_body(),
        drag_drop::ModuleData::new_with_mode_and_theme(drag_drop::Mode::SceneBuilder, jigzi)
            .as_body(),
    ] {
        let body = json!({ "title": "x", "body": body });
        let (status, made) = api.my(M::POST, "", &noa, body).await;
        assert_eq!(status, StatusCode::CREATED, "{made}");
        let id = made["id"].as_str().unwrap();
        assert_eq!(api.submit_jig(&noa, id).await, StatusCode::BAD_REQUEST);
    }

    // Hidden anywhere in one that's allowed
    let mut body = json!({ "title": "x", "body": Body::new(ModuleKind::Poster) });
    body["body"]["poster"]["content"] = json!({
        "mode": "Poster", "audio": null,
        "editor_state": { "step": "One", "steps_completed": [] },
        "play_settings": { "next": "ClickNext" },
        "base": {
            "instructions": { "text": null, "audio": null }, "theme": "Jigzi",
            "backgrounds": { "layer_1": null, "layer_2": null },
            "stickers": [{ "Embed": {
                "host": { "Youtube": { "url": "https://youtu.be/dQw4w9WgXcQ", "start_at": null,
                    "end_at": null, "captions": false, "muted": false, "autoplay": false,
                    "done_action": null } },
                "transform": { "translation": [0, 0, 0], "rotation": [0, 0, 0, 1],
                    "scale": [1, 1, 1], "origin": [0, 0, 0] },
            } }],
        },
    });
    let (status, refused) = api.my(M::POST, "", &noa, body).await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert!(refused.to_string().contains("website"), "{refused}");
    Ok(())
}
