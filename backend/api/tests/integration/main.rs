use crate::helpers::setup_service;
use macros::test_service;
use sqlx::postgres::{PgConnectOptions, PgPoolOptions};

mod admin_export;
mod agent;
mod ai_creator;
mod animation;
mod audio;
mod auth;
mod category;
mod circle;
mod class;
mod class_given;
mod course;
mod creation;
mod fixture;
mod helpers;
mod html_package;
mod image;
mod jig;
mod limits;
mod locale;
mod meta;
mod playlist;
mod resource;
mod say_it;
mod search_inside_jigs;
mod service;
mod session;
mod student;
mod student_jig;
mod tracing_alphabet;
mod user;
mod visibility;

#[test_service(setup = "setup_service")]
async fn pass(port: u16) -> anyhow::Result<()> {
    let resp = reqwest::get(&format!("http://0.0.0.0:{}", port)).await?;

    assert_eq!(resp.status(), http::StatusCode::NO_CONTENT);

    Ok(())
}
