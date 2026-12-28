//! "Generate with AI" in the image picker: flow tests at the service layer with a fake Recraft
//! and a scripted Claude, plus the HTTP checks the harness allows (it has no S3 or API keys).

use http::StatusCode;
use ji_cloud_api::{
    error::ImageGenerate as Error,
    service::{
        claude_tools::{ChatError, ChatModel, ChatRequest, ChatResponse},
        gemini::Gemini,
        generated_image::{encode_rgba, GeneratedImage},
        image_dispatch::ImageServices,
        image_generate as service,
        recraft::{RecraftApi, RecraftError, RecraftOp, RecraftOutput, RecraftResult},
    },
};
use serde_json::{json, Value};
use shared::domain::{
    image::{
        generate::{
            ImageGenerateRequest, ImageGenerateResponse, ImageGenerationShape, ImageGenerationStyle,
        },
        ImageSize,
    },
    user::UserId,
};
use sqlx::{
    postgres::{PgConnectOptions, PgPoolOptions},
    PgPool, Row,
};
use std::{collections::VecDeque, sync::Mutex};
use uuid::Uuid;

use crate::{
    fixture::Fixture,
    helpers::{initialize_server_and_get_db, LoginExt},
};

const USER: &str = "1f241e1b-b537-493f-a230-075cb16315be";

fn user() -> UserId {
    UserId(USER.parse().unwrap())
}

/// Answers each request with the next scripted reply (its stop reason and text).
struct ScriptedClaude {
    replies: Mutex<VecDeque<(&'static str, &'static str)>>,
    requests: Mutex<Vec<ChatRequest>>,
}

impl ScriptedClaude {
    fn new(replies: &[(&'static str, &'static str)]) -> Self {
        Self {
            replies: Mutex::new(replies.iter().copied().collect()),
            requests: Mutex::default(),
        }
    }
}

impl ChatModel for ScriptedClaude {
    fn model(&self) -> &str {
        "scripted"
    }

    async fn send(&self, request: &ChatRequest) -> Result<ChatResponse, ChatError> {
        self.requests.lock().unwrap().push(request.clone());
        let (stop_reason, text) = self
            .replies
            .lock()
            .unwrap()
            .pop_front()
            .ok_or(ChatError::Timeout)?;
        Ok(ChatResponse {
            content: json!([{ "type": "text", "text": text }]),
            stop_reason: stop_reason.to_owned(),
            input_tokens: 1,
            output_tokens: 1,
        })
    }
}

#[derive(Default)]
struct FakeRecraft {
    ops: Mutex<Vec<RecraftOp>>,
    fail: bool,
}

impl RecraftApi for FakeRecraft {
    async fn run(
        &self,
        op: &RecraftOp,
        _image_url: Option<&str>,
        _as_url: bool,
    ) -> Result<RecraftOutput, RecraftError> {
        let url = {
            let mut ops = self.ops.lock().unwrap();
            ops.push(op.clone());
            format!("https://recraft.test/{}.png", ops.len())
        };
        if self.fail {
            return Err(RecraftError::Limited);
        }
        Ok(RecraftOutput {
            results: vec![RecraftResult::Url(url)],
            credits: None,
        })
    }

    async fn download(&self, _url: &str) -> Result<GeneratedImage, RecraftError> {
        Ok(encode_rgba(image::RgbaImage::from_pixel(
            64,
            64,
            image::Rgba([9, 9, 9, 0]),
        ))
        .unwrap())
    }
}

fn request(shape: ImageGenerationShape, transparent: bool) -> ImageGenerateRequest {
    ImageGenerateRequest {
        prompt: " לווייתן ".to_owned(),
        style: ImageGenerationStyle::Cartoon,
        shape,
        transparent,
    }
}

async fn generate(
    db: &PgPool,
    recraft: &FakeRecraft,
    claude: &ScriptedClaude,
    req: &ImageGenerateRequest,
) -> Result<ImageGenerateResponse, Error> {
    let amount = service::Amount::editor(db, user()).await?;
    generate_amount(db, recraft, claude, req, amount).await
}

async fn generate_amount(
    db: &PgPool,
    recraft: &FakeRecraft,
    claude: &ScriptedClaude,
    req: &ImageGenerateRequest,
    amount: service::Amount,
) -> Result<ImageGenerateResponse, Error> {
    let services = ImageServices::<Gemini, _> {
        gemini: None,
        recraft: Some(recraft),
    };
    service::generate(db, &services, claude, user(), req, amount).await
}

/// The recorded generations: description, number of options, cost
async fn recorded(db: &PgPool) -> Vec<(String, usize, i64)> {
    sqlx::query("select prompt, options, cost_micro_usd from image_generation order by created_at")
        .fetch_all(db)
        .await
        .unwrap()
        .iter()
        .map(|row| (row.get(0), row.get::<Vec<String>, _>(1).len(), row.get(2)))
        .collect()
}

