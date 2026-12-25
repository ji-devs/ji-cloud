//! Assess & Review JIGs: the question bank, derived module bodies, the module guard and
//! publishing.

use http::StatusCode;
use shared::domain::{
    asset::{AssetId, AssetType},
    jig::{
        assess_review::{QuestionBank, QuestionBankResponse, QuestionId, QuestionInput},
        JigId,
    },
    module::{
        body::{card_quiz, Body},
        LiteModule, ModuleBody, ModuleCreateRequest, ModuleDeleteRequest, ModuleKind,
        ModuleResponse, ModuleUpdateRequest,
    },
};
use sqlx::{
    postgres::{PgConnectOptions, PgPoolOptions},
    PgPool,
};
use uuid::Uuid;

use crate::{
    fixture::Fixture,
    helpers::{initialize_server_and_get_db, LoginExt},
};

const JIG: &str = "0cc084bc-7c83-11eb-9f77-e3218dffb008";
const OTHER_JIG: &str = "3a71522a-cd77-11eb-8dc1-af3e35f7c743";

fn questions(answers: &[&str]) -> Vec<QuestionInput> {
    answers
        .iter()
        .enumerate()
        .map(|(i, answer)| QuestionInput {
            id: QuestionId::from_u128(i as u128 + 1),
            question: format!("Question {}?", i + 1),
            answer: answer.to_string(),
            source_ref: None,
            audio: None,
        })
        .collect()
}

async fn make_assess_review(db: &PgPool, jig: &str) -> anyhow::Result<()> {
    sqlx::query(
        r#"update jig_data set assess_review = '{"reshuffle_every_play":true,"topic":"Hanukkah"}'
           where id = (select draft_id from jig where id = $1::uuid)"#,
    )
    .bind(jig)
    .execute(db)
    .await?;
    Ok(())
}

async fn put_bank(
    client: &reqwest::Client,
    port: u16,
    answers: &[&str],
) -> anyhow::Result<reqwest::Response> {
    Ok(client
        .put(&format!("http://0.0.0.0:{port}/v1/jig/{JIG}/question-bank"))
        .login()
        .json(&serde_json::json!({ "questions": questions(answers) }))
        .send()
        .await?)
}

async fn get_card_quiz(
    client: &reqwest::Client,
    port: u16,
    module: &LiteModule,
) -> anyhow::Result<card_quiz::Content> {
    let resp: ModuleResponse = client
        .get(&format!(
            "http://0.0.0.0:{port}/v1/{}/module/draft/{}",
            AssetType::Jig,
            module.id.0
        ))
        .login()
        .send()
        .await?
        .error_for_status()?
        .json()
        .await?;
    match resp.module.body {
        Body::CardQuiz(data) => Ok(data.content.expect("content")),
        other => panic!("unexpected body {:?}", other.kind()),
    }
}

