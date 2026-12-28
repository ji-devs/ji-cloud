//! Custom Activities: the check at the service layer (files in memory, a scripted test browser and
//! chat model), plus the HTTP checks that work without storage or API keys.

use http::StatusCode;
use ji_cloud_api::{
    db::html_package::{
        self as db,
        source::{self, Activity, Place},
        Package, PackageKind,
    },
    error::HtmlPackage as Error,
    service::{
        claude_tools::{ChatError, ChatModel, ChatRequest, ChatResponse},
        html_package::{
            self as service,
            browser::{BrowserFile, BrowserReport, TestBrowser},
            review::Reviewers,
            Checker,
        },
        storage::{Bucket, FileStore},
    },
};
use serde_json::{json, Value};
use shared::domain::{
    html_package::{
        HtmlPackageCreateRequest, HtmlPackageFile, HtmlPackageId, HtmlPackageStatus as Status,
    },
    jig::JigId,
    module::StableModuleId,
    user::UserId,
};
use sqlx::{
    postgres::{PgConnectOptions, PgPoolOptions},
    PgPool,
};
use std::{collections::BTreeMap, sync::Mutex, time::Duration};

use crate::{
    fixture::Fixture,
    helpers::{initialize_server_and_get_db, LoginExt},
};

const USER: &str = "1f241e1b-b537-493f-a230-075cb16315be";

fn user() -> UserId {
    UserId(USER.parse().unwrap())
}

#[derive(Default)]
struct MemoryStore(Mutex<BTreeMap<String, Vec<u8>>>);

impl MemoryStore {
    fn put_text(&self, key: String, text: &str) {
        self.0.lock().unwrap().insert(key, text.as_bytes().to_vec());
    }

    fn text(&self, key: &str) -> Option<String> {
        let bytes = self.0.lock().unwrap().get(key).cloned()?;
        Some(String::from_utf8(bytes).unwrap())
    }

    fn folders(&self) -> Vec<String> {
        let files = self.0.lock().unwrap();
        let mut folders: Vec<_> = files
            .keys()
            .map(|key| key.split('/').next().unwrap().to_owned())
            .collect();
        folders.dedup();
        folders
    }
}

impl FileStore for MemoryStore {
    async fn get(&self, bucket: Bucket, key: &str) -> anyhow::Result<Vec<u8>> {
        // Library pictures are the only thing that a check reads elsewhere
        assert_eq!(bucket == Bucket::Media, key.starts_with("media/"));
        let file = self.0.lock().unwrap().get(key).cloned();
        file.ok_or_else(|| anyhow::anyhow!("no file {key}"))
    }

    async fn put(
        &self,
        bucket: Bucket,
        key: &str,
        bytes: Vec<u8>,
        _content_type: &str,
    ) -> anyhow::Result<()> {
        assert_eq!(bucket, Bucket::HtmlPackages);
        self.0.lock().unwrap().insert(key.to_owned(), bytes);
        Ok(())
    }

    async fn delete(&self, _bucket: Bucket, key: &str) -> anyhow::Result<()> {
        self.0.lock().unwrap().remove(key);
        Ok(())
    }

    async fn presign_put(
        &self,
        _bucket: Bucket,
        key: &str,
        size: u64,
        _expires: Duration,
    ) -> anyhow::Result<String> {
        Ok(format!("memory://{key}?size={size}"))
    }

    async fn presign_get(
        &self,
        _bucket: Bucket,
        key: &str,
        _expires: Duration,
        _content_disposition: Option<String>,
    ) -> anyhow::Result<String> {
        Ok(format!("memory://{key}"))
    }
}

/// Gives the same report each time; `None` is a browser that is out of order.
struct FakeBrowser(Option<BrowserReport>);

impl TestBrowser for FakeBrowser {
    async fn open(&self, files: &[BrowserFile], play: bool) -> anyhow::Result<BrowserReport> {
        assert!(files.iter().all(|file| file.url.contains("//checked/")));
        // A source is never opened as a page
        assert!(play || files.iter().all(|file| !file.path.ends_with(".html")));
        self.0.clone().ok_or_else(|| anyhow::anyhow!("no browser"))
    }
}

fn working_browser() -> FakeBrowser {
    FakeBrowser(Some(BrowserReport {
        screenshots: vec!["c2hvdA==".to_owned()],
        sheets: vec!["c2hlZXQ=".to_owned()],
        ..BrowserReport::default()
    }))
}

/// Gives the same answer each time and keeps the requests.
struct FakeChat {
    model: &'static str,
    answer: String,
    requests: Mutex<Vec<ChatRequest>>,
}

impl FakeChat {
    fn count(&self) -> usize {
        self.requests.lock().unwrap().len()
    }

    fn last(&self) -> String {
        let requests = self.requests.lock().unwrap();
        let request = requests.last().unwrap();
        format!("{}\n{}", request.system, json!(request.messages))
    }
}

impl ChatModel for FakeChat {
    fn model(&self) -> &str {
        self.model
    }

    async fn send(&self, request: &ChatRequest) -> Result<ChatResponse, ChatError> {
        self.requests.lock().unwrap().push(request.clone());
        Ok(ChatResponse {
            content: json!([{ "type": "text", "text": self.answer }]),
            stop_reason: "end_turn".into(),
            input_tokens: 1_000,
            output_tokens: 100,
        })
    }
}

fn reviewers(verdict: Value) -> Reviewers<FakeChat> {
    let chat = |model, answer: String| FakeChat {
        model,
        answer,
        requests: Mutex::default(),
    };
    let reading = json!({ "notes": "A maze", "findings": ["cat.png: a cat"] });
    Reviewers {
        reader: chat("claude-haiku-5-5", reading.to_string()),
        judge: chat("claude-sonnet-5-5", verdict.to_string()),
    }
}

