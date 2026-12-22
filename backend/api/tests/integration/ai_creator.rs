//! AI Creator with a scripted model: chat steps, a build advanced through all five steps,
//! failure and resume, the lease, regenerate and shorten. Never calls the API.

use std::sync::atomic::{AtomicUsize, Ordering};

use http::StatusCode;
use ji_cloud_api::service::ai_creator::{self, fake::FakeChat, Models};
use shared::{
    config::RemoteTarget,
    domain::{
        ai_creator::{ChatRequest, ChatResponse, ChatStep},
        asset::DraftOrLive,
        jig::{
            assess_review::{AssessReviewBrief, QuestionBankResponse, JIG_TYPE_ASSESS_REVIEW},
            JigId,
        },
        meta::AgeRangeId,
        module::{body::ThemeId, ModuleKind},
        user::UserId,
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

const USER: &str = "1f241e1b-b537-493f-a230-075cb16315be";
const AGE_0_12: &str = "f37217d2-de76-11ea-b7ab-0b8ba2fb36ab";

fn models() -> Models<FakeChat> {
    Models {
        writer: FakeChat::new("claude-sonnet-5-5"),
        fast: FakeChat::new("claude-haiku-5-5"),
    }
}

fn user() -> UserId {
    UserId(Uuid::parse_str(USER).unwrap())
}

fn turn(brief: AssessReviewBrief, text: &str, typed: bool) -> ChatRequest {
    ChatRequest {
        brief,
        messages: Vec::new(),
        user_text: text.into(),
        typed,
    }
}

/// A chat turn; `gated` counts the turns that reached the rate limit check
async fn say(
    db: &PgPool,
    models: &Models<FakeChat>,
    req: ChatRequest,
    gated: &AtomicUsize,
) -> ChatResponse {
    ai_creator::chat(db, models, user(), RemoteTarget::Local, req, || {
        gated.fetch_add(1, Ordering::SeqCst);
        Ok(())
    })
    .await
    .unwrap()
}

async fn bank(port: u16, jig_id: JigId) -> anyhow::Result<QuestionBankResponse> {
    Ok(reqwest::Client::new()
        .get(format!(
            "http://0.0.0.0:{port}/v1/jig/{}/question-bank/draft",
            jig_id.0
        ))
        .login()
        .send()
        .await?
        .error_for_status()?
        .json()
        .await?)
}

#[sqlx::test]
async fn chat_build_and_bank(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (app, db) = initialize_server_and_get_db(
        &[Fixture::MetaKinds, Fixture::User],
        &[],
        pool_opts,
        conn_opts,
    )
    .await;
    let port = app.port();
    let _join_handle = tokio::spawn(app.run_until_stopped());
    let client = reqwest::Client::new();
    let models = models();
    let target = RemoteTarget::Local;
    let gated = AtomicUsize::new(0);

    // Without a key (the test settings have none) the routes are off: 501, after auth.
    let resp = client
        .get(format!("http://0.0.0.0:{port}/v1/ai-creator/suggestions"))
        .send()
        .await?;
    assert_eq!(resp.status(), StatusCode::UNAUTHORIZED);
    let resp = client
        .get(format!("http://0.0.0.0:{port}/v1/ai-creator/suggestions"))
        .login()
        .send()
        .await?;
    assert_eq!(resp.status(), StatusCode::NOT_IMPLEMENTED);

    // --- chat ---
    let res = say(&db, &models, turn(Default::default(), "", false), &gated).await;
    assert_eq!(res.step, ChatStep::Type);
    assert!(!res.ready);

    let mut brief = res.brief;
    brief.jig_type = Some(JIG_TYPE_ASSESS_REVIEW.into());
    let res = say(&db, &models, turn(brief, "Assess & Review", false), &gated).await;
    assert_eq!(res.step, ChatStep::Start);
    // a chip turn doesn't call the model, and isn't counted
    assert_eq!(models.fast.calls.load(Ordering::SeqCst), 0);
    assert_eq!(gated.load(Ordering::SeqCst), 0);

    // typed text: the model reads the topic
    let res = say(&db, &models, turn(res.brief, "Hanukkah", true), &gated).await;
    assert_eq!(res.brief.topic.as_deref(), Some("Hanukkah"));
    assert_eq!(res.step, ChatStep::Start, "the age group is still missing");
    assert_eq!(gated.load(Ordering::SeqCst), 1, "typed text is counted");

    let mut brief = res.brief;
    brief.age_ranges = vec![AgeRangeId(Uuid::parse_str(AGE_0_12)?)];
    let res = say(&db, &models, turn(brief, "0-12", false), &gated).await;
    assert_eq!(res.step, ChatStep::Sources);

    let mut brief = res.brief;
    brief.sources_done = true;
    brief.question_count = Some(20);
    let res = say(&db, &models, turn(brief, "20", false), &gated).await;
    assert_eq!(res.step, ChatStep::Activities);

    let mut brief = res.brief;
    brief.activities = vec![
        ModuleKind::CardQuiz,
        ModuleKind::Matching,
        ModuleKind::Memory,
        ModuleKind::WordPuzzles,
        ModuleKind::DragDrop,
    ];
    let res = say(&db, &models, turn(brief, "Use these 4", false), &gated).await;
    assert_eq!(res.step, ChatStep::Ready);
    assert!(res.ready);
    assert!(res.missing.is_empty());
    assert_eq!(res.theme_preview, Some(ThemeId::IlluminatingHanukkah));
    assert!(!res.brief.activities.contains(&ModuleKind::DragDrop));
    assert_eq!(gated.load(Ordering::SeqCst), 2, "the theme pick is counted");
    // with the theme picked, the same chip turn is free
    let again = say(
        &db,
        &models,
        turn(res.brief.clone(), "Use these 4", false),
        &gated,
    )
    .await;
    assert_eq!(again.step, ChatStep::Ready);
    assert_eq!(gated.load(Ordering::SeqCst), 2);
    // a cleared theme can't be had for free
    let mut cleared = res.brief.clone();
    cleared.theme = None;
    say(&db, &models, turn(cleared, "Use these 4", false), &gated).await;
    assert_eq!(gated.load(Ordering::SeqCst), 3);

    // --- build ---
    let built = ai_creator::build(&db, user(), target, res.brief.clone())
        .await
        .unwrap();
    // incomplete briefs are refused
    assert!(
        ai_creator::build(&db, user(), target, AssessReviewBrief::default())
            .await
            .is_err()
    );

    // the owner sees the unfinished build on the bank (AR6 can resume it)
    let before = bank(port, built.jig_id).await?;
    assert_eq!(before.unfinished_job, Some(built.job_id));

    // step 1, then two batches of 10, then a scripted failure in the check
    let status = ai_creator::advance(&db, &models, user(), built.job_id)
        .await
        .unwrap();
    assert_eq!(status.step, 2);
    let status = ai_creator::advance(&db, &models, user(), built.job_id)
        .await
        .unwrap();
    assert_eq!(status.questions_written, 10);
    assert_eq!(status.latest.len(), 5);
    let status = ai_creator::advance(&db, &models, user(), built.job_id)
        .await
        .unwrap();
    assert_eq!(status.questions_written, 20);
    assert_eq!(status.step, 3);

    models.fast.fail_next.store(1, Ordering::SeqCst);
    let status = ai_creator::advance(&db, &models, user(), built.job_id)
        .await
        .unwrap();
    let error = status.error.expect("the check failed");
    assert_eq!(error.code, "upstream");
    assert_eq!(error.saved_count, 20);
    assert_eq!(status.step, 3);

    // a second request while another holds the lease does nothing
    sqlx::query(
        "update ai_creator_job set running_until = now() + interval '1 minute' where id = $1",
    )
    .bind(built.job_id.0)
    .execute(&db)
    .await?;
    let calls = models.fast.calls.load(Ordering::SeqCst);
    let status = ai_creator::advance(&db, &models, user(), built.job_id)
        .await
        .unwrap();
    assert_eq!(status.step, 3);
    assert_eq!(models.fast.calls.load(Ordering::SeqCst), calls);
    sqlx::query("update ai_creator_job set running_until = null where id = $1")
        .bind(built.job_id.0)
        .execute(&db)
        .await?;

    // "Finish the rest": the step is retried and the build completes
    let mut status = ai_creator::advance(&db, &models, user(), built.job_id)
        .await
        .unwrap();
    assert!(status.error.is_none());
    assert_eq!(status.questions_checked, 20);
    while !status.done {
        status = ai_creator::advance(&db, &models, user(), built.job_id)
            .await
            .unwrap();
        assert!(status.error.is_none(), "{:?}", status.error);
    }
    assert_eq!(status.activities, 4);
    // a finished job does nothing more
    let again = ai_creator::get_status(&db, user(), built.job_id)
        .await
        .unwrap();
    assert!(again.done);

    // The JIG: a cover and four activities, the bank, the theme
    let bank = bank(port, built.jig_id).await?;
    assert_eq!(bank.unfinished_job, None, "the build is done");
    assert_eq!(bank.bank.questions.len(), 20);
    assert_eq!(bank.bank.brief.theme, Some(ThemeId::IlluminatingHanukkah));
    let kinds: Vec<ModuleKind> = bank.activities.iter().map(|a| a.kind).collect();
    assert_eq!(
        kinds,
        vec![
            ModuleKind::CardQuiz,
            ModuleKind::Matching,
            ModuleKind::Memory,
            ModuleKind::WordPuzzles
        ]
    );
    let per_play: Vec<u32> = bank
        .activities
        .iter()
        .map(|a| a.questions_per_play)
        .collect();
    assert_eq!(per_play, vec![5, 4, 5, 5]);

    let jig: serde_json::Value = client
        .get(format!(
            "http://0.0.0.0:{port}/v1/jig/{}/draft",
            built.jig_id.0
        ))
        .login()
        .send()
        .await?
        .error_for_status()?
        .json()
        .await?;
    let data = &jig["jigData"];
    assert_eq!(data["displayName"], "Hanukkah — Assess & Review");
    assert_eq!(data["modules"].as_array().unwrap().len(), 5);
    assert_eq!(data["modules"][0]["kind"], "Cover");
    assert!(
        data["modules"]
            .as_array()
            .unwrap()
            .iter()
            .all(|m| m["is_complete"] == true),
        "{}",
        data["modules"]
    );
    assert_eq!(data["theme"], "IlluminatingHanukkah");
    assert_eq!(data["defaultPlayerSettings"]["scoring"], true);
    assert_eq!(data["assessReview"]["topic"], "Hanukkah");
    assert!(data["description"].as_str().unwrap().len() > 10);

    // --- regenerate and shorten (proposals, not saved) ---
    let jig_id: JigId = built.jig_id;
    let first = bank.bank.questions[0].id;
    let one = ai_creator::regenerate(&db, &models, user(), jig_id, Some(first), None)
        .await
        .unwrap();
    assert_eq!(one.changed, vec![first]);
    assert_ne!(
        one.proposed_bank.questions[0].answer,
        bank.bank.questions[0].answer
    );
    assert!(!one.sources_expired);
    let all = ai_creator::regenerate(&db, &models, user(), jig_id, None, None)
        .await
        .unwrap();
    assert_eq!(all.changed.len(), 20);

    // make one answer too long for Word Puzzles, then shorten it
    let mut questions: Vec<serde_json::Value> = bank
        .bank
        .questions
        .iter()
        .map(|q| serde_json::json!({ "id": q.id, "question": q.question, "answer": q.answer }))
        .collect();
    questions[1]["answer"] = serde_json::json!("the great revolt");
    client
        .put(format!(
            "http://0.0.0.0:{port}/v1/jig/{}/question-bank",
            jig_id.0
        ))
        .login()
        .json(&serde_json::json!({ "questions": questions }))
        .send()
        .await?
        .error_for_status()?;
    let short = ai_creator::shorten(&db, &models, user(), jig_id, None)
        .await
        .unwrap();
    assert_eq!(short.changed, vec![bank.bank.questions[1].id]);
    assert_eq!(short.proposed_bank.questions[1].answer, "revolt");
    assert!(short.proposed_bank.questions[1].fits(ModuleKind::WordPuzzles));

    // unsaved edits: the proposal is made for the bank the teacher sees
    let mut unsaved: Vec<shared::domain::jig::assess_review::QuestionInput> = short
        .proposed_bank
        .questions
        .iter()
        .map(|q| shared::domain::jig::assess_review::QuestionInput {
            id: q.id,
            question: q.question.clone(),
            answer: q.answer.clone(),
            source_ref: q.source_ref.clone(),
            audio: q.audio.clone(),
        })
        .collect();
    unsaved[2].answer = "the eight little lanterns".into();
    let short = ai_creator::shorten(&db, &models, user(), jig_id, Some(unsaved))
        .await
        .unwrap();
    assert_eq!(short.changed, vec![bank.bank.questions[2].id]);
    assert_eq!(short.proposed_bank.questions[2].answer, "lanterns");

    // someone else's job is not found
    let stranger = UserId(Uuid::parse_str("7b96a41c-e406-11eb-8176-efd86dd7f444")?);
    assert!(ai_creator::get_status(&db, stranger, built.job_id)
        .await
        .is_err());
    let _ = DraftOrLive::Draft;
    Ok(())
}

/// A brief ready to build: 20 questions, Matching, no sources
fn ready_brief() -> AssessReviewBrief {
    AssessReviewBrief {
        jig_type: Some(JIG_TYPE_ASSESS_REVIEW.into()),
        topic: Some("Purim".into()),
        age_ranges: vec![AgeRangeId(Uuid::parse_str(AGE_0_12).unwrap())],
        sources_done: true,
        question_count: Some(20),
        activities: vec![ModuleKind::Matching],
        ..Default::default()
    }
}

#[sqlx::test]
async fn dry_runs_and_giving_up(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (app, db) = initialize_server_and_get_db(
        &[Fixture::MetaKinds, Fixture::User],
        &[],
        pool_opts,
        conn_opts,
    )
    .await;
    let port = app.port();
    let _join_handle = tokio::spawn(app.run_until_stopped());
    let models = models();
    let target = RemoteTarget::Local;

    // The model runs dry after one batch: two empty batches in a row, then on with 10
    let built = ai_creator::build(&db, user(), target, ready_brief())
        .await
        .unwrap();
    let status = ai_creator::advance(&db, &models, user(), built.job_id)
        .await
        .unwrap();
    assert_eq!(status.step, 2);
    let status = ai_creator::advance(&db, &models, user(), built.job_id)
        .await
        .unwrap();
    assert_eq!(status.questions_written, 10);
    models.writer.dry.store(true, Ordering::SeqCst);
    let status = ai_creator::advance(&db, &models, user(), built.job_id)
        .await
        .unwrap();
    assert!(status.error.is_none());
    assert_eq!(status.step, 2, "one empty batch: try again");
    let mut status = ai_creator::advance(&db, &models, user(), built.job_id)
        .await
        .unwrap();
    assert!(status.error.is_none(), "{:?}", status.error);
    assert_eq!(status.step, 3, "run dry with 10: check what there is");
    while !status.done {
        status = ai_creator::advance(&db, &models, user(), built.job_id)
            .await
            .unwrap();
        assert!(status.error.is_none(), "{:?}", status.error);
    }
    assert_eq!(status.total, 10);
    assert_eq!(bank(port, built.jig_id).await?.bank.questions.len(), 10);

    // Dry from the start: fewer than 5 questions fails the step
    let built = ai_creator::build(&db, user(), target, ready_brief())
        .await
        .unwrap();
    for _ in 0..2 {
        ai_creator::advance(&db, &models, user(), built.job_id)
            .await
            .unwrap();
    }
    let status = ai_creator::advance(&db, &models, user(), built.job_id)
        .await
        .unwrap();
    assert_eq!(
        status.error.map(|e| e.code).as_deref(),
        Some("no_questions")
    );
    assert_eq!(
        bank(port, built.jig_id).await?.unfinished_job,
        Some(built.job_id)
    );

    // After 40 calls that reached the model, the job stops for good
    sqlx::query(
        "update ai_creator_job set state = jsonb_set(state, '{model_calls}', '40') where id = $1",
    )
    .bind(built.job_id.0)
    .execute(&db)
    .await?;
    models.writer.dry.store(false, Ordering::SeqCst);
    let calls = models.writer.calls.load(Ordering::SeqCst);
    for _ in 0..2 {
        let status = ai_creator::advance(&db, &models, user(), built.job_id)
            .await
            .unwrap();
        assert_eq!(status.error.map(|e| e.code).as_deref(), Some("gave_up"));
        assert!(!status.done);
    }
    assert_eq!(models.writer.calls.load(Ordering::SeqCst), calls);
    Ok(())
}

/// A model that never answers
struct Hang;

impl ji_cloud_api::service::claude_tools::ChatModel for Hang {
    fn model(&self) -> &'static str {
        "claude-sonnet-5-5"
    }

    async fn send(
        &self,
        _: &ji_cloud_api::service::claude_tools::ChatRequest,
    ) -> Result<
        ji_cloud_api::service::claude_tools::ChatResponse,
        ji_cloud_api::service::claude_tools::ChatError,
    > {
        std::future::pending().await
    }
}

/// A request dropped mid-step (the client went away) releases the job's lease, so the next
/// `advance` carries on instead of waiting for the lease to run out.
#[sqlx::test]
async fn a_dropped_request_releases_the_lease(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (app, db) = initialize_server_and_get_db(
        &[Fixture::MetaKinds, Fixture::User],
        &[],
        pool_opts,
        conn_opts,
    )
    .await;
    let _join_handle = tokio::spawn(app.run_until_stopped());
    let built = ai_creator::build(&db, user(), RemoteTarget::Local, ready_brief())
        .await
        .unwrap();
    let models = models();
    let status = ai_creator::advance(&db, &models, user(), built.job_id)
        .await
        .unwrap();
    assert_eq!(status.step, 2);

    // writing a batch asks the model, which hangs: the request is dropped mid-step
    let hang = Models {
        writer: Hang,
        fast: Hang,
    };
    let dropped = tokio::time::timeout(
        std::time::Duration::from_millis(200),
        ai_creator::advance(&db, &hang, user(), built.job_id),
    )
    .await;
    assert!(dropped.is_err());

    // the release runs on its own task
    let mut released = false;
    for _ in 0..50 {
        released = sqlx::query_scalar::<_, bool>(
            "select running_until is null from ai_creator_job where id = $1",
        )
        .bind(built.job_id.0)
        .fetch_one(&db)
        .await?;
        if released {
            break;
        }
        tokio::time::sleep(std::time::Duration::from_millis(20)).await;
    }
    assert!(released, "the lease is still held");
    let status = ai_creator::advance(&db, &models, user(), built.job_id)
        .await
        .unwrap();
    assert_eq!(status.questions_written, 10);
    Ok(())
}
