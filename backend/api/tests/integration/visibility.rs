//! What admins hide from everybody else, and that the API then refuses it.

use http::StatusCode;
use ji_cloud_api::db::visibility::{can_make, hidden_from};
use reqwest::Method as M;
use serde_json::{json, Value};
use shared::{
    config::RemoteTarget,
    domain::{module::ModuleKind, user::UserId},
};
use sqlx::postgres::{PgConnectOptions, PgPoolOptions};

use crate::{
    class::{Api, MOSHE, RIVKA, RIVKA_ID},
    helpers::LoginExt,
    student::SCHOOL,
    student_jig::{animals, memory},
};

/// The Jigzi admin in the user fixture
pub const ADMIN: &str = "Uv9rrKftNlHV0w2cbCHhf7wmtt5wQq8V";
const ADMIN_ID: &str = "1f241e1b-b537-493f-a230-075cb16315be";
const ADMIN_JIG: &str = "0cc084bc-7c83-11eb-9f77-e3218dffb008";

impl Api {
    pub async fn ask(
        &self,
        session: &str,
        method: M,
        path: &str,
        body: Value,
    ) -> (StatusCode, Value) {
        let request = self
            .client
            .request(method, self.url(path))
            .login_as(session);
        let resp = request.json(&body).send().await.unwrap();
        let status = resp.status();
        (status, resp.json().await.unwrap_or_default())
    }

    async fn show(&self, item: Value, is_visible: bool) {
        let body = json!({ "item": item, "isVisible": is_visible });
        let (status, body) = self
            .ask(ADMIN, M::PATCH, "/v1/admin/visibility", body)
            .await;
        assert_eq!(status, StatusCode::OK, "{body}");
    }

    async fn hidden(&self, session: &str) -> Value {
        self.ask(session, M::GET, "/v1/visibility", Value::Null)
            .await
            .1
    }

    async fn add_module(&self, session: &str, jig: &str, body: Value) -> StatusCode {
        let body = json!({ "jigId": jig, "body": body });
        self.ask(session, M::POST, "/v1/module/draft", body).await.0
    }

    async fn new_jig(&self, session: &str) -> String {
        let (status, body) = self.ask(session, M::POST, "/v1/jig", json!({})).await;
        assert_eq!(status, StatusCode::CREATED, "{body}");
        body["id"].as_str().unwrap().to_owned()
    }
}

#[sqlx::test]
async fn only_admins_change_it_and_they_keep_everything(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let api = Api::new(pool_opts, conn_opts).await?;
    let change = json!({ "item": { "module": "Memory" }, "isVisible": false });
    for method in [M::GET, M::PATCH] {
        let (status, _) = api
            .ask(RIVKA, method, "/v1/admin/visibility", change.clone())
            .await;
        assert_eq!(status, StatusCode::FORBIDDEN);
    }
    // The cover and old kinds can't be hidden
    for kind in ["Cover", "ResourceCover", "Legacy"] {
        let change = json!({ "item": { "module": kind }, "isVisible": false });
        let (status, _) = api
            .ask(ADMIN, M::PATCH, "/v1/admin/visibility", change)
            .await;
        assert_eq!(status, StatusCode::BAD_REQUEST, "{kind}");
    }

    let nothing = json!({ "modules": [], "features": ["classMate"] });
    assert_eq!(api.hidden(RIVKA).await, nothing);
    api.show(json!({ "module": "Memory" }), false).await;
    api.show(json!({ "feature": "aiImages" }), false).await;
    let hidden = json!({ "modules": ["Memory"], "features": ["aiImages", "classMate"] });
    assert_eq!(api.hidden(RIVKA).await, hidden);
    let visitor = api.client.get(api.url("/v1/visibility")).send().await?;
    assert_eq!(visitor.json::<Value>().await?, hidden);
    assert_eq!(
        api.hidden(ADMIN).await,
        json!({ "modules": [], "features": [] })
    );

    api.show(json!({ "module": "Memory" }), true).await;
    api.show(json!({ "feature": "aiImages" }), true).await;
    assert_eq!(api.hidden(RIVKA).await, nothing);
    Ok(())
}

