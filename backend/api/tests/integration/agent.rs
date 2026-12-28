//! AI apps: letting one in (OAuth), and what it may do then.

use http::StatusCode;
use reqwest::{Client, Method, RequestBuilder};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use shared::domain::limits::LimitName;
use sqlx::{
    postgres::{PgConnectOptions, PgPoolOptions},
    PgPool,
};

use crate::{
    fixture::Fixture,
    helpers::{initialize_server_and_get_db, LoginExt},
    limits::set,
};

const USER: &str = "1f241e1b-b537-493f-a230-075cb16315be";
const JIG: &str = "0cc084bc-7c83-11eb-9f77-e3218dffb008";
const REDIRECT: &str = "https://claude.ai/api/mcp/auth_callback";
const VERIFIER: &str = "a-verifier-that-only-the-app-knows-0123456789";
const MCP: &str = "http://localhost:4113/mcp";

struct Api {
    port: u16,
    client: Client,
    db: PgPool,
}

/// Status and JSON of an answer; `null` without a body.
async fn answer(request: RequestBuilder) -> (StatusCode, Value) {
    let response = request.send().await.unwrap();
    let status = response.status();
    let body = response.text().await.unwrap();
    (status, serde_json::from_str(&body).unwrap_or(Value::Null))
}

async fn ok(request: RequestBuilder) -> Value {
    let (status, body) = answer(request).await;
    assert!(status.is_success(), "{status}: {body}");
    body
}

impl Api {
    async fn start(
        fixtures: &[Fixture],
        pool_opts: PgPoolOptions,
        conn_opts: PgConnectOptions,
    ) -> Self {
        let (app, db) = initialize_server_and_get_db(fixtures, &[], pool_opts, conn_opts).await;
        let port = app.port();
        tokio::spawn(app.run_until_stopped());
        Self {
            port,
            client: Client::new(),
            db,
        }
    }

    fn request(&self, method: Method, path: &str) -> RequestBuilder {
        self.client
            .request(method, format!("http://0.0.0.0:{}{path}", self.port))
    }

    fn post(&self, path: &str) -> RequestBuilder {
        self.request(Method::POST, path)
    }

    async fn register(&self) -> String {
        let app = json!({ "client_name": "Claude", "redirect_uris": [REDIRECT] });
        let app = ok(self.post("/v1/oauth/register").json(&app)).await;
        app["client_id"].as_str().unwrap().to_owned()
    }

    fn ask(client_id: &str) -> Value {
        let challenge = Sha256::digest(VERIFIER.as_bytes());
        json!({
            "clientId": client_id,
            "redirectUri": REDIRECT,
            "responseType": "code",
            "codeChallenge": base64::encode_config(challenge, base64::URL_SAFE_NO_PAD),
            "codeChallengeMethod": "S256",
            "resource": MCP,
            "state": "s",
        })
    }

    /// The person says yes; gives the code.
    async fn approve(&self, client_id: &str) -> String {
        let ask = Self::ask(client_id);
        let yes = ok(self.post("/v1/connected-app/approve").login().json(&ask)).await;
        let url = url::Url::parse(yes["url"].as_str().unwrap()).unwrap();
        assert!(url.as_str().starts_with(REDIRECT));
        let query = |name: &str| {
            let found = url.query_pairs().find(|(key, _)| key == name);
            found.unwrap().1.into_owned()
        };
        assert_eq!(query("state"), "s");
        query("code")
    }

    async fn token(&self, form: &[(&str, &str)]) -> (StatusCode, Value) {
        answer(self.post("/v1/oauth/token").form(form)).await
    }

    async fn redeem(&self, client_id: &str, code: &str) -> (StatusCode, Value) {
        self.token(&[
            ("grant_type", "authorization_code"),
            ("client_id", client_id),
            ("code", code),
            ("redirect_uri", REDIRECT),
            ("code_verifier", VERIFIER),
            ("resource", MCP),
        ])
        .await
    }

    async fn refresh(&self, client_id: &str, token: &str) -> (StatusCode, Value) {
        self.token(&[
            ("grant_type", "refresh_token"),
            ("client_id", client_id),
            ("refresh_token", token),
        ])
        .await
    }

    async fn exchange(&self, access: &str) -> (StatusCode, Value) {
        answer(self.post("/v1/oauth/exchange").bearer_auth(access)).await
    }

    /// Everything from the start: an app that is let in.
    async fn connect(&self) -> Agent<'_> {
        let client_id = self.register().await;
        let code = self.approve(&client_id).await;
        let (status, tokens) = self.redeem(&client_id, &code).await;
        assert_eq!(status, StatusCode::OK, "{tokens}");
        let access = tokens["access_token"].as_str().unwrap().to_owned();
        let (status, agent) = self.exchange(&access).await;
        assert_eq!(status, StatusCode::OK);
        Agent {
            api: self,
            token: agent["token"].as_str().unwrap().to_owned(),
            access,
        }
    }

    async fn apps(&self) -> Vec<Value> {
        let list = ok(self.request(Method::GET, "/v1/connected-app").login()).await;
        list["apps"].as_array().unwrap().clone()
    }
}

