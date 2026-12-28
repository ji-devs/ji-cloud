//! Say It where nothing is set up, as in the tests: no Google access and no AI key. What it hears and suggests is
//! tested beside the code, with a pretend Google and AI.

use http::StatusCode;
use macros::test_service;
use serde_json::json;
use sqlx::postgres::{PgConnectOptions, PgPoolOptions};

use crate::{
    fixture::Fixture,
    helpers::{setup_service, LoginExt},
};

#[test_service(
    setup = "setup_service",
    fixtures("Fixture::MetaKinds", "Fixture::User")
)]
async fn off_without_google_and_ai(port: u16) -> anyhow::Result<()> {
    let client = reqwest::Client::new();

    // Students play without an account: they get the answer that lets them go on without a score.
    let listen = client
        .post(format!(
            "http://0.0.0.0:{port}/v1/say-it/listen?language=Hebrew"
        ))
        .header("Content-Type", "audio/mpeg")
        .body("a recording")
        .send()
        .await?;
    assert_eq!(listen.status(), StatusCode::NOT_IMPLEMENTED);

    let suggest = || {
        client
            .post(format!("http://0.0.0.0:{port}/v1/say-it/suggest"))
            .json(&json!({
                "description": "", "language": "Hebrew", "unit": "Words", "pronunciation": "Israeli",
                "count": 8, "exclude": []
            }))
    };
    assert_eq!(suggest().send().await?.status(), StatusCode::UNAUTHORIZED);
    assert_eq!(
        suggest().login().send().await?.status(),
        StatusCode::NOT_IMPLEMENTED
    );

    Ok(())
}