fn approves() -> Reviewers<FakeChat> {
    reviewers(json!({ "approve": true, "summary": "A maze.", "reasons": ["ignored"] }))
}

/// Make a package, put its files where the browser would, and ask for its check.
async fn upload(pool: &PgPool, store: &MemoryStore, files: &[(&str, &str)]) -> HtmlPackageId {
    upload_for(pool, store, None, files).await
}

/// The same for the source of an activity.
async fn upload_for(
    pool: &PgPool,
    store: &MemoryStore,
    source_of: Option<Activity>,
    files: &[(&str, &str)],
) -> HtmlPackageId {
    let request = HtmlPackageCreateRequest {
        name: "Maze".to_owned(),
        files: files
            .iter()
            .map(|(path, text)| HtmlPackageFile {
                path: (*path).to_owned(),
                size: text.len() as u64,
            })
            .collect(),
        zip_size: None,
    };
    let created = service::create(pool, store, user(), false, source_of, request)
        .await
        .unwrap();
    for (upload, (path, text)) in created.uploads.iter().zip(files) {
        assert_eq!(upload.path, *path);
        let key = upload.url.strip_prefix("memory://").unwrap();
        let (key, size) = key.split_once("?size=").unwrap();
        assert_eq!(size, text.len().to_string());
        store.put_text(key.to_owned(), text);
    }
    assert!(service::request_check(pool, created.id).await.unwrap());
    // Asking twice starts nothing
    assert!(!service::request_check(pool, created.id).await.unwrap());
    created.id
}

async fn run(
    pool: &PgPool,
    store: &MemoryStore,
    browser: &FakeBrowser,
    reviewers: &Reviewers<FakeChat>,
    id: HtmlPackageId,
) -> Result<(), Error> {
    let checker = Checker {
        db: pool,
        store,
        browser,
        reviewers,
    };
    let kind = package(pool, id).await.kind;
    checker.run(id, kind).await
}

async fn package(pool: &PgPool, id: HtmlPackageId) -> Package {
    db::get(pool, id).await.unwrap().unwrap()
}

const MAZE: &[(&str, &str)] = &[
    ("index.html", "<script src=\"js/a.js\"></script>"),
    ("js/a.js", "draw()"),
];

#[sqlx::test]
async fn a_good_package_goes_live(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (_app, pool) =
        initialize_server_and_get_db(&[Fixture::User], &[], pool_opts, conn_opts).await;
    let store = MemoryStore::default();
    let reviewers = approves();
    let id = upload(&pool, &store, MAZE).await;
    run(&pool, &store, &working_browser(), &reviewers, id)
        .await
        .unwrap();

    let found = package(&pool, id).await;
    assert_eq!(found.status, Status::Approved);
    assert_eq!(found.report.summary, "A maze.");
    assert_eq!(found.report.reasons, Vec::<String>::new());
    assert_eq!(found.report.findings, ["cat.png: a cat"]);
    let live = format!("live/{}/js/a.js", id.0);
    assert_eq!(store.text(&live).as_deref(), Some("draw()"));

    // The judge saw the code itself, and the default prompt
    let asked = reviewers.judge.last();
    assert!(asked.contains("draw()") && asked.contains("Jewish schools"));
    let (listed, pages) = db::list(&pool, Some(Status::Approved), 0).await?;
    assert_eq!((listed.len(), pages), (1, 1));
    // One look at the pictures (150) and one decision (3,000)
    assert_eq!(listed[0].cost_micro_usd, 3_150);
    assert_eq!(listed[0].file_count, 2);

    // Nothing more happens to it, whoever asks
    assert!(!service::request_check(&pool, id).await.unwrap());
    run(&pool, &store, &working_browser(), &reviewers, id)
        .await
        .unwrap();
    assert_eq!(reviewers.judge.count(), 1);

    // An admin switches it off and on
    let is_live = |store: &MemoryStore| store.text(&live).is_some();
    service::set_disabled(&pool, &store, id, true)
        .await
        .unwrap();
    assert!(!is_live(&store));
    assert_eq!(package(&pool, id).await.status, Status::Disabled);
    service::set_disabled(&pool, &store, id, false)
        .await
        .unwrap();
    assert!(is_live(&store));
    assert_eq!(package(&pool, id).await.status, Status::Approved);
    Ok(())
}

#[sqlx::test]
async fn files_changed_after_the_check_started_are_not_used(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (_app, pool) =
        initialize_server_and_get_db(&[Fixture::User], &[], pool_opts, conn_opts).await;
    let store = MemoryStore::default();
    let id = upload(&pool, &store, MAZE).await;
    // The first try fails after it copied the files
    let failed = run(&pool, &store, &FakeBrowser(None), &approves(), id).await;
    assert!(matches!(failed, Err(Error::InternalServerError(_))));
    assert_eq!(package(&pool, id).await.status, Status::Checking);
    store.put_text(format!("uploads/{}/js/a.js", id.0), "evil()");
    run(&pool, &store, &working_browser(), &approves(), id)
        .await
        .unwrap();
    assert_eq!(package(&pool, id).await.status, Status::Approved);
    let live = store.text(&format!("live/{}/js/a.js", id.0));
    assert_eq!(live.as_deref(), Some("draw()"));
    Ok(())
}