#[sqlx::test]
async fn bank_modules_guard_and_publish(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (app, db) = initialize_server_and_get_db(
        &[Fixture::MetaKinds, Fixture::User, Fixture::Jig],
        &[],
        pool_opts,
        conn_opts,
    )
    .await;
    let port = app.port();
    let _join_handle = tokio::spawn(app.run_until_stopped());
    let client = reqwest::Client::new();

    // An ordinary JIG has no bank, and its JSON has no `assessReview`.
    let resp = client
        .get(&format!(
            "http://0.0.0.0:{port}/v1/jig/{JIG}/question-bank/draft"
        ))
        .login()
        .send()
        .await?;
    assert_eq!(resp.status(), StatusCode::NOT_FOUND);
    assert_eq!(
        put_bank(&client, port, &["one", "two"]).await?.status(),
        StatusCode::NOT_FOUND
    );

    make_assess_review(&db, JIG).await?;

    let draft: serde_json::Value = client
        .get(&format!("http://0.0.0.0:{port}/v1/jig/{JIG}/draft"))
        .login()
        .send()
        .await?
        .error_for_status()?
        .json()
        .await?;
    assert_eq!(draft["jigData"]["assessReview"]["topic"], "Hanukkah");
    let other: serde_json::Value = client
        .get(&format!("http://0.0.0.0:{port}/v1/jig/{OTHER_JIG}/draft"))
        .login()
        .send()
        .await?
        .error_for_status()?
        .json()
        .await?;
    assert!(other["jigData"].get("assessReview").is_none());

    // Validation
    assert_eq!(
        put_bank(&client, port, &["Menorah", "menorah "])
            .await?
            .status(),
        StatusCode::BAD_REQUEST
    );
    assert_eq!(
        put_bank(&client, port, &[]).await?.status(),
        StatusCode::BAD_REQUEST
    );

    let answers = [
        "Menorah",
        "Dreidel",
        "Latkes",
        "Judah Maccabee",
        "Oil",
        "Candles",
        "Gelt",
        "Temple",
        "Shamash",
        "Eight nights",
    ];
    let resp = put_bank(&client, port, &answers).await?;
    assert_eq!(resp.status(), StatusCode::OK);
    let bank: QuestionBank = resp.json().await?;
    assert_eq!(bank.questions.len(), 10);
    assert!(bank.questions[0].fits(ModuleKind::WordPuzzles));
    assert!(!bank.questions[3].fits(ModuleKind::WordPuzzles));
    assert!(bank.questions[3].fits(ModuleKind::CardQuiz));

    // An activity added from the module picker is filled from the bank.
    let resp = client
        .post(&format!("http://0.0.0.0:{port}/v1/module/draft"))
        .login()
        .json(&ModuleCreateRequest {
            parent_id: AssetId::JigId(JigId(Uuid::parse_str(JIG)?)),
            body: ModuleBody::new(ModuleKind::CardQuiz),
        })
        .send()
        .await?;
    assert_eq!(resp.status(), StatusCode::CREATED);
    let module: LiteModule = resp.json().await?;
    assert!(module.is_complete);
    let content = get_card_quiz(&client, port, &module).await?;
    assert_eq!(content.base.pairs.len(), 10);
    assert_eq!(content.base.question_ids.len(), 10);
    assert_eq!(content.base.question_ids[0], QuestionId::from_u128(1));

    // A stale editor save can't change the questions, but its settings are kept.
    let mut stale = content.clone();
    stale.base.pairs.truncate(1);
    stale.base.question_ids.clear();
    stale.player_settings.n_rounds = 7;
    let resp = client
        .patch(&format!(
            "http://0.0.0.0:{port}/v1/module/draft/{}",
            module.id.0
        ))
        .login()
        .json(&ModuleUpdateRequest {
            parent_id: AssetId::JigId(JigId(Uuid::parse_str(JIG)?)),
            body: Some(ModuleBody::CardQuiz(card_quiz::ModuleData {
                content: Some(stale),
            })),
            index: None,
            is_complete: Some(false),
        })
        .send()
        .await?;
    assert!(resp.status().is_success(), "{}", resp.status());
    let content = get_card_quiz(&client, port, &module).await?;
    assert_eq!(content.base.pairs.len(), 10);
    assert_eq!(content.base.question_ids.len(), 10);
    assert_eq!(content.player_settings.n_rounds, 7);

    // A copy of the activity keeps its settings, with the questions of the bank.
    let mut copied = content.clone();
    copied.base.pairs.truncate(2);
    copied.base.question_ids.truncate(2);
    let resp = client
        .post(&format!("http://0.0.0.0:{port}/v1/module/draft"))
        .login()
        .json(&ModuleCreateRequest {
            parent_id: AssetId::JigId(JigId(Uuid::parse_str(JIG)?)),
            body: ModuleBody::CardQuiz(card_quiz::ModuleData {
                content: Some(copied),
            }),
        })
        .send()
        .await?;
    assert_eq!(resp.status(), StatusCode::CREATED);
    let copy: LiteModule = resp.json().await?;
    assert!(copy.is_complete);
    let content = get_card_quiz(&client, port, &copy).await?;
    assert_eq!(content.base.pairs.len(), 10);
    assert_eq!(content.player_settings.n_rounds, 7);
    client
        .delete(&format!(
            "http://0.0.0.0:{port}/v1/module/draft/{}",
            copy.id.0
        ))
        .login()
        .json(&ModuleDeleteRequest {
            parent_id: AssetId::JigId(JigId(Uuid::parse_str(JIG)?)),
        })
        .send()
        .await?
        .error_for_status()?;

    // The bank GET lists the activity with its per-play count.
    let got: QuestionBankResponse = client
        .get(&format!(
            "http://0.0.0.0:{port}/v1/jig/{JIG}/question-bank/draft"
        ))
        .login()
        .send()
        .await?
        .error_for_status()?
        .json()
        .await?;
    assert_eq!(got.activities.len(), 1);
    assert_eq!(got.activities[0].kind, ModuleKind::CardQuiz);
    assert_eq!(got.activities[0].questions_per_play, 7);
    assert!(got.settings.reshuffle_every_play);

    // Saving a smaller bank rewrites the module and clamps its per-play count.
    let bank: QuestionBank = put_bank(&client, port, &answers[..6])
        .await?
        .error_for_status()?
        .json()
        .await?;
    assert_eq!(bank.questions.len(), 6);
    let content = get_card_quiz(&client, port, &module).await?;
    assert_eq!(content.base.pairs.len(), 6);
    assert_eq!(content.player_settings.n_rounds, 6);

    // Settings
    let resp = client
        .patch(&format!("http://0.0.0.0:{port}/v1/jig/{JIG}/assess-review"))
        .login()
        .json(&serde_json::json!({ "reshuffle_every_play": false }))
        .send()
        .await?;
    assert_eq!(resp.status(), StatusCode::OK);

    // Theme for the JIG and every module
    let resp = client
        .put(&format!(
            "http://0.0.0.0:{port}/v1/jig/{JIG}/assess-review/theme"
        ))
        .login()
        .json(&serde_json::json!({ "theme": "Purim" }))
        .send()
        .await?;
    assert_eq!(resp.status(), StatusCode::NO_CONTENT);
    let content = get_card_quiz(&client, port, &module).await?;
    assert_eq!(
        content.base.theme,
        shared::domain::module::body::ThemeId::Purim
    );

    // Publishing copies the bank and the settings to the live copy.
    client
        .put(&format!("http://0.0.0.0:{port}/v1/jig/{JIG}/draft/publish"))
        .login()
        .send()
        .await?
        .error_for_status()?;
    // Anyone can read the live bank, without the brief and sources.
    let live: QuestionBankResponse = client
        .get(&format!(
            "http://0.0.0.0:{port}/v1/jig/{JIG}/question-bank/live"
        ))
        .send()
        .await?
        .error_for_status()?
        .json()
        .await?;
    assert_eq!(live.bank.questions.len(), 6);
    assert!(!live.settings.reshuffle_every_play);
    assert_eq!(live.activities.len(), 1);

    Ok(())
}
