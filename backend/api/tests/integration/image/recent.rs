use http::StatusCode;
use macros::test_service;
use serde_json::json;
use sqlx::postgres::{PgConnectOptions, PgPoolOptions};

use crate::{
    fixture::Fixture,
    helpers::{setup_service, LoginExt},
};
use shared::domain::image::recent::{
    RecentImageUse, UserRecentImageListRequest, UserRecentImageListResponse,
};

#[test_service(setup = "setup_service", fixtures("Fixture::User", "Fixture::Image"))]
async fn create(port: u16) -> anyhow::Result<()> {
    let name = "create";
    let client = reqwest::Client::new();

    let resp = client
        .put(&format!("http://0.0.0.0:{}/v1/user/me/recent/image", port))
        .json(&json!({
            "id": "3095d05e-f2c7-11ea-89c3-3b621dd74a1f",
            "library": "User",
        }))
        .login()
        .send()
        .await?
        .error_for_status()?;

    assert_eq!(resp.status(), StatusCode::CREATED);

    let body: serde_json::Value = resp.json().await?;

    insta::assert_json_snapshot!(format!("{}",name), body, {".last_used" => "[timestamp]"});

    Ok(())
}

#[test_service(setup = "setup_service", fixtures("Fixture::User", "Fixture::Image"))]
async fn create_conflict(port: u16) -> anyhow::Result<()> {
    let name = "create_conflict";
    let client = reqwest::Client::new();

    let resp = client
        .put(&format!("http://0.0.0.0:{}/v1/user/me/recent/image", port))
        .json(&json!({
            //"id": "3095d05e-f2c7-11ea-89c3-3b621dd74a1f",
            "id": "8cca6f3a-c4bb-11eb-8edf-13c75672da8f",
            "library": "User",
        }))
        .login()
        .send()
        .await?;

    assert_eq!(resp.status(), StatusCode::OK);

    let body: serde_json::Value = resp.json().await?;

    insta::assert_json_snapshot!(format!("{}",name),body , {".last_used" => "[timestamp]"});

    Ok(())
}

#[test_service(setup = "setup_service", fixtures("Fixture::User", "Fixture::Image"))]
async fn list_no_limit(port: u16) -> anyhow::Result<()> {
    let name = "list_no_limit";
    let client = reqwest::Client::new();

    let resp = client
        .get(&format!("http://0.0.0.0:{}/v1/user/me/recent/image", port))
        .login()
        .send()
        .await?
        .error_for_status()?;

    assert_eq!(resp.status(), StatusCode::OK);

    let body: serde_json::Value = resp.json().await?;

    insta::assert_json_snapshot!(format!("{}", name), body);

    Ok(())
}

#[test_service(setup = "setup_service", fixtures("Fixture::User", "Fixture::Image"))]
async fn list_with_limit(port: u16) -> anyhow::Result<()> {
    let name = "list_with_limit";
    let client = reqwest::Client::new();

    let resp = client
        .get(&format!("http://0.0.0.0:{}/v1/user/me/recent/image", port))
        .login()
        .query(&UserRecentImageListRequest {
            limit: 3,
            used_as: None,
        })
        .send()
        .await?
        .error_for_status()?;

    assert_eq!(resp.status(), StatusCode::OK);

    let body: serde_json::Value = resp.json().await?;

    insta::assert_json_snapshot!(format!("{}", name), body);

    Ok(())
}

#[test_service(setup = "setup_service", fixtures("Fixture::User", "Fixture::Image"))]
async fn update(port: u16) -> anyhow::Result<()> {
    let name = "update";
    let client = reqwest::Client::new();

    // updating
    let resp = client
        .put(&format!("http://0.0.0.0:{}/v1/user/me/recent/image", port))
        .json(&json!({
            "id": "8cca719c-c4bb-11eb-8edf-f7accb638a15",
            "library": "User",
        }))
        .login()
        .send()
        .await?
        .error_for_status()?;

    assert_eq!(resp.status(), StatusCode::OK);

    let body: serde_json::Value = resp.json().await?;

    insta::assert_json_snapshot!(format!("{}-1",name), body, {".**.last_used" => "[timestamp]"});

    let resp = client
        .get(&format!("http://0.0.0.0:{}/v1/user/me/recent/image", port))
        .login()
        .send()
        .await?
        .error_for_status()?;

    assert_eq!(resp.status(), StatusCode::OK);

    let body_2: serde_json::Value = resp.json().await?;

    insta::assert_json_snapshot!(format!("{}-2",name), body_2, {".**.last_used" => "[timestamp]"});

    Ok(())
}

#[test_service(setup = "setup_service", fixtures("Fixture::User", "Fixture::Image"))]
async fn delete(port: u16) -> anyhow::Result<()> {
    let name = "delete";
    let client = reqwest::Client::new();

    let resp = client
        .delete(&format!(
            "http://0.0.0.0:{}/v1/user/me/recent/image/{}",
            port, "8cca719c-c4bb-11eb-8edf-f7accb638a15"
        ))
        .login()
        .send()
        .await?
        .error_for_status()?;

    assert_eq!(resp.status(), StatusCode::NO_CONTENT);

    let resp = client
        .get(&format!("http://0.0.0.0:{}/v1/user/me/recent/image", port))
        .login()
        .send()
        .await?
        .error_for_status()?;

    assert_eq!(resp.status(), StatusCode::OK);

    let body: serde_json::Value = resp.json().await?;

    insta::assert_json_snapshot!(format!("{}", name), body); //, {".**.last_used" => "[timestamp]"});

    Ok(())
}

#[test_service(setup = "setup_service", fixtures("Fixture::User", "Fixture::Image"))]
async fn list_by_use(port: u16) -> anyhow::Result<()> {
    let url = format!("http://0.0.0.0:{}/v1/user/me/recent/image", port);
    let client = reqwest::Client::new();
    let picture = "3095d05e-f2c7-11ea-89c3-3b621dd74a1f";
    // This one is in the list from before, when no use was kept.
    let both = "8cca6f3a-c4bb-11eb-8edf-13c75672da8f";

    for (id, used_as) in [
        (picture, "Picture"),
        (both, "Background"),
        (both, "Picture"),
    ] {
        client
            .put(&url)
            .json(&json!({ "id": id, "library": "User", "used_as": used_as }))
            .login()
            .send()
            .await?
            .error_for_status()?;
    }

    for (used_as, has_picture) in [
        (None, true),
        (Some(RecentImageUse::Picture), true),
        (Some(RecentImageUse::Background), false),
    ] {
        let body: UserRecentImageListResponse = client
            .get(&url)
            .login()
            .query(&UserRecentImageListRequest { limit: 9, used_as })
            .send()
            .await?
            .error_for_status()?
            .json()
            .await?;
        let has = |id: &str| body.images.iter().any(|it| it.id.0.to_string() == id);

        assert_eq!(has(picture), has_picture);
        assert!(has(both));
        assert!(body.images.len() > 2, "the older ones are in each list");
    }

    Ok(())
}