#[sqlx::test]
async fn rejections_say_why_and_never_go_live(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (_app, pool) =
        initialize_server_and_get_db(&[Fixture::User], &[], pool_opts, conn_opts).await;
    let store = MemoryStore::default();

    // A fixed rule, before the browser or the AI
    let models = approves();
    let rtc = [("index.html", "<script>new RTCPeerConnection()</script>")];
    let id = upload(&pool, &store, &rtc).await;
    run(&pool, &store, &FakeBrowser(None), &models, id)
        .await
        .unwrap();
    let found = package(&pool, id).await;
    assert_eq!(found.status, Status::Rejected);
    assert!(found.report.reasons[0].contains("WebRTC"));
    assert_eq!(models.judge.count() + models.reader.count(), 0);

    // The test browser saw it reach for the internet
    let id = upload(&pool, &store, MAZE).await;
    let browser = FakeBrowser(Some(BrowserReport {
        blocked: vec!["https://spy.test".to_owned()],
        ..BrowserReport::default()
    }));
    run(&pool, &store, &browser, &models, id).await.unwrap();
    let found = package(&pool, id).await;
    assert_eq!(found.status, Status::Rejected);
    assert!(found.report.reasons[0].contains("https://spy.test"));
    assert_eq!(models.judge.count(), 0);

    // The AI, without giving a reason
    let id = upload(&pool, &store, MAZE).await;
    let no = reviewers(json!({ "approve": false }));
    run(&pool, &store, &working_browser(), &no, id)
        .await
        .unwrap();
    let found = package(&pool, id).await;
    assert_eq!(found.status, Status::Rejected);
    assert_eq!(found.report.reasons.len(), 1);
    assert_eq!(store.folders(), ["checked", "uploads"]);

    let refused = service::set_disabled(&pool, &store, id, false).await;
    assert!(matches!(refused, Err(Error::Conflict(_))));

    // With another prompt an admin can have it checked again
    db::save_prompt(&pool, "Only cats.", user()).await?;
    service::request_recheck(&pool, &store, id).await.unwrap();
    let yes = approves();
    run(&pool, &store, &working_browser(), &yes, id)
        .await
        .unwrap();
    assert_eq!(package(&pool, id).await.status, Status::Approved);
    let asked = yes.judge.last();
    assert!(asked.contains("Only cats.") && !asked.contains("Jewish schools"));
    let again = service::request_recheck(&pool, &store, id).await;
    assert!(matches!(again, Err(Error::Conflict(_))));
    Ok(())
}

#[sqlx::test]
async fn no_clear_answer_is_never_a_yes(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (_app, pool) =
        initialize_server_and_get_db(&[Fixture::User], &[], pool_opts, conn_opts).await;
    let store = MemoryStore::default();
    let id = upload(&pool, &store, MAZE).await;
    let unclear = reviewers(json!({ "summary": "Looks fine" }));
    for _ in 0..2 {
        let failed = run(&pool, &store, &working_browser(), &unclear, id).await;
        assert!(failed.is_err());
        assert_eq!(package(&pool, id).await.status, Status::Checking);
    }
    run(&pool, &store, &working_browser(), &unclear, id)
        .await
        .unwrap();
    assert_eq!(package(&pool, id).await.status, Status::Failed);
    assert_eq!(unclear.judge.count(), 6);
    assert!(!store.folders().contains(&"live".to_owned()));
    // Which its uploader can have tried again
    assert!(service::request_check(&pool, id).await.unwrap());

    // One check at a time
    assert!(matches!(
        db::claim(&pool, id, PackageKind::Activity).await?,
        db::Claim::Taken { .. }
    ));
    let busy = run(&pool, &store, &working_browser(), &unclear, id).await;
    assert!(matches!(busy, Err(Error::Busy)));

    // But not for ever: here every check dies without a word
    for _ in 0..3 {
        sqlx::query("update html_package set running_until = null")
            .execute(&pool)
            .await?;
        let _ = run(&pool, &store, &working_browser(), &unclear, id).await;
    }
    assert_eq!(package(&pool, id).await.status, Status::Failed);
    let refused = service::request_check(&pool, id).await;
    assert!(matches!(refused, Err(Error::Conflict(_))));
    Ok(())
}

/// A check that broke off after it put files in `live/`, followed by one that says no.
#[sqlx::test]
async fn nothing_stays_live_without_a_yes(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (_app, pool) =
        initialize_server_and_get_db(&[Fixture::User], &[], pool_opts, conn_opts).await;
    let store = MemoryStore::default();
    let id = upload(&pool, &store, MAZE).await;
    store.put_text(format!("live/{}/index.html", id.0), "<p>half");
    let no = reviewers(json!({ "approve": false }));
    run(&pool, &store, &working_browser(), &no, id)
        .await
        .unwrap();
    assert_eq!(package(&pool, id).await.status, Status::Rejected);
    assert_eq!(store.folders(), ["checked", "uploads"]);

    // A picture that nobody could look at
    let id = upload(&pool, &store, MAZE).await;
    let browser = FakeBrowser(Some(BrowserReport {
        unseen: vec!["huge.png".to_owned()],
        ..BrowserReport::default()
    }));
    run(&pool, &store, &browser, &approves(), id).await.unwrap();
    let found = package(&pool, id).await;
    assert_eq!(found.status, Status::Rejected);
    assert!(found.report.reasons[0].contains("huge.png"));
    Ok(())
}

#[sqlx::test]
async fn long_code_is_read_in_parts(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (_app, pool) =
        initialize_server_and_get_db(&[Fixture::User], &[], pool_opts, conn_opts).await;
    let store = MemoryStore::default();
    let code = format!("{0}navigator.sendBeacon();{0}", "draw();".repeat(35_000));
    let files = [("index.html", "<p>hi"), ("a.js", code.as_str())];
    let id = upload(&pool, &store, &files).await;
    let models = approves();
    run(&pool, &store, &working_browser(), &models, id)
        .await
        .unwrap();
    assert_eq!(package(&pool, id).await.status, Status::Approved);
    // Three or four parts and the pictures
    assert!(models.reader.count() >= 4);
    let asked = models.judge.last();
    assert!(asked.contains("A maze") && !asked.contains(&"draw();".repeat(32)));
    // Except around telling words
    assert!(asked.contains("sendBeacon"));
    Ok(())
}