struct Agent<'a> {
    api: &'a Api,
    token: String,
    access: String,
}

impl Agent<'_> {
    async fn send(&self, method: Method, path: &str, body: Value) -> (StatusCode, Value) {
        let mut request = self
            .api
            .request(method.clone(), &format!("/v1/agent{path}"));
        if method != Method::GET {
            request = request.json(&body);
        }
        answer(request.bearer_auth(&self.token)).await
    }

    async fn ok(&self, method: Method, path: &str, body: Value) -> Value {
        let (status, answer) = self.send(method, path, body).await;
        assert!(status.is_success(), "{path}: {status}: {answer}");
        answer
    }

    async fn refused(&self, method: Method, path: &str, body: Value) -> (u16, String) {
        let (status, answer) = self.send(method, path, body).await;
        assert!(status.is_client_error(), "{path}: {status}: {answer}");
        let message = answer["message"].as_str().unwrap_or_default().to_owned();
        (status.as_u16(), message)
    }
}

#[sqlx::test]
async fn an_app_is_let_in_and_out(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let api = Api::start(&[Fixture::User], pool_opts, conn_opts).await;
    let about = "/.well-known/oauth-authorization-server";
    let about = ok(api.request(Method::GET, about)).await;
    assert_eq!(about["code_challenge_methods_supported"], json!(["S256"]));

    // What the person sees
    let client_id = api.register().await;
    let ask = Api::ask(&client_id);
    let seen = ok(api.post("/v1/connected-app/request").login().json(&ask)).await;
    assert_eq!(
        (&seen["name"], &seen["site"]),
        (&json!("Claude"), &json!("claude.ai"))
    );
    assert!(seen["denyUrl"].as_str().unwrap().contains("access_denied"));
    assert!(api.apps().await.is_empty());
    for path in ["request", "approve"] {
        let (status, _) = answer(api.post(&format!("/v1/connected-app/{path}")).json(&ask)).await;
        assert_eq!(status, StatusCode::UNAUTHORIZED);
    }

    // Tokens, once for a code
    let code = api.approve(&client_id).await;
    assert!(api.apps().await.is_empty(), "not before it has its tokens");
    let (status, first) = api.redeem(&client_id, &code).await;
    assert_eq!(status, StatusCode::OK, "{first}");
    let (status, again) = api.redeem(&client_id, &code).await;
    assert_eq!(
        (status, &again["error"]),
        (StatusCode::BAD_REQUEST, &json!("invalid_grant"))
    );
    assert_eq!(api.apps().await.len(), 1);

    // New tokens; the last refresh token still works for a moment, in case the answer got lost
    let refresh = |tokens: &Value| tokens["refresh_token"].as_str().unwrap().to_owned();
    let (status, second) = api.refresh(&client_id, &refresh(&first)).await;
    assert_eq!(status, StatusCode::OK);
    let (status, third) = api.refresh(&client_id, &refresh(&first)).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(refresh(&second), refresh(&third), "the same answer");
    let other = api.post("/v1/oauth/register");
    let other = ok(other.json(&json!({ "redirect_uris": [REDIRECT] }))).await;
    let other = other["client_id"].as_str().unwrap();
    let (status, _) = api.refresh(other, &refresh(&third)).await;
    assert_eq!(status, StatusCode::BAD_REQUEST, "another app's");
    let (status, fourth) = api.refresh(&client_id, &refresh(&third)).await;
    assert_eq!(status, StatusCode::OK);

    // An old one that comes late ends the access
    let access = fourth["access_token"].as_str().unwrap();
    assert_eq!(api.exchange(access).await.0, StatusCode::OK);
    sqlx::query("update connected_app set refreshed_at = now() - interval '10 minutes'")
        .execute(&api.db)
        .await?;
    let (status, _) = api.refresh(&client_id, &refresh(&third)).await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert!(api.apps().await.is_empty());
    assert_eq!(api.exchange(access).await.0, StatusCode::UNAUTHORIZED);
    Ok(())
}