#[sqlx::test]
async fn a_hidden_activity_cannot_be_added_but_stays_where_it_is(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let api = Api::new(pool_opts, conn_opts).await?;
    let jig = api.new_jig(RIVKA).await;
    let body = memory(&["cat", "dog"]);
    let (status, made) = api
        .ask(
            RIVKA,
            M::POST,
            "/v1/module/draft",
            json!({ "jigId": jig, "body": body }),
        )
        .await;
    assert_eq!(status, StatusCode::CREATED, "{made}");

    api.show(json!({ "module": "Memory" }), false).await;
    let refused = api.add_module(RIVKA, &jig, body.clone()).await;
    assert_eq!(refused, StatusCode::CONFLICT);
    let cover = json!({ "cover": { "content": null } });
    assert_eq!(
        api.add_module(RIVKA, &jig, cover).await,
        StatusCode::CREATED
    );
    assert_eq!(
        api.add_module(ADMIN, ADMIN_JIG, body).await,
        StatusCode::CREATED
    );

    // Nor can another activity become it
    let poster = json!({ "jigId": jig, "body": { "poster": { "content": null } } });
    let (_, poster) = api.ask(RIVKA, M::POST, "/v1/module/draft", poster).await;
    let path = format!("/v1/module/draft/{}", poster["id"].as_str().unwrap());
    let change = json!({ "jigId": jig, "body": memory(&["cat", "dog"]) });
    let (status, _) = api.ask(RIVKA, M::PATCH, &path, change).await;
    assert_eq!(status, StatusCode::BAD_REQUEST);

    // What's there can still be changed, and copied with its JIG
    let change = json!({ "jigId": jig, "body": memory(&["sun", "moon"]) });
    let path = format!("/v1/module/draft/{}", made["id"].as_str().unwrap());
    let (status, _) = api.ask(RIVKA, M::PATCH, &path, change).await;
    assert_eq!(status, StatusCode::NO_CONTENT);
    let path = format!("/v1/jig/{jig}/clone");
    let (status, _) = api.ask(RIVKA, M::POST, &path, Value::Null).await;
    assert_eq!(status, StatusCode::CREATED);
    Ok(())
}

#[sqlx::test]
async fn on_the_live_site_admins_have_what_others_do_not(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let api = Api::new(pool_opts, conn_opts).await?;
    let (target, kind) = (RemoteTarget::Release, ModuleKind::HtmlPackage);
    let teacher = UserId(RIVKA_ID.parse()?);
    let admin = UserId(ADMIN_ID.parse()?);
    let hidden = hidden_from(&api.db, target, Some(admin)).await?;
    assert_eq!(hidden, Default::default());
    let hidden = hidden_from(&api.db, target, Some(teacher)).await?;
    assert!(hidden.modules.contains(&kind));
    assert!(can_make(&api.db, target, admin, kind).await?);
    assert!(!can_make(&api.db, target, teacher, kind).await?);

    // An activity that is there can still get another folder
    let jig = api.new_jig(RIVKA).await;
    let body = json!({ "htmlPackage": { "content": null } });
    assert_eq!(api.add_module(RIVKA, &jig, body).await, StatusCode::CREATED);
    assert!(can_make(&api.db, target, teacher, kind).await?);
    Ok(())
}

#[sqlx::test]
async fn students_make_only_what_is_shown(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let api = Api::new(pool_opts, conn_opts).await?;
    let class = api.create(RIVKA, &["Noa"]).await?;
    let cookie = api.student_cookie(&class, 0).await?;
    let jigs = |method, body| {
        let (api, cookie) = (&api, cookie.as_str());
        async move {
            let resp = api
                .kids(method, "/v1/kids/jigs", SCHOOL, Some(cookie), body)
                .await
                .unwrap();
            let status = resp.status();
            (status, resp.json::<Value>().await.unwrap_or_default())
        }
    };
    assert_eq!(jigs(M::POST, animals()).await.0, StatusCode::CREATED);

    api.show(json!({ "module": "Memory" }), false).await;
    let (_, list) = jigs(M::GET, Value::Null).await;
    let modules = list["modules"].as_array().unwrap();
    assert!(!modules.contains(&json!("Memory")) && modules.contains(&json!("Matching")));
    assert_eq!(jigs(M::POST, animals()).await.0, StatusCode::FORBIDDEN);
    api.show(json!({ "module": "Memory" }), true).await;

    api.show(json!({ "feature": "kidsCreate" }), false).await;
    let (_, list) = jigs(M::GET, Value::Null).await;
    assert_eq!(
        (&list["modules"], &list["canCreate"]),
        (&json!([]), &json!(false))
    );
    assert_eq!(list["jigs"].as_array().unwrap().len(), 1);
    let refused = jigs(M::POST, animals()).await.0;
    assert_eq!(refused, StatusCode::PAYMENT_REQUIRED);

    // What the class has stays as the teacher chose it
    api.show(json!({ "feature": "kidsCreate" }), true).await;
    let (_, list) = jigs(M::GET, Value::Null).await;
    assert_eq!(list["canCreate"], json!(true));
    assert!(list["modules"]
        .as_array()
        .unwrap()
        .contains(&json!("Memory")));
    Ok(())
}

#[sqlx::test]
async fn classmate_can_open_to_every_teacher(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let api = Api::new(pool_opts, conn_opts).await?;
    let user: uuid::Uuid = RIVKA_ID.parse()?;
    sqlx::query("delete from user_scope where user_id = $1 and scope = 11")
        .bind(user)
        .execute(&api.db)
        .await?;
    let api = &api;
    let classes =
        |session| async move { api.ask(session, M::GET, "/v1/class", Value::Null).await.0 };
    assert_eq!(classes(RIVKA).await, StatusCode::FORBIDDEN);
    assert_eq!(classes(MOSHE).await, StatusCode::OK);
    api.show(json!({ "feature": "classMate" }), true).await;
    assert_eq!(classes(RIVKA).await, StatusCode::OK);
    // Early access doesn't depend on it
    api.show(json!({ "feature": "classMate" }), false).await;
    assert_eq!(classes(RIVKA).await, StatusCode::FORBIDDEN);
    assert_eq!(classes(MOSHE).await, StatusCode::OK);
    Ok(())
}