#[sqlx::test]
async fn bad_lists_and_too_many_uploads_are_refused(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (_app, pool) =
        initialize_server_and_get_db(&[Fixture::User], &[], pool_opts, conn_opts).await;
    let store = MemoryStore::default();
    let request = |path: &str| HtmlPackageCreateRequest {
        name: "x".to_owned(),
        files: vec![HtmlPackageFile {
            path: path.to_owned(),
            size: 1,
        }],
        zip_size: None,
    };
    let bad = service::create(&pool, &store, user(), true, None, request("a.html")).await;
    assert!(matches!(bad, Err(Error::BadRequest(message)) if message.contains("index.html")));
    let upload =
        |is_admin| service::create(&pool, &store, user(), is_admin, None, request("index.html"));

    // The number has no limit until an admin sets one
    let mut limits = db::limits(&pool).await?;
    assert_eq!(limits.max_uploads, None);
    for _ in 0..31 {
        assert!(upload(false).await.is_ok());
    }
    limits.max_uploads = Some(32);
    db::save_limits(&pool, &limits).await?;
    let made = upload(false).await.unwrap();
    let refused = upload(false).await;
    assert!(matches!(refused, Err(Error::TooManyRequests(why)) if why.contains("Too many")));
    assert!(upload(true).await.is_ok());

    // What the checks cost has one too, for a person and for everybody
    limits.max_uploads = None;
    db::save_limits(&pool, &limits).await?;
    db::add_cost(&pool, made.id, 5_000_000).await?;
    let refused = upload(false).await;
    assert!(matches!(refused, Err(Error::TooManyRequests(why)) if why.contains("your uploads")));
    limits.max_user_dollars = 6;
    db::save_limits(&pool, &limits).await?;
    assert!(upload(false).await.is_ok());
    limits.max_total_dollars = 5;
    db::save_limits(&pool, &limits).await?;
    let refused = upload(false).await;
    assert!(matches!(refused, Err(Error::TooManyRequests(why)) if why.contains("everybody")));
    Ok(())
}

/// Uploads cost nothing until their check ends, so the budget has to hold for many at once.
#[sqlx::test]
async fn checks_that_wait_count_for_the_budget(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (_app, pool) =
        initialize_server_and_get_db(&[Fixture::User], &[], pool_opts, conn_opts).await;
    let store = MemoryStore::default();
    let mut limits = db::limits(&pool).await?;
    limits.max_user_dollars = 1;
    db::save_limits(&pool, &limits).await?;
    let request = HtmlPackageCreateRequest {
        name: "x".to_owned(),
        files: vec![HtmlPackageFile {
            path: "index.html".to_owned(),
            size: 1,
        }],
        zip_size: None,
    };
    let mut ids = Vec::new();
    for _ in 0..12 {
        let made = service::create(&pool, &store, user(), false, None, request.clone()).await;
        ids.push(made.unwrap().id);
    }
    // Uploaded before today, and checked only now
    sqlx::query("update html_package set created_at = now() - interval '3 days'")
        .execute(&pool)
        .await?;
    sqlx::query("delete from user_scope").execute(&pool).await?;
    for id in &ids[..10] {
        assert!(service::request_check(&pool, *id).await.unwrap());
    }
    let refused = service::request_check(&pool, ids[10]).await;
    assert!(matches!(refused, Err(Error::TooManyRequests(_))));
    assert_eq!(package(&pool, ids[10]).await.status, Status::Uploading);

    // An admin has no budget
    sqlx::query("insert into user_scope (user_id, scope) values ($1, 1)")
        .bind(user().0)
        .execute(&pool)
        .await?;
    assert!(service::request_check(&pool, ids[10]).await.unwrap());
    Ok(())
}

#[sqlx::test]
async fn routes(pool_opts: PgPoolOptions, conn_opts: PgConnectOptions) -> anyhow::Result<()> {
    let (app, pool) =
        initialize_server_and_get_db(&[Fixture::User], &[], pool_opts, conn_opts).await;
    let handle = app.handle();
    let port = app.port();
    let _join_handle = tokio::spawn(app.run_until_stopped());
    let client = reqwest::Client::new();
    let url = |path: &str| format!("http://0.0.0.0:{port}/v1/{path}");

    let id = upload(&pool, &MemoryStore::default(), MAZE).await;
    let get = format!("html-package/{}", id.0);
    let resp = client.get(url(&get)).send().await?;
    assert_eq!(resp.status(), StatusCode::UNAUTHORIZED);
    let resp = client.get(url(&get)).login().send().await?;
    assert_eq!(resp.status(), StatusCode::OK);
    let body: Value = resp.json().await?;
    assert_eq!(
        body,
        json!({ "id": id, "name": "Maze", "status": "checking", "reasons": [] })
    );

    // Without storage and keys
    let new = json!({ "name": "x", "files": [] });
    let resp = client
        .post(url("html-package"))
        .login()
        .json(&new)
        .send()
        .await?;
    assert_eq!(resp.status(), StatusCode::NOT_IMPLEMENTED);
    let resp = client.post(url(&format!("{get}/run"))).send().await?;
    assert_eq!(resp.status(), StatusCode::NOT_IMPLEMENTED);

    let resp = client
        .get(url("admin/html-package?status=checking"))
        .login()
        .send()
        .await?
        .error_for_status()?;
    let body: Value = resp.json().await?;
    assert_eq!(body["packages"][0]["name"], "Maze");
    let resp = client.get(url("admin/html-package")).send().await?;
    assert_eq!(resp.status(), StatusCode::UNAUTHORIZED);

    let prompt = url("admin/html-package-prompt");
    let body: Value = client.get(&prompt).login().send().await?.json().await?;
    assert_eq!(body["text"], body["defaultText"]);
    let put = |text: &str| {
        client
            .put(&prompt)
            .login()
            .json(&json!({ "text": text }))
            .send()
    };
    assert_eq!(put(" ").await?.status(), StatusCode::BAD_REQUEST);
    let body: Value = put("Only cats.").await?.json().await?;
    assert_eq!(body["text"], "Only cats.");
    assert_eq!(body["versions"].as_array().unwrap().len(), 1);

    let limits = url("admin/html-package-limits");
    let resp = client.get(&limits).send().await?;
    assert_eq!(resp.status(), StatusCode::UNAUTHORIZED);
    let body: Value = client.get(&limits).login().send().await?.json().await?;
    let standard = json!({ "maxUploads": null, "maxUserDollars": 5, "maxTotalDollars": 50 });
    assert_eq!(body["limits"], standard);
    let put = |body: Value| client.put(&limits).login().json(&body).send();
    let changed = json!({ "maxUploads": 40, "maxUserDollars": 0, "maxTotalDollars": 10_000 });
    let body: Value = put(changed.clone()).await?.json().await?;
    assert_eq!(body["limits"], changed);
    let too_high = json!({ "maxUploads": null, "maxUserDollars": 5, "maxTotalDollars": 10_001 });
    assert_eq!(put(too_high).await?.status(), StatusCode::BAD_REQUEST);

    handle.stop(true).await;
    Ok(())
}