#[sqlx::test]
async fn a_code_is_only_good_for_the_app_that_asked(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let api = Api::start(&[Fixture::User], pool_opts, conn_opts).await;
    let client_id = api.register().await;
    let form = |code: &str| {
        vec![
            ("grant_type", "authorization_code".to_owned()),
            ("client_id", client_id.clone()),
            ("code", code.to_owned()),
            ("redirect_uri", REDIRECT.to_owned()),
            ("code_verifier", VERIFIER.to_owned()),
        ]
    };
    for (wrong, value) in [
        (1, "x"),
        (3, "https://claude.ai/other"),
        (4, "another-verifier"),
    ] {
        let code = api.approve(&client_id).await;
        let mut form = form(&code);
        form[wrong].1 = value.to_owned();
        let (status, _) = answer(api.post("/v1/oauth/token").form(&form)).await;
        assert_eq!(status, StatusCode::BAD_REQUEST);
        let (status, _) = api.redeem(&client_id, &code).await;
        assert_eq!(status, StatusCode::BAD_REQUEST, "it was used up");
    }

    // Too late
    let code = api.approve(&client_id).await;
    sqlx::query("update connected_app set created_at = now() - interval '11 minutes'")
        .execute(&api.db)
        .await?;
    assert_eq!(
        api.redeem(&client_id, &code).await.0,
        StatusCode::BAD_REQUEST
    );
    api.approve(&client_id).await;
    let left: i64 = sqlx::query_scalar("select count(*) from connected_app")
        .fetch_one(&api.db)
        .await?;
    assert_eq!(left, 1, "what was never picked up is cleared away");

    // A request through someone else's MCP server, or to someone else's address
    for (key, value) in [
        ("resource", "https://evil.test/mcp"),
        ("redirectUri", "https://evil.test/cb"),
    ] {
        let mut ask = Api::ask(&client_id);
        ask[key] = json!(value);
        for path in ["request", "approve"] {
            let request = api.post(&format!("/v1/connected-app/{path}"));
            let (status, body) = answer(request.login().json(&ask)).await;
            assert_eq!(status, StatusCode::BAD_REQUEST);
            assert!(body["message"]
                .as_str()
                .unwrap()
                .contains("Nothing was shared"));
        }
    }
    Ok(())
}