const SUITABLE: (&str, &str) = ("end_turn", r#"{"suitable": true, "english": "a whale"}"#);

#[sqlx::test]
async fn an_app_gets_one_picture_and_a_daily_limit(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (_app, db) =
        initialize_server_and_get_db(&[Fixture::User], &[], pool_opts, conn_opts).await;
    let (db, req) = (&db, &request(ImageGenerationShape::Square, false));
    let limit = |per_day| service::Amount {
        options: 1,
        per_day: Some(per_day),
        total_cost: None,
    };

    let recraft = FakeRecraft::default();
    let claude = ScriptedClaude::new(&[SUITABLE, ("end_turn", r#"{"unsuitable": []}"#)]);
    let made = generate_amount(db, &recraft, &claude, req, limit(1)).await;
    assert_eq!(made.unwrap().options.len(), 1);

    let claude = ScriptedClaude::new(&[]);
    let err = generate_amount(db, &recraft, &claude, req, limit(1)).await;
    assert!(matches!(err, Err(Error::TooManyRequests(_))));
    assert_eq!(recorded(db).await.len(), 1);
    Ok(())
}

#[sqlx::test]
async fn makes_checked_options(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (_app, db) =
        initialize_server_and_get_db(&[Fixture::User], &[], pool_opts, conn_opts).await;
    let recraft = FakeRecraft::default();
    let claude = ScriptedClaude::new(&[SUITABLE, ("end_turn", r#"{"unsuitable": [2]}"#)]);

    let made = generate(
        &db,
        &recraft,
        &claude,
        &request(ImageGenerationShape::Background, false),
    )
    .await
    .unwrap();

    // the unsuitable one is dropped
    assert_eq!(
        made.options,
        [
            "https://recraft.test/1.png",
            "https://recraft.test/3.png",
            "https://recraft.test/4.png"
        ]
    );
    // the English description is drawn, in the background's shape, by the default model
    {
        let ops = recraft.ops.lock().unwrap();
        assert_eq!(ops.len(), 4);
        let RecraftOp::Generate {
            prompt,
            aspect_ratio,
            model,
        } = &ops[0]
        else {
            panic!("a generate call, got {ops:?}");
        };
        assert!(prompt.contains("a whale"));
        assert_eq!(aspect_ratio, "16:9");
        assert_eq!(model.id(), "recraftv4_1");
    }
    // Claude saw all four pictures
    let seen = claude.requests.lock().unwrap()[1].messages[0]["content"]
        .as_array()
        .unwrap()
        .iter()
        .filter(|block| block["type"] == "image")
        .count();
    assert_eq!(seen, 4);
    // the creator's own words are kept, trimmed
    assert_eq!(recorded(&db).await, [("לווייתן".to_owned(), 3, 4 * 35_000)]);

    // keeping one: at the background's exact size
    let (picture, size) = service::option_picture(&db, &recraft, user(), made.id, 0)
        .await
        .unwrap();
    assert_eq!((picture.width, picture.height), (1920, 1080));
    assert_eq!(size, ImageSize::Canvas);
    // not an option, and not someone else's
    let missing = service::option_picture(&db, &recraft, user(), made.id, 3).await;
    assert!(matches!(missing, Err(Error::NotFound)));
    let stranger = UserId(Uuid::from_u128(1));
    let other = service::option_picture(&db, &recraft, stranger, made.id, 0).await;
    assert!(matches!(other, Err(Error::NotFound)));

    Ok(())
}

#[sqlx::test]
async fn unsuitable_or_unchecked_is_never_shown(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (_app, db) =
        initialize_server_and_get_db(&[Fixture::User], &[], pool_opts, conn_opts).await;
    let req = request(ImageGenerationShape::Square, true);

    // the description is unsuitable, or Claude refuses it: nothing is drawn or paid for
    for reply in [("end_turn", r#"{"suitable": false}"#), ("refusal", "")] {
        let recraft = FakeRecraft::default();
        let made = generate(&db, &recraft, &ScriptedClaude::new(&[reply]), &req).await;
        assert!(matches!(made, Err(Error::Unsuitable)));
        assert!(recraft.ops.lock().unwrap().is_empty());
    }
    assert!(recorded(&db).await.is_empty());

    // every picture is unsuitable
    let recraft = FakeRecraft::default();
    let claude = ScriptedClaude::new(&[SUITABLE, ("end_turn", r#"{"unsuitable": [1,2,3,4]}"#)]);
    let made = generate(&db, &recraft, &claude, &req).await;
    assert!(matches!(made, Err(Error::Unsuitable)));
    // the pictures can't be checked
    let made = generate(&db, &recraft, &ScriptedClaude::new(&[SUITABLE]), &req).await;
    assert!(matches!(made, Err(Error::BadGateway)));
    // both were paid for (with four backgrounds removed), and neither can be used
    let paid = 4 * (35_000 + 10_000);
    let rows = recorded(&db).await;
    assert_eq!(rows.len(), 2);
    assert!(rows
        .iter()
        .all(|(_, options, cost)| (*options, *cost) == (0, paid)));

    // Recraft fails without charging
    let failing = FakeRecraft {
        fail: true,
        ..FakeRecraft::default()
    };
    let made = generate(&db, &failing, &ScriptedClaude::new(&[SUITABLE]), &req).await;
    assert!(matches!(made, Err(Error::BadGateway)));
    assert_eq!(recorded(&db).await[2].2, 0);

    // nothing described, or too much
    for prompt in [" ".to_owned(), "x".repeat(1001)] {
        let req = ImageGenerateRequest {
            prompt,
            ..req.clone()
        };
        let made = generate(&db, &recraft, &ScriptedClaude::new(&[]), &req).await;
        assert!(matches!(made, Err(Error::BadRequest(_))));
    }

    Ok(())
}

/// The model setting is admin only, and the next generation uses it.
#[sqlx::test]
async fn admins_choose_the_model(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (app, db) = initialize_server_and_get_db(&[Fixture::User], &[], pool_opts, conn_opts).await;
    let handle = app.handle();
    let url = format!(
        "http://0.0.0.0:{}/v1/admin/image-generation-settings",
        app.port()
    );
    let _join_handle = tokio::spawn(app.run_until_stopped());
    let client = reqwest::Client::new();

    let resp = client.get(&url).send().await?;
    assert_eq!(resp.status(), StatusCode::UNAUTHORIZED);

    let body: Value = client.get(&url).login().send().await?.json().await?;
    assert_eq!(
        body,
        json!({ "model": "Standard", "maxPerDay": 25, "maxTotalDollars": 50, "dayCostMicroUsd": 0, "recentCount": 0, "recentCostMicroUsd": 0 })
    );
    let resp = client
        .patch(&url)
        .json(&json!({ "model": "Imaginary" }))
        .login()
        .send()
        .await?;
    assert_eq!(resp.status(), StatusCode::BAD_REQUEST);
    client
        .patch(&url)
        .json(&json!({ "model": "Fast" }))
        .login()
        .send()
        .await?
        .error_for_status()?;

    let recraft = FakeRecraft::default();
    let claude = ScriptedClaude::new(&[SUITABLE, ("end_turn", r#"{"unsuitable": []}"#)]);
    generate(
        &db,
        &recraft,
        &claude,
        &request(ImageGenerationShape::Tall, false),
    )
    .await
    .unwrap();

    let body: Value = client.get(&url).login().send().await?.json().await?;
    assert_eq!(
        body,
        json!({ "model": "Fast", "maxPerDay": 25, "maxTotalDollars": 50, "dayCostMicroUsd": 28_000, "recentCount": 1, "recentCostMicroUsd": 28_000 })
    );

    handle.stop(true).await;
    Ok(())
}

/// The limits of a user in the editor: how often a day, and what everybody may spend.
async fn limits(db: &PgPool, user: UserId) -> sqlx::Result<(Option<i64>, Option<i64>)> {
    let amount = service::Amount::editor(db, user).await?;
    Ok((amount.per_day, amount.total_cost))
}

/// Admins set the limits of everybody else. What a request leaves out stays as it is.
#[sqlx::test]
async fn admins_set_the_daily_limits(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    const DOLLAR: i64 = 1_000_000;
    let (app, db) = initialize_server_and_get_db(&[Fixture::User], &[], pool_opts, conn_opts).await;
    let handle = app.handle();
    let url = format!(
        "http://0.0.0.0:{}/v1/admin/image-generation-settings",
        app.port()
    );
    let _join_handle = tokio::spawn(app.run_until_stopped());
    let client = reqwest::Client::new();
    let set = |body: Value| client.patch(&url).json(&body).login().send();
    let teacher = UserId(Uuid::from_u128(1));
    assert_eq!(limits(&db, teacher).await?, (Some(25), Some(50 * DOLLAR)));
    assert_eq!(limits(&db, user()).await?, (None, None), "an admin");
    let app = service::Amount::app(&db).await?;
    assert_eq!(app.total_cost, Some(50 * DOLLAR), "an app, also an admin's");

    set(json!({ "model": "Pro" })).await?.error_for_status()?;
    for too_much in [
        json!({ "maxPerDay": 10_001 }),
        json!({ "maxTotalDollars": 10_001 }),
    ] {
        assert_eq!(set(too_much).await?.status(), StatusCode::BAD_REQUEST);
    }
    assert_eq!(limits(&db, teacher).await?, (Some(25), Some(50 * DOLLAR)));

    set(json!({ "maxTotalDollars": 3 }))
        .await?
        .error_for_status()?;
    for max in [Some(0), None] {
        let resp = set(json!({ "maxPerDay": max })).await?.error_for_status()?;
        let body: Value = resp.json().await?;
        assert_eq!(
            (&body["model"], &body["maxPerDay"], &body["maxTotalDollars"]),
            (&json!("Pro"), &json!(max), &json!(3))
        );
        assert_eq!(limits(&db, teacher).await?, (max, Some(3 * DOLLAR)));
    }

    handle.stop(true).await;
    Ok(())
}

/// Everybody's pictures together stay under what they may cost in a day.
#[sqlx::test]
async fn everybody_together_has_a_budget(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (_app, db) =
        initialize_server_and_get_db(&[Fixture::User], &[], pool_opts, conn_opts).await;
    let (db, req) = (&db, &request(ImageGenerationShape::Square, false));
    let recraft = FakeRecraft::default();
    let budget = |total_cost| service::Amount {
        options: 1,
        per_day: None,
        total_cost: Some(total_cost),
    };
    let checked = || ScriptedClaude::new(&[SUITABLE, ("end_turn", r#"{"unsuitable": []}"#)]);

    // One costs 35,000: there is money for one, but not for all of a second.
    generate_amount(db, &recraft, &checked(), req, budget(60_000))
        .await
        .unwrap();
    let made = generate_amount(db, &recraft, &checked(), req, budget(60_000)).await;
    assert!(matches!(made, Err(Error::TooManyRequests(_))));
    // None is left: the description isn't even checked.
    let made = generate_amount(db, &recraft, &ScriptedClaude::new(&[]), req, budget(35_000)).await;
    assert!(matches!(made, Err(Error::TooManyRequests(_))));
    assert_eq!(recraft.ops.lock().unwrap().len(), 1);
    let costs: Vec<i64> = recorded(db).await.into_iter().map(|row| row.2).collect();
    assert_eq!(costs, [35_000, 0]);

    Ok(())
}

/// Any signed-in user may generate and list, like web image search; nobody else.
#[sqlx::test]
async fn open_to_every_signed_in_user(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (app, db) =
        initialize_server_and_get_db(&[Fixture::UserNoPerms], &[], pool_opts, conn_opts).await;
    let handle = app.handle();
    let base = format!("http://0.0.0.0:{}/v1", app.port());
    let url = format!("{base}/user/me/image-generation");
    let _join_handle = tokio::spawn(app.run_until_stopped());
    let client = reqwest::Client::new();
    let body = json!({
        "prompt": "a whale", "style": "clipArt", "shape": "square", "transparent": true
    });

    let resp = client.post(&url).json(&body).send().await?;
    assert_eq!(resp.status(), StatusCode::UNAUTHORIZED);
    let resp = client.get(&url).send().await?;
    assert_eq!(resp.status(), StatusCode::UNAUTHORIZED);
    // allowed, but the harness has no keys
    let resp = client.post(&url).json(&body).login().send().await?;
    assert_eq!(resp.status(), StatusCode::NOT_IMPLEMENTED);
    // the settings stay admin only
    let resp = client
        .get(format!("{base}/admin/image-generation-settings"))
        .login()
        .send()
        .await?;
    assert_eq!(resp.status(), StatusCode::FORBIDDEN);

    // the list: kept pictures only, searched by description
    sqlx::raw_sql(
        r#"
with generation as (
    insert into image_generation (user_id, prompt, style, shape, transparent, model, cost_micro_usd)
        select id, 'A Happy whale', 'cartoon', 'square', true, 0, 0 from "user" limit 1
        returning id, user_id),
     kept as (
         insert into user_image_library (id, user_id, size, generation_id)
             select '00000000-0000-0000-0000-000000000001'::uuid, user_id, 1, id from generation
             union all
             select '00000000-0000-0000-0000-000000000002'::uuid, user_id, 1, null from generation
             returning id)
select 1;
insert into user_image_upload (image_id, uploaded_at, processed_at, processing_result)
select id, now(), now(), true from user_image_library;
"#,
    )
    .execute(&db)
    .await?;
    for (q, found) in [("", 1), ("happy WHALE", 1), ("%", 0)] {
        let body: Value = client
            .get(&url)
            .query(&[("q", q)])
            .login()
            .send()
            .await?
            .error_for_status()?
            .json()
            .await?;
        assert_eq!(body["images"].as_array().unwrap().len(), found, "{q:?}");
    }

    handle.stop(true).await;
    Ok(())
}