fn zip(files: &[(&str, &str)]) -> Vec<u8> {
    use std::io::Write;
    let mut zip = zip::ZipWriter::new(std::io::Cursor::new(Vec::new()));
    for (path, text) in files {
        zip.start_file(*path, zip::write::SimpleFileOptions::default())
            .unwrap();
        zip.write_all(text.as_bytes()).unwrap();
    }
    zip.finish().unwrap().into_inner()
}

fn zip_request(size: u64) -> HtmlPackageCreateRequest {
    HtmlPackageCreateRequest {
        name: " Maze ".to_owned(),
        files: Vec::new(),
        zip_size: Some(size),
    }
}

/// Make a package whose folder comes as a zip, and ask for its check.
async fn upload_zip(pool: &PgPool, store: &MemoryStore, files: &[(&str, &str)]) -> HtmlPackageId {
    let bytes = zip(files);
    let request = zip_request(bytes.len() as u64);
    let created = service::create(pool, store, user(), false, None, request)
        .await
        .unwrap();
    let (id, url) = (created.id, &created.uploads[0].url);
    assert!(service::is_zip_missing(store, &package(pool, id).await).await);
    let key = url.strip_prefix("memory://").unwrap();
    let (key, size) = key.split_once("?size=").unwrap();
    assert_eq!(size, bytes.len().to_string());
    store.0.lock().unwrap().insert(key.to_owned(), bytes);
    assert!(!service::is_zip_missing(store, &package(pool, id).await).await);
    assert!(service::request_check(pool, id).await.unwrap());
    id
}

#[sqlx::test]
async fn a_zip_is_unpacked_once_and_goes_live(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (_app, pool) =
        initialize_server_and_get_db(&[Fixture::User], &[], pool_opts, conn_opts).await;
    let store = MemoryStore::default();
    let id = upload_zip(&pool, &store, MAZE).await;
    // The first try fails after it unpacked the zip
    let failed = run(&pool, &store, &FakeBrowser(None), &approves(), id).await;
    assert!(matches!(failed, Err(Error::InternalServerError(_))));
    let found = package(&pool, id).await;
    assert_eq!((found.name.as_str(), found.files.len()), ("Maze", 2));
    let zip_key = format!("uploads/{}/package.zip", id.0);
    let evil = zip(&[("index.html", "evil"), ("js/a.js", "evil()")]);
    store.0.lock().unwrap().insert(zip_key, evil);
    run(&pool, &store, &working_browser(), &approves(), id)
        .await
        .unwrap();
    assert_eq!(package(&pool, id).await.status, Status::Approved);
    let live = store.text(&format!("live/{}/js/a.js", id.0));
    assert_eq!(live.as_deref(), Some("draw()"));
    let is_zip_live = store.folders().contains(&"live".to_owned())
        && store
            .0
            .lock()
            .unwrap()
            .contains_key(&format!("live/{}/package.zip", id.0));
    assert!(!is_zip_live);
    Ok(())
}

#[sqlx::test]
async fn a_bad_zip_is_rejected_without_the_ai(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (_app, pool) =
        initialize_server_and_get_db(&[Fixture::User], &[], pool_opts, conn_opts).await;
    let store = MemoryStore::default();
    let models = approves();
    let id = upload_zip(&pool, &store, &[("index.html", "x"), ("../a.js", "x")]).await;
    run(&pool, &store, &FakeBrowser(None), &models, id)
        .await
        .unwrap();
    let found = package(&pool, id).await;
    assert_eq!(found.status, Status::Rejected);
    assert!(found.report.reasons[0].contains("can't be used"));
    assert_eq!(models.judge.count() + models.reader.count(), 0);
    assert_eq!(store.folders(), ["uploads"]);
    assert!(service::request_recheck(&pool, &store, id).await.is_err());

    for size in [0, 50 * 1024 * 1024 + 1] {
        let refused = service::create(&pool, &store, user(), false, None, zip_request(size)).await;
        assert!(matches!(refused, Err(Error::BadRequest(_))));
    }
    Ok(())
}