/// Each kind of token opens its own doors only.
#[sqlx::test]
async fn tokens_open_nothing_else(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let api = Api::start(
        &[Fixture::User, Fixture::MetaKinds, Fixture::Jig],
        pool_opts,
        conn_opts,
    )
    .await;
    let agent = api.connect().await;
    agent.ok(Method::GET, "/jig", Value::Null).await;

    for token in [&agent.token, &agent.access] {
        for (method, path) in [
            (Method::GET, "/v1/user/me/profile".to_owned()),
            (Method::GET, "/v1/connected-app".to_owned()),
            (Method::DELETE, format!("/v1/jig/{JIG}")),
            (Method::PUT, format!("/v1/jig/{JIG}/draft/publish")),
            (Method::GET, "/v1/admin/html-package".to_owned()),
        ] {
            let (status, body) = answer(api.request(method, &path).bearer_auth(token)).await;
            assert_eq!(status, StatusCode::UNAUTHORIZED, "{path}: {body}");
        }
    }
    // Neither the app's own token nor a person's sign-in is an agent token
    let list = || api.request(Method::GET, "/v1/agent/jig");
    let (status, _) = answer(list().bearer_auth(&agent.access)).await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    assert_eq!(answer(list().login()).await.0, StatusCode::UNAUTHORIZED);
    assert_eq!(answer(list()).await.0, StatusCode::UNAUTHORIZED);
    assert_eq!(api.exchange(&agent.token).await.0, StatusCode::UNAUTHORIZED);

    // Blocked people's apps stop, and so do apps whose access is taken away
    let block = |blocked: bool| {
        sqlx::query(r#"update "user" set blocked = $1"#)
            .bind(blocked)
            .execute(&api.db)
    };
    block(true).await?;
    let (status, _) = agent.send(Method::GET, "/jig", Value::Null).await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    block(false).await?;
    agent.ok(Method::GET, "/jig", Value::Null).await;
    let id = api.apps().await[0]["id"].as_str().unwrap().to_owned();
    let remove = || {
        api.request(Method::DELETE, &format!("/v1/connected-app/{id}"))
            .login()
    };
    assert_eq!(answer(remove()).await.0, StatusCode::NO_CONTENT);
    assert_eq!(answer(remove()).await.0, StatusCode::NOT_FOUND);
    let (status, _) = agent.send(Method::GET, "/jig", Value::Null).await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    Ok(())
}

fn html(id: Option<&str>) -> Value {
    let package = id.map(|id| json!({ "id": id, "name": "Maze" }));
    json!({ "htmlPackage": { "content": {
        "editor_state": { "step": "One", "steps_completed": [] },
        "theme": "Blank",
        "instructions": { "text": null, "audio": null, "always_show": false },
        "package": package,
        "upload": null,
    } } })
}

fn module(jig: &Value, index: usize) -> (String, String) {
    let module = &jig["modules"][index];
    let text = |key: &str| module[key].as_str().unwrap().to_owned();
    (text("id"), text("version"))
}

fn kinds(jig: &Value) -> Vec<String> {
    let modules = jig["modules"].as_array().unwrap();
    let kind = |module: &Value| module["kind"].as_str().unwrap().to_owned();
    modules.iter().map(kind).collect()
}

#[sqlx::test]
async fn an_app_makes_a_jig(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let fixtures = [Fixture::User, Fixture::MetaKinds, Fixture::ProPlan];
    let api = Api::start(&fixtures, pool_opts, conn_opts).await;
    let agent = api.connect().await;
    let new = json!({
        "displayName": "Pesach", "language": "en", "description": "",
        "defaultPlayerSettings": { "direction": "ltr", "scoring": false, "dragAssist": false },
    });
    let jig = agent.ok(Method::POST, "/jig", new).await;
    let id = jig["id"].as_str().unwrap();
    assert_eq!(jig["modules"], json!([]));
    assert!(jig["publishUrl"]
        .as_str()
        .unwrap()
        .ends_with(&format!("/asset/edit/jig/{id}/publish")));
    let modules = format!("/jig/{id}/module");

    // The cover comes first, and only once
    let cover = json!({ "body": { "cover": { "content": null } } });
    let html_module = json!({ "body": html(None) });
    let (_, said) = agent
        .refused(Method::POST, &modules, html_module.clone())
        .await;
    assert!(said.contains("cover"));
    agent.ok(Method::POST, &modules, cover.clone()).await;
    agent.refused(Method::POST, &modules, cover).await;
    let video = json!({ "body": { "video": { "content": null } } });
    agent.ok(Method::POST, &modules, video.clone()).await;
    let mut second = html_module;
    second["index"] = json!(0);
    agent.refused(Method::POST, &modules, second.clone()).await;
    second["index"] = json!(1);
    let jig = agent.ok(Method::POST, &modules, second).await;
    assert_eq!(kinds(&jig), ["Cover", "HtmlPackage", "Video"]);

    // The most is what admins say it is now
    set(&api.db, LimitName::AppActivities, 3).await?;
    let (_, said) = agent.refused(Method::POST, &modules, video.clone()).await;
    assert!(said.contains("at most 3 activities"), "{said}");
    set(&api.db, LimitName::AppActivities, 4).await?;

    // Changes name the version that they started from
    let (html_id, version) = module(&jig, 1);
    let path = format!("{modules}/{html_id}");
    let approved: String = sqlx::query_scalar(
        "insert into html_package (author_id, name, files, total_bytes, status)
         values ($1::uuid, 'Maze', '[]', 0, 2) returning id::text",
    )
    .bind(USER)
    .fetch_one(&api.db)
    .await?;
    let change = json!({ "version": version, "body": html(Some(&approved)) });
    let changed = agent.ok(Method::PATCH, &path, change.clone()).await;
    assert_ne!(module(&changed, 1).1, version);
    assert_eq!(changed["modules"][1]["isComplete"], json!(true));
    let (status, said) = agent.refused(Method::PATCH, &path, change).await;
    assert_eq!(status, 409, "{said}");
    let version = module(&changed, 1).1;
    let kind = json!({ "version": version, "body": video["body"] });
    assert!(agent
        .refused(Method::PATCH, &path, kind)
        .await
        .1
        .contains("kind"));

    // Someone else's Custom Activity, and one that didn't pass
    for sql in [
        "update html_package set status = 3",
        "update html_package set status = 2, author_id = null",
    ] {
        sqlx::query(sql).execute(&api.db).await?;
        let other = json!({ "body": html(Some(&approved)) });
        let (_, said) = agent.refused(Method::POST, &modules, other).await;
        assert!(said.contains("hasn't passed"), "{said}");
    }

    // Moving and removing
    let to = |index: u16| json!({ "version": version, "index": index });
    agent.refused(Method::PATCH, &path, to(0)).await;
    let jig = agent.ok(Method::PATCH, &path, to(2)).await;
    assert_eq!(kinds(&jig), ["Cover", "Video", "HtmlPackage"]);
    let jig = agent.ok(Method::PATCH, &path, to(u16::MAX)).await;
    assert_eq!(kinds(&jig), ["Cover", "Video", "HtmlPackage"]);
    let (cover_id, cover_version) = module(&jig, 0);
    let cover_path = format!("{modules}/{cover_id}");
    let gone = json!({ "version": cover_version });
    agent.refused(Method::DELETE, &cover_path, gone).await;
    let move_cover = json!({ "version": cover_version, "index": 1 });
    agent.refused(Method::PATCH, &cover_path, move_cover).await;
    let jig = agent
        .ok(Method::DELETE, &path, json!({ "version": version }))
        .await;
    assert_eq!(kinds(&jig), ["Cover", "Video"]);

    // Details, and the list
    let change = json!({ "displayName": "Pesach maze" });
    let jig = agent.ok(Method::PATCH, &format!("/jig/{id}"), change).await;
    assert_eq!(
        (&jig["displayName"], &jig["publishedAt"]),
        (&json!("Pesach maze"), &Value::Null)
    );
    // The music stays when another detail changes, and goes with null
    for (change, music) in [
        (
            json!({ "backgroundMusic": "happyWhistle" }),
            json!("happyWhistle"),
        ),
        (json!({ "description": "x" }), json!("happyWhistle")),
        (json!({ "backgroundMusic": null }), Value::Null),
    ] {
        let jig = agent.ok(Method::PATCH, &format!("/jig/{id}"), change).await;
        assert_eq!(jig["backgroundMusic"], music);
    }
    let found = agent.ok(Method::GET, "/jig?q=MAZE", Value::Null).await;
    assert_eq!(
        (&found["total"], &found["jigs"][0]["moduleCount"]),
        (&json!(1), &json!(2))
    );
    let found = agent.ok(Method::GET, "/jig?q=%25", Value::Null).await;
    assert_eq!(found["total"], json!(0));

    // Without the keys and the storage, the rest says so
    let picture = json!({ "prompt": "x", "style": "photo", "shape": "square" });
    let (status, _) = agent.send(Method::POST, "/image/generate", picture).await;
    assert_ne!(status, StatusCode::NOT_FOUND);
    let zip = json!({ "name": "x", "zipSize": 1 });
    let (status, _) = agent.send(Method::POST, "/html-package", zip).await;
    assert_eq!(status, StatusCode::NOT_IMPLEMENTED);
    Ok(())
}

#[sqlx::test]
async fn an_app_changes_the_settings_of_a_jig(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    const KEYWORD: &str = "e315d3b2-e90f-11ea-8281-73cd69c14821";
    const COLORING: &str = "a91aca34-519e-11ec-ab46-175eaaf1ff23";
    const WORKSHEET: &str = "a9219e7c-519e-11ec-ab46-63ad4c3d4eeb";
    let fixtures = [
        Fixture::User,
        Fixture::MetaKinds,
        Fixture::CategoryNesting,
        Fixture::ProPlan,
    ];
    let api = Api::start(&fixtures, pool_opts, conn_opts).await;
    let agent = api.connect().await;
    let new = json!({
        "displayName": "Pesach", "language": "en", "description": "",
        "defaultPlayerSettings": { "direction": "ltr", "scoring": false, "dragAssist": false },
    });
    let jig = agent.ok(Method::POST, "/jig", new).await;
    let id = jig["id"].as_str().unwrap();
    let path = format!("/jig/{id}");
    assert_eq!(jig["additionalResources"], json!([]));

    // Each stays when another one changes
    let sounds = json!({ "feedbackPositive": ["ting"], "feedbackNegative": [] });
    let changes = [
        json!({ "audioEffects": sounds }),
        json!({ "privacyLevel": "unlisted" }),
        json!({ "categories": [KEYWORD] }),
        json!({ "description": "x" }),
    ];
    let mut changed = Value::Null;
    for change in changes {
        changed = agent.ok(Method::PATCH, &path, change).await;
    }
    assert_eq!(
        (
            &changed["audioEffects"],
            &changed["privacyLevel"],
            &changed["categories"]
        ),
        (&sounds, &json!("unlisted"), &json!([KEYWORD]))
    );

    // What is given takes the place of what was there, and one that stays is still the same one
    let link = |name: &str, link: &str, kind: &str| json!({ "displayName": name, "resourceTypeId": kind, "link": link });
    let set = |resources: Value| json!({ "additionalResources": resources });
    let (plan, page) = (
        link("Plan", "https://example.com/plan", COLORING),
        link("Page", "https://example.com/page", WORKSHEET),
    );
    let first = agent
        .ok(Method::PATCH, &path, set(json!([plan, page])))
        .await;
    let resources = |jig: &Value| jig["additionalResources"].as_array().unwrap().clone();
    let id_of = |jig: &Value, name: &str| {
        let found = resources(jig);
        let found = found.iter().find(|it| it["displayName"] == json!(name));
        found.unwrap()["id"].clone()
    };
    assert_eq!(resources(&first).len(), 2);
    let renamed = link("New plan", "https://example.com/plan", COLORING);
    let second = agent.ok(Method::PATCH, &path, set(json!([renamed]))).await;
    assert_eq!(resources(&second).len(), 1);
    assert_eq!(id_of(&second, "New plan"), id_of(&first, "Plan"));

    let missing = "00000000-0000-4000-8000-000000000001";
    let many: Vec<Value> = (0..31)
        .map(|at| link("x", &format!("https://example.com/{at}"), COLORING))
        .collect();
    for wrong in [
        json!([link("x", "javascript:alert(1)", COLORING)]),
        json!([link("x", "https://example.com", missing)]),
        json!([page, { "displayName": "x", "resourceTypeId": COLORING, "imageId": missing }]),
        json!(many),
    ] {
        let (status, said) = agent.refused(Method::PATCH, &path, set(wrong)).await;
        assert_eq!(status, 400, "{said}");
    }
    // Nor does anything change beside something else that is refused
    let unknown = json!({ "additionalResources": [], "categories": [missing] });
    let (status, answer) = agent.send(Method::PATCH, &path, unknown).await;
    assert!(!status.is_success(), "{answer}");
    let after = agent.ok(Method::GET, &path, Value::Null).await;
    assert_eq!(after["additionalResources"], second["additionalResources"]);
    let none = agent.ok(Method::PATCH, &path, set(json!([]))).await;
    assert_eq!(none["additionalResources"], json!([]));

    // Links from one activity to another are saved with an id that isn't the one of the draft
    let cover = json!({ "body": { "cover": { "content": null } } });
    let jig = agent
        .ok(Method::POST, &format!("{path}/module"), cover)
        .await;
    let stable: String =
        sqlx::query_scalar("select stable_id::text from jig_data_module where id = $1::uuid")
            .bind(module(&jig, 0).0)
            .fetch_one(&api.db)
            .await?;
    assert_eq!(jig["modules"][0]["stableId"], json!(stable));
    Ok(())
}

/// Also for an admin, which this user is.
#[sqlx::test]
async fn only_the_persons_own_things(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let api = Api::start(
        &[Fixture::User, Fixture::MetaKinds, Fixture::Jig],
        pool_opts,
        conn_opts,
    )
    .await;
    let agent = api.connect().await;
    let path = format!("/jig/{JIG}");
    let jig = agent.ok(Method::GET, &path, Value::Null).await;
    let (id, version) = module(&jig, 1);

    let requests = || {
        [
            (Method::GET, path.clone(), Value::Null),
            (Method::PATCH, path.clone(), json!({ "displayName": "x" })),
            (
                Method::POST,
                format!("{path}/module"),
                json!({ "body": html(None) }),
            ),
            (
                Method::PATCH,
                format!("{path}/module/{id}"),
                json!({ "version": version, "index": 1 }),
            ),
            (
                Method::DELETE,
                format!("{path}/module/{id}"),
                json!({ "version": version }),
            ),
        ]
    };
    for sql in [
        "update jig set author_id = null",
        "update jig set author_id = creator_id, gated = true, published_at = null",
    ] {
        sqlx::query(sql).execute(&api.db).await?;
        for (method, path, body) in requests() {
            let (status, _) = agent.refused(method, &path, body).await;
            assert_eq!(status, 404, "{path}");
        }
        let list = agent.ok(Method::GET, "/jig", Value::Null).await;
        assert_eq!(list["total"], json!(0));
    }

    let package: String = sqlx::query_scalar(
        "insert into html_package (name, files, total_bytes) values ('x', '[]', 0) returning id::text",
    )
    .fetch_one(&api.db)
    .await?;
    let package = format!("/html-package/{package}");
    assert_eq!(
        agent.refused(Method::GET, &package, Value::Null).await.0,
        404
    );
    let check = format!("{package}/check");
    assert_eq!(agent.refused(Method::POST, &check, json!({})).await.0, 404);
    sqlx::query("update html_package set author_id = $1::uuid")
        .bind(USER)
        .execute(&api.db)
        .await?;
    agent.ok(Method::GET, &package, Value::Null).await;
    Ok(())
}

#[sqlx::test]
async fn an_app_lists_and_uploads_the_persons_pictures(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let api = Api::start(&[Fixture::User], pool_opts, conn_opts).await;
    let agent = api.connect().await;
    let own = || agent.ok(Method::GET, "/image/own", Value::Null);
    let none = own().await;
    assert_eq!(
        (&none["images"], &none["hasMore"]),
        (&json!([]), &json!(false))
    );
    assert!(none["pageUrl"]
        .as_str()
        .unwrap()
        .ends_with("/user/pictures"));
    sqlx::raw_sql(
        "insert into user_image_library (user_id, size) select id, size from \"user\", (values (1), (2)) sizes (size);
         insert into user_image_upload (image_id, processing_result, kind) select id, true, 1 from user_image_library;",
    )
    .execute(&api.db)
    .await?;
    let found = own().await;
    // One of theirs, and not the profile picture
    assert_eq!(found["images"].as_array().map(Vec::len), Some(1));
    assert_eq!(found["images"][0]["image"]["lib"], json!("User"));
    assert_eq!(found["images"][0]["image"]["kind"], json!("gif"));

    let ask = json!({ "background": false, "name": "dog.png" });
    let address = agent.ok(Method::POST, "/image/upload", ask.clone()).await;
    let address = address["uploadUrl"].as_str().unwrap().to_owned();
    let (_, ticket) = address.split_once("?ticket=").unwrap();
    let put = |ticket: &str| {
        let path = format!("/v1/agent/image/upload?ticket={ticket}");
        answer(api.request(Method::PUT, &path).body("x"))
    };
    // The ticket is no token
    let as_token = api
        .request(Method::GET, "/v1/agent/jig")
        .bearer_auth(ticket);
    assert_eq!(answer(as_token).await.0, StatusCode::UNAUTHORIZED);

    sqlx::raw_sql(
        "insert into user_image_library (user_id) select id from \"user\", generate_series(1, 200)",
    )
    .execute(&api.db)
    .await?;
    let (status, said) = agent.refused(Method::POST, "/image/upload", ask).await;
    assert_eq!(status, 429, "{said}");
    assert_eq!(put(ticket).await.0, StatusCode::TOO_MANY_REQUESTS);
    for wrong in [&agent.token, "x"] {
        assert_eq!(put(wrong).await.0, StatusCode::UNAUTHORIZED);
    }

    // The person removes the app: the address stops too
    sqlx::query("delete from connected_app")
        .execute(&api.db)
        .await?;
    assert_eq!(put(ticket).await.0, StatusCode::UNAUTHORIZED);
    Ok(())
}

#[sqlx::test]
async fn an_app_uploads_sound_files(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let api = Api::start(&[Fixture::User], pool_opts, conn_opts).await;
    let agent = api.connect().await;
    let ticket_for = |kind: &'static str| {
        let ask = json!({ "background": false, "name": "dog.png" });
        let agent = &agent;
        async move {
            let path = format!("/{kind}/upload");
            let address = agent.ok(Method::POST, &path, ask).await;
            let address = address["uploadUrl"].as_str().unwrap().to_owned();
            assert!(address.contains(&format!("/v1/agent{path}?ticket=")));
            address.split_once("?ticket=").unwrap().1.to_owned()
        }
    };
    let ticket = ticket_for("audio").await;
    let put = |kind: &str, ticket: &str, file: &'static str| {
        let path = format!("/v1/agent/{kind}/upload?ticket={ticket}");
        answer(api.request(Method::PUT, &path).body(file))
    };
    let (status, said) = put("audio", &ticket, "RIFF").await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY, "{said}");
    assert!(said["message"].as_str().unwrap().contains("MP3"), "{said}");
    // A ticket is good for one kind of file
    let for_pictures = ticket_for("image").await;
    for (kind, wrong) in [
        ("audio", for_pictures.as_str()),
        ("image", &ticket),
        ("audio", &agent.token),
        ("audio", "x"),
    ] {
        let (status, _) = put(kind, wrong, "ID3").await;
        assert_eq!(status, StatusCode::UNAUTHORIZED, "{kind}");
    }

    sqlx::raw_sql(
        "with made as (insert into user_audio_library (created_at) select now() from generate_series(1, 200) returning id)
         insert into agent_audio (audio_id, user_id) select id, (select user_id from connected_app) from made",
    )
    .execute(&api.db)
    .await?;
    let (status, said) = agent
        .refused(Method::POST, "/audio/upload", Value::Null)
        .await;
    assert_eq!(status, 429, "{said}");
    assert_eq!(
        put("audio", &ticket, "ID3").await.0,
        StatusCode::TOO_MANY_REQUESTS
    );
    assert!(said.contains("200 sound files"), "{said}");
    set(&api.db, LimitName::AppSoundsPerDay, 201).await?;
    ticket_for("audio").await;
    set(&api.db, LimitName::AppSoundsPerDay, 200).await?;
    // The next day
    sqlx::query("update agent_audio set created_at = now() - interval '25 hours'")
        .execute(&api.db)
        .await?;
    ticket_for("audio").await;

    // The person removes the app: the address stops too
    sqlx::query("delete from connected_app")
        .execute(&api.db)
        .await?;
    assert_eq!(
        put("audio", &ticket, "ID3").await.0,
        StatusCode::UNAUTHORIZED
    );
    // A person with recordings can still be deleted
    sqlx::query("delete from \"user\"").execute(&api.db).await?;
    Ok(())
}

/// An app gets the source of an activity only through a JIG that is the person's own.
#[sqlx::test]
async fn an_app_reads_the_source_of_an_activity(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let fixtures = [Fixture::User, Fixture::MetaKinds, Fixture::Jig];
    let api = Api::start(&fixtures, pool_opts, conn_opts).await;
    let agent = api.connect().await;
    let modules = format!("/jig/{JIG}/module");
    let new = json!({ "body": html(None) });
    let jig = agent.ok(Method::POST, &modules, new).await;
    let index = kinds(&jig)
        .iter()
        .position(|kind| kind == "HtmlPackage")
        .unwrap();
    let source = format!("{modules}/{}/source", module(&jig, index).0);

    let found = agent.ok(Method::GET, &source, Value::Null).await;
    let nothing = json!({ "source": null, "files": [], "isOwn": false, "upload": null });
    assert_eq!(found, nothing);
    // An activity of another type has no source
    let cover = format!("{modules}/{}/source", module(&jig, 0).0);
    let refused = agent.refused(Method::GET, &cover, Value::Null).await;
    assert_eq!(refused.0, 404);

    sqlx::query(
        r#"
with package as (
    insert into html_package (author_id, name, files, total_bytes, status, kind)
    values ($1::uuid, 'Maze', '[{"path": "PROMPT.md", "size": 3}]', 3, 2, 1) returning id
)
insert into html_package_source (jig_id, stable_module_id, source_id)
select $2::uuid, m.stable_id, package.id from jig_data_module m, package where m.id = $3::uuid
"#,
    )
    .bind(USER)
    .bind(JIG)
    .bind(module(&jig, index).0)
    .execute(&api.db)
    .await?;
    let found = agent.ok(Method::GET, &source, Value::Null).await;
    assert_eq!(found["source"]["name"], json!("Maze"));
    assert_eq!(found["files"][0]["path"], json!("PROMPT.md"));
    assert_eq!(found["isOwn"], json!(true));

    // One that an admin switched off, and one that another person uploaded
    sqlx::query("update html_package set status = 5")
        .execute(&api.db)
        .await?;
    let found = agent.ok(Method::GET, &source, Value::Null).await;
    assert_eq!(found["source"]["isDisabled"], json!(true));
    assert_eq!(found["files"], json!([]));
    sqlx::query("update html_package set status = 2, author_id = null")
        .execute(&api.db)
        .await?;
    let found = agent.ok(Method::GET, &source, Value::Null).await;
    assert_eq!(found["isOwn"], json!(false));

    // This user is an admin, who gets any source in the editor. Their app doesn't.
    let zip = json!({ "name": "x", "zipSize": 1 });
    let text = json!({ "name": "x", "files": [{ "path": "a.md", "text": "x" }] });
    let requests = [
        (Method::GET, source.clone(), Value::Null),
        (
            Method::GET,
            format!("{source}/file?path=PROMPT.md"),
            Value::Null,
        ),
        (Method::GET, format!("{source}/download"), Value::Null),
        (Method::POST, source.clone(), zip),
        (Method::POST, format!("{source}/text"), text),
        (Method::POST, format!("{source}/check"), json!({})),
    ];
    // Without the storage, the person's own get further than this
    for (method, path, body) in requests.iter().skip(1).cloned() {
        let (status, _) = agent.send(method, &path, body).await;
        assert_eq!(status, StatusCode::NOT_IMPLEMENTED, "{path}");
    }
    sqlx::query("update jig set author_id = null")
        .execute(&api.db)
        .await?;
    for (method, path, body) in requests {
        let (status, _) = agent.refused(method, &path, body).await;
        assert_eq!(status, 404, "{path}");
    }
    Ok(())
}