#[sqlx::test]
async fn files_can_come_as_text(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (_app, pool) =
        initialize_server_and_get_db(&[Fixture::User], &[], pool_opts, conn_opts).await;
    let store = MemoryStore::default();
    let files = |files: &[(&str, &str)]| {
        files
            .iter()
            .map(|(path, text)| ((*path).to_owned(), text.as_bytes().to_vec()))
            .collect()
    };
    let id = service::create_from_files(&pool, &store, user(), None, "Maze", files(MAZE))
        .await
        .unwrap();
    assert!(service::request_check(&pool, id).await.unwrap());
    run(&pool, &store, &working_browser(), &approves(), id)
        .await
        .unwrap();
    assert_eq!(package(&pool, id).await.status, Status::Approved);
    let wrong = files(&[("a.js", "x")]);
    let refused = service::create_from_files(&pool, &store, user(), None, "Maze", wrong).await;
    assert!(matches!(refused, Err(Error::BadRequest(_))));
    Ok(())
}

const PICTURE: &str = "0b0de1f0-0000-4000-8000-000000000001";

/// Put a picture in the library, or among this user's own.
async fn add_picture(pool: &PgPool, store: &MemoryStore, id: &str, owner: Option<&str>) {
    let (library, picture, upload) = if owner.is_some() {
        (
            "user",
            "insert into user_image_library (id, user_id) values ($1::uuid, $2::uuid)",
            "insert into user_image_upload (image_id, processing_result) values ($1::uuid, true)",
        )
    } else {
        (
            "global",
            "insert into image_metadata (id, name, description, is_premium, size, publish_at)
             values ($1::uuid, coalesce($2, ''), '', false, 1, now() - interval '1 day')",
            "insert into image_upload (image_id, processing_result) values ($1::uuid, true)",
        )
    };
    sqlx::query(picture)
        .bind(id)
        .bind(owner)
        .execute(pool)
        .await
        .unwrap();
    sqlx::query(upload).bind(id).execute(pool).await.unwrap();
    store.put_text(format!("media/{library}/{id}/resized.png"), "a picture");
}