#[sqlx::test]
async fn hidden_ai_apps_wait_and_hidden_activities_are_refused(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let api = Api::start(&[Fixture::MetaKinds, Fixture::User], pool_opts, conn_opts).await;
    let agent = api.connect().await;
    let hide = |item: &'static str, is_visible: bool| {
        sqlx::query(
            "insert into site_visibility values ($1, $2) on conflict (item) do update set is_visible = $2",
        )
        .bind(item)
        .bind(is_visible)
        .execute(&api.db)
    };
    hide("feature/ai-apps", false).await?;
    // The user of the fixture is an admin, who keeps everything
    agent.ok(Method::GET, "/jig", Value::Null).await;
    sqlx::query("update user_scope set scope = 8")
        .execute(&api.db)
        .await?;
    let (status, why) = agent.refused(Method::GET, "/jig", Value::Null).await;
    assert_eq!((status, why.contains("right now")), (400, true), "{why}");
    let ask = Api::ask(&api.register().await);
    for path in ["request", "approve"] {
        let path = format!("/v1/connected-app/{path}");
        let (status, _) = answer(api.post(&path).login().json(&ask)).await;
        assert_eq!(status, StatusCode::BAD_REQUEST);
    }
    assert_eq!(api.apps().await.len(), 1);

    // It goes on by itself
    hide("feature/ai-apps", true).await?;
    let jig = agent.ok(Method::POST, "/jig", json!({})).await;
    let modules = format!("/jig/{}/module", jig["id"].as_str().unwrap());
    let cover = json!({ "body": { "cover": { "content": null } } });
    agent.ok(Method::POST, &modules, cover).await;
    hide("module/video", false).await?;
    let video = json!({ "body": { "video": { "content": null } } });
    let (status, why) = agent.refused(Method::POST, &modules, video.clone()).await;
    assert_eq!((status, why.contains("available")), (400, true), "{why}");
    hide("module/video", true).await?;
    agent.ok(Method::POST, &modules, video).await;
    Ok(())
}