#[sqlx::test]
async fn pictures_of_the_library_are_put_in(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (_app, pool) =
        initialize_server_and_get_db(&[Fixture::User], &[], pool_opts, conn_opts).await;
    let store = MemoryStore::default();
    let own = "0b0de1f0-0000-4000-8000-000000000002";
    add_picture(&pool, &store, PICTURE, None).await;
    add_picture(&pool, &store, own, Some(USER)).await;
    let page = format!(r#"<img src="jigzi/Global/{PICTURE}.png"><img src="jigzi/User/{own}.png">"#);
    let id = upload(&pool, &store, &[("index.html", &page)]).await;

    // A check that breaks off after it put them in, and the next one
    let failed = run(&pool, &store, &FakeBrowser(None), &approves(), id).await;
    assert!(failed.is_err());
    assert_eq!(package(&pool, id).await.files.len(), 3);
    run(&pool, &store, &working_browser(), &approves(), id)
        .await
        .unwrap();
    assert_eq!(package(&pool, id).await.status, Status::Approved);
    for path in [format!("Global/{PICTURE}"), format!("User/{own}")] {
        let live = format!("live/{}/jigzi/{path}.png", id.0);
        assert_eq!(store.text(&live).as_deref(), Some("a picture"));
    }
    // The page itself is as it was
    let live = store.text(&format!("live/{}/index.html", id.0));
    assert_eq!(live.as_deref(), Some(page.as_str()));
    Ok(())
}

const JIG: &str = "0cc084bc-7c83-11eb-9f77-e3218dffb008";
const OTHER_JIG: &str = "3a71522a-cd77-11eb-8dc1-af3e35f7c743";

/// Put a Custom Activity in the draft and the live version of a JIG; gives the draft's activity
/// and its module id.
async fn add_activity(pool: &PgPool, jig: &str) -> (Activity, uuid::Uuid) {
    let stable = uuid::Uuid::new_v4();
    let (module,): (uuid::Uuid,) = sqlx::query_as(
        r#"
with new as (
    insert into jig_data_module (stable_id, jig_data_id, index, kind, is_complete, contents)
    select $1, data, 50, $3, true, '{"content": null}'
    from jig, unnest(array [live_id, draft_id]) data where jig.id = $2
    returning id, jig_data_id
)
select new.id from new join jig on jig.draft_id = jig_data_id
"#,
    )
    .bind(stable)
    .bind(jig.parse::<uuid::Uuid>().unwrap())
    .bind(shared::domain::module::ModuleKind::HtmlPackage as i16)
    .fetch_one(pool)
    .await
    .unwrap();
    let place = Place {
        jig: JigId(jig.parse().unwrap()),
        activity: StableModuleId(stable),
    };
    let package = None;
    (Activity { place, package }, module)
}

const SOURCE: &[(&str, &str)] = &[
    ("PROMPT", "Always ask before you change the maze"),
    ("src/a.tsx", "import 'https://cdn.test/x.js'"),
    // A picture isn't looked up: the source never plays
    (
        "src/b.tsx",
        "Global/0b0de1f0-0000-4000-8000-000000000009.png",
    ),
];

#[sqlx::test]
async fn a_source_is_kept_and_never_goes_live(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let fixtures = [Fixture::MetaKinds, Fixture::User, Fixture::Jig];
    let (_app, pool) = initialize_server_and_get_db(&fixtures, &[], pool_opts, conn_opts).await;
    let store = MemoryStore::default();
    let (activity, _) = add_activity(&pool, JIG).await;
    let place = activity.place;

    let first = upload_for(&pool, &store, Some(activity), SOURCE).await;
    assert_eq!(source::get(&pool, place).await?.upload, Some(first));
    // An older version of this API put it there
    store.put_text(format!("live/{}/PROMPT", first.0), "x");
    let models = approves();
    // There is nothing to look at, so no browser is needed.
    run(&pool, &store, &FakeBrowser(None), &models, first)
        .await
        .unwrap();
    let link = source::get(&pool, place).await?;
    assert_eq!((link.source, link.upload), (Some(first), None));
    assert_eq!(store.folders(), ["checked", "source", "uploads"]);
    let asked = models.judge.last();
    assert!(asked.contains("Always ask before") && asked.contains("the sources of activities"));

    // The zip that is downloaded has it all
    let found = package(&pool, first).await;
    let url = service::source_url(&store, &found, Duration::from_secs(1))
        .await
        .unwrap();
    let key = url.strip_prefix("memory://").unwrap();
    let bytes = store.0.lock().unwrap().get(key).cloned().unwrap();
    assert_eq!(zip::ZipArchive::new(std::io::Cursor::new(bytes))?.len(), 3);

    // An app can read a text file of it, and nothing that isn't in the list
    let text = service::source_text(&store, &found, "PROMPT").await;
    assert_eq!(text.unwrap(), SOURCE[0].1);
    for path in ["package.zip", "../PROMPT", "nothing"] {
        let refused = service::source_text(&store, &found, path).await;
        assert!(matches!(refused, Err(Error::BadRequest(_))), "{path}");
    }

    // It isn't checked by the route for activities
    let claimed = db::claim(&pool, first, PackageKind::Activity).await?;
    assert!(matches!(claimed, db::Claim::NothingToDo));

    // One that is refused leaves the one before it
    let second = upload_for(&pool, &store, Some(activity), SOURCE).await;
    let no = reviewers(json!({ "approve": false, "reasons": ["Bad."] }));
    run(&pool, &store, &working_browser(), &no, second)
        .await
        .unwrap();
    let link = source::get(&pool, place).await?;
    assert_eq!((link.source, link.upload), (Some(first), Some(second)));
    assert!(store.text(&format!("source/{}/PROMPT", second.0)).is_none());

    // Giving up an upload doesn't touch another one
    source::remove(&pool, place, Some(first)).await?;
    assert_eq!(source::get(&pool, place).await?.upload, Some(second));

    // An admin switches it off, on, and has it checked again
    service::set_disabled(&pool, &store, first, true)
        .await
        .unwrap();
    let found = package(&pool, first).await;
    let refused = service::source_url(&store, &found, Duration::from_secs(1)).await;
    assert!(matches!(refused, Err(Error::NotFound)));
    let refused = service::source_text(&store, &found, "PROMPT").await;
    assert!(matches!(refused, Err(Error::NotFound)));
    service::set_disabled(&pool, &store, first, false)
        .await
        .unwrap();
    service::request_recheck(&pool, &store, second)
        .await
        .unwrap();
    run(&pool, &store, &working_browser(), &approves(), second)
        .await
        .unwrap();
    assert_eq!(source::get(&pool, place).await?.source, Some(second));

    // The replaced one goes after a day, and only that
    let count = |id: HtmlPackageId| store.text(&format!("source/{}/PROMPT", id.0)).is_some();
    service::delete_unused_sources(&pool, &store).await?;
    assert!(count(first));
    sqlx::query("alter table html_package disable trigger user")
        .execute(&pool)
        .await?;
    sqlx::query("update html_package set updated_at = now() - interval '2 days'")
        .execute(&pool)
        .await?;
    service::delete_unused_sources(&pool, &store).await?;
    assert!(!count(first) && count(second));
    assert!(!store.folders().contains(&"live".to_owned()));
    Ok(())
}

#[sqlx::test]
async fn a_source_with_secrets_or_broken_pictures_is_refused(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let fixtures = [Fixture::MetaKinds, Fixture::User, Fixture::Jig];
    let (_app, pool) = initialize_server_and_get_db(&fixtures, &[], pool_opts, conn_opts).await;
    let store = MemoryStore::default();
    let (activity, _) = add_activity(&pool, JIG).await;
    let models = approves();
    let secret = [("notes.md", "-----BEGIN PRIVATE KEY-----")];
    let id = upload_for(&pool, &store, Some(activity), &secret).await;
    run(&pool, &store, &working_browser(), &models, id)
        .await
        .unwrap();
    assert_eq!(package(&pool, id).await.status, Status::Rejected);
    assert_eq!(models.judge.count(), 0);

    let drawing = [("index.html", "<p>"), ("cat.svg", "<svg")];
    let id = upload_for(&pool, &store, Some(activity), &drawing).await;
    let browser = FakeBrowser(Some(BrowserReport {
        broken_images: vec!["cat.svg".to_owned()],
        ..BrowserReport::default()
    }));
    run(&pool, &store, &browser, &models, id).await.unwrap();
    let found = package(&pool, id).await;
    assert_eq!(found.status, Status::Rejected);
    assert!(found.report.reasons[0].contains("cat.svg"));
    Ok(())
}

#[sqlx::test]
async fn only_who_can_edit_the_jig_gets_its_source(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let fixtures = [Fixture::MetaKinds, Fixture::User, Fixture::Jig];
    let (app, pool) = initialize_server_and_get_db(&fixtures, &[], pool_opts, conn_opts).await;
    let handle = app.handle();
    let port = app.port();
    let _join_handle = tokio::spawn(app.run_until_stopped());
    let client = reqwest::Client::new();
    let store = MemoryStore::default();
    let (activity, module) = add_activity(&pool, JIG).await;
    let (_, other_module) = add_activity(&pool, OTHER_JIG).await;
    let id = upload_for(&pool, &store, Some(activity), SOURCE).await;
    run(&pool, &store, &working_browser(), &approves(), id)
        .await
        .unwrap();
    let url = |jig: &str, module: uuid::Uuid| {
        format!("http://0.0.0.0:{port}/v1/jig/{jig}/module/{module}/source")
    };
    let get = |url: String| client.get(url).login().send();

    let resp = client.get(url(JIG, module)).send().await?;
    assert_eq!(resp.status(), StatusCode::UNAUTHORIZED);
    let body: Value = get(url(JIG, module)).await?.json().await?;
    assert_eq!(body["source"]["fileCount"], 3, "{body}");
    assert_eq!(body["source"]["isOlder"], false);
    assert_eq!(body["upload"], Value::Null);
    // Not through another JIG, and not by its own id
    let wrong = get(url(OTHER_JIG, module)).await?;
    assert_eq!(wrong.status(), StatusCode::NOT_FOUND);
    let package = format!("http://0.0.0.0:{port}/v1/html-package/{}", id.0);
    assert_eq!(get(package).await?.status(), StatusCode::NOT_FOUND);

    // A copy that its editor makes has it too
    let resp = client
        .post(format!("{}/copy", url(OTHER_JIG, other_module)))
        .login()
        .json(&json!({ "fromModuleId": module }))
        .send()
        .await?;
    assert_eq!(resp.status(), StatusCode::NO_CONTENT);
    let body: Value = get(url(OTHER_JIG, other_module)).await?.json().await?;
    assert_eq!(body["source"]["id"], json!(id));

    // Once somebody else is the author, only an admin can edit the JIG.
    let others = "update jig set author_id = '7b96a41c-e406-11eb-8176-efd86dd7f444' where id = $1";
    let jig: uuid::Uuid = JIG.parse()?;
    sqlx::query(others).bind(jig).execute(&pool).await?;
    let scope = |scope: i16| {
        sqlx::query("update user_scope set scope = $1 where user_id = $2")
            .bind(scope)
            .bind(user().0)
            .execute(&pool)
    };
    assert_eq!(get(url(JIG, module)).await?.status(), StatusCode::OK);
    scope(8).await?;
    let refused = get(url(JIG, module)).await?;
    assert_eq!(refused.status(), StatusCode::NOT_FOUND);
    // Neither when the author is gone
    let nobody = "update jig set author_id = null where id = $1";
    sqlx::query(nobody).bind(jig).execute(&pool).await?;
    let refused = get(url(JIG, module)).await?;
    assert_eq!(refused.status(), StatusCode::NOT_FOUND);
    // Its own author can, and can take the source away
    let mine = url(OTHER_JIG, other_module);
    assert_eq!(get(mine.clone()).await?.status(), StatusCode::OK);
    let resp = client
        .delete(&mine)
        .login()
        .json(&json!({ "upload": null }))
        .send()
        .await?;
    assert_eq!(resp.status(), StatusCode::NO_CONTENT);
    let body: Value = get(mine).await?.json().await?;
    assert_eq!(body["source"], Value::Null);

    handle.stop(true).await;
    Ok(())
}

#[sqlx::test]
async fn pictures_that_arent_the_authors_are_refused(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (_app, pool) =
        initialize_server_and_get_db(&[Fixture::User], &[], pool_opts, conn_opts).await;
    let store = MemoryStore::default();
    add_picture(&pool, &store, PICTURE, Some(USER)).await;
    sqlx::query("update user_image_library set user_id = null")
        .execute(&pool)
        .await?;
    add_picture(&pool, &store, "0b0de1f0-0000-4000-8000-000000000003", None).await;
    sqlx::query("update image_metadata set publish_at = null")
        .execute(&pool)
        .await?;
    for name in [
        format!("User/{PICTURE}.png"),
        format!("Global/{PICTURE}.png"),
        "Global/0b0de1f0-0000-4000-8000-000000000003.png".to_owned(),
    ] {
        let models = approves();
        let id = upload(&pool, &store, &[("index.html", &name)]).await;
        run(&pool, &store, &FakeBrowser(None), &models, id)
            .await
            .unwrap();
        let found = package(&pool, id).await;
        assert_eq!(found.status, Status::Rejected);
        assert!(found.report.reasons[0].contains(&name));
        assert_eq!(models.judge.count() + models.reader.count(), 0);
    }
    Ok(())
}

#[sqlx::test]
async fn a_cloned_jig_has_the_sources_only_for_its_editor(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let fixtures = [
        Fixture::MetaKinds,
        Fixture::User,
        Fixture::Jig,
        Fixture::ProPlan,
    ];
    let (app, pool) = initialize_server_and_get_db(&fixtures, &[], pool_opts, conn_opts).await;
    let handle = app.handle();
    let port = app.port();
    let _join_handle = tokio::spawn(app.run_until_stopped());
    let store = MemoryStore::default();
    let (activity, _) = add_activity(&pool, JIG).await;
    let id = upload_for(&pool, &store, Some(activity), SOURCE).await;
    run(&pool, &store, &working_browser(), &approves(), id)
        .await
        .unwrap();
    let clone = || {
        reqwest::Client::new()
            .post(format!("http://0.0.0.0:{port}/v1/jig/{JIG}/clone"))
            .login()
            .send()
    };
    let count = || {
        sqlx::query_scalar::<_, i64>(
            "select count(*) from html_package_source where source_id = $1",
        )
        .bind(id.0)
        .fetch_one(&pool)
    };
    clone().await?.error_for_status()?;
    assert_eq!(count().await?, 2);

    sqlx::query("update user_scope set scope = 8")
        .execute(&pool)
        .await?;
    sqlx::query("update jig set author_id = '7b96a41c-e406-11eb-8176-efd86dd7f444'")
        .execute(&pool)
        .await?;
    clone().await?.error_for_status()?;
    assert_eq!(count().await?, 2);

    handle.stop(true).await;
    Ok(())
}
