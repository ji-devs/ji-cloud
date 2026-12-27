use http::StatusCode;
use macros::test_service;
use serde_json::json;
use shared::domain::{jig::JigId, CreateResponse};
use sqlx::postgres::{PgConnectOptions, PgPoolOptions};

use crate::{
    fixture::Fixture,
    helpers::{initialize_server_and_get_db, setup_service, LoginExt},
};

mod additional_resource;
mod assess_review;
mod codes;
mod cover;
mod module;

#[test_service(setup = "setup_service", fixtures("Fixture::User"))]
async fn create_default(port: u16) -> anyhow::Result<()> {
    let name = "create_default";
    let client = reqwest::Client::new();

    let resp = client
        .post(&format!("http://0.0.0.0:{}/v1/jig", port))
        .login()
        .send()
        .await?
        .error_for_status()?;

    assert_eq!(resp.status(), StatusCode::CREATED);

    let body: CreateResponse<JigId> = resp.json().await?;

    insta::assert_json_snapshot!(format!("{}-1",name), body, {".id" => "[id]"});

    let jig_id = body.id.0;

    let resp = client
        .get(&format!("http://0.0.0.0:{}/v1/jig/{}/draft", port, jig_id))
        .login()
        .send()
        .await?
        .error_for_status()?;

    let body: serde_json::Value = resp.json().await?;

    insta::assert_json_snapshot!(
        format!("{}-2",name),
        body, {
            ".**.id" => "[id]",
            ".**.createdAt" => "[created_at]",
            ".**.lastEdited" => "[last_edited]",
            ".**.feedbackPositive" => "[audio]",
            ".**.feedbackNegative" => "[audio]"
        }
    );

    let resp = client
        .get(&format!("http://0.0.0.0:{}/v1/jig/{}/live", port, jig_id))
        .login()
        .send()
        .await?
        .error_for_status()?;

    let body: serde_json::Value = resp.json().await?;

    insta::assert_json_snapshot!(
        format!("{}-3",name),
        body, {
            ".**.id" => "[id]",
            ".**.createdAt" => "[created_at]",
            ".**.lastEdited" => "[last_edited]",
            ".**.feedbackPositive" => "[audio]",
            ".**.feedbackNegative" => "[audio]"
        }
    );

    Ok(())
}

// requires algolia
// #[test_service(setup = "setup_service", fixtures("Fixture::User", "Fixture::Jig"))]
// async fn delete(pool_opts: PoolOptions<Postgres>, conn_opts: PgConnectOptions<Postgres>) -> anyhow::Result<()> {
//     let app = initialize_server(&[Fixture::User, Fixture::Jig]).await;

//     let port = app.port();

//     tokio::spawn(app.run_until_stopped());

// let name = "browse_simple";//
// let client = reqwest::Client::new();

//     let resp = client
//         .delete(&format!(
//             "http://0.0.0.0:{}/v1/jig/0cc084bc-7c83-11eb-9f77-e3218dffb008",
//             port
//         ))
//         .login()
//         .send()
//         .await?
//         .error_for_status()?;

//     assert_eq!(resp.status(), StatusCode::NO_CONTENT);

//     Ok(())
// }

#[test_service(
    setup = "setup_service",
    fixtures(
        "Fixture::MetaKinds",
        "Fixture::User",
        "Fixture::Jig",
        "Fixture::ProPlan"
    )
)]
async fn create_with_params(port: u16) -> anyhow::Result<()> {
    let name = "create_with_params";
    let client = reqwest::Client::new();

    let resp = client
        .post(&format!("http://0.0.0.0:{}/v1/jig", port))
        .json(&json!({
            "modules": ["0cbfdd82-7c83-11eb-9f77-d7d86264c3bc"],
            "display_name": "test jig",
            "description": "test description",
        }))
        .login()
        .send()
        .await?
        .error_for_status()?;

    assert_eq!(resp.status(), StatusCode::CREATED);

    let body: CreateResponse<JigId> = resp.json().await?;

    insta::assert_json_snapshot!(format!("{}",name), body, {".id" => "[id]", ".last_edited" => "[last_edited]"});

    Ok(())
}

#[test_service(
    setup = "setup_service",
    fixtures(
        "Fixture::MetaKinds",
        "Fixture::User",
        "Fixture::Jig",
        "Fixture::ProPlan"
    )
)]
async fn clone(port: u16) -> anyhow::Result<()> {
    let name = "clone";
    let client = reqwest::Client::new();

    let resp = client
        .post(&format!(
            "http://0.0.0.0:{}/v1/jig/3a71522a-cd77-11eb-8dc1-af3e35f7c743/clone",
            port
        ))
        .login()
        .send()
        .await?
        .error_for_status()?;

    assert_eq!(resp.status(), StatusCode::CREATED);

    let CreateResponse { id: JigId(id) } = resp.json().await?;

    let resp = client
        .get(&format!("http://0.0.0.0:{}/v1/jig/{}/draft", port, id))
        .login()
        .send()
        .await?
        .error_for_status()?;

    assert_eq!(resp.status(), StatusCode::OK);

    let body: serde_json::Value = resp.json().await?;

    insta::assert_json_snapshot!(
        format!("{}-1",name),
        body, {
            ".**.id" => "[id]",
            ".**.stable_id" => "[stable_id]",
            ".**.lastEdited" => "[last_edited]",
            ".**.additionalResources" => "[ids]"
        }
    );

    let resp = client
        .get(&format!("http://0.0.0.0:{}/v1/jig/{}/live", port, id))
        .login()
        .send()
        .await?
        .error_for_status()?;

    assert_eq!(resp.status(), StatusCode::OK);

    let body: serde_json::Value = resp.json().await?;

    insta::assert_json_snapshot!(
        format!("{}-2",name),
        body, {
            ".**.id" => "[id]",
            ".**.lastEdited" => "[last_edited]",
            ".**.feedbackPositive" => "[audio]",
            ".**.feedbackNegative" => "[audio]",
            ".**.additionalResources" => "[ids]"
        }
    );

    Ok(())
}

#[test_service(
    setup = "setup_service",
    fixtures("Fixture::MetaKinds", "Fixture::User", "Fixture::Jig")
)]
async fn get(port: u16) -> anyhow::Result<()> {
    let name = "get";
    let client = reqwest::Client::new();

    let resp = client
        .get(&format!(
            "http://0.0.0.0:{}/v1/jig/0cc084bc-7c83-11eb-9f77-e3218dffb008/draft",
            port
        ))
        .login()
        .send()
        .await?
        .error_for_status()?;

    assert_eq!(resp.status(), StatusCode::OK);

    let body: serde_json::Value = resp.json().await?;

    insta::assert_json_snapshot!(
        format!("{}-1",name),
        body, {
            ".**.lastEdited" => "[last_edited]",
            ".**.feedbackPositive" => "[audio]",
            ".**.feedbackNegative" => "[audio]"
        }
    );

    let resp = client
        .get(&format!(
            "http://0.0.0.0:{}/v1/jig/0cc084bc-7c83-11eb-9f77-e3218dffb008/live",
            port
        ))
        .login()
        .send()
        .await?
        .error_for_status()?;

    assert_eq!(resp.status(), StatusCode::OK);

    let body: serde_json::Value = resp.json().await?;

    insta::assert_json_snapshot!(
        format!("{}-2",name),
        body, {
            ".**.lastEdited" => "[last_edited]",
            ".**.feedbackPositive" => "[audio]",
            ".**.feedbackNegative" => "[audio]"
        }
    );

    Ok(())
}

// todo: test-exhaustiveness: create a `JigBrowse` Fixture, actually test the cases (paging, jig count, etc)
#[test_service(
    setup = "setup_service",
    fixtures("Fixture::MetaKinds", "Fixture::User", "Fixture::Jig")
)]
async fn browse_simple(port: u16) -> anyhow::Result<()> {
    let name = "browse_simple";
    let client = reqwest::Client::new();

    let resp = client
        .get(&format!("http://0.0.0.0:{}/v1/jig/browse", port))
        .login()
        .send()
        .await?
        .error_for_status()?;

    assert_eq!(resp.status(), StatusCode::OK);

    let body: serde_json::Value = resp.json().await?;

    insta::assert_json_snapshot!(
        format!("{}",name),
        body, {
            ".**.lastEdited" => "[last_edited]",
            ".**.feedbackPositive" => "[audio]",
            ".**.feedbackNegative" => "[audio]"
        }
    );

    Ok(())
}

/// `builtWithAiCreator` chooses by the builds of the user who asks, never by those of others.
#[sqlx::test]
async fn browse_built_with_ai_creator(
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

    let browse = |filter: &'static str, signed_in: bool| {
        let request = client.get(format!(
            "http://0.0.0.0:{port}/v1/jig/browse?draftOrLive=draft{filter}"
        ));
        let request = if signed_in { request.login() } else { request };
        async move {
            let body: serde_json::Value = request.send().await?.error_for_status()?.json().await?;
            let ids: Vec<String> = body["jigs"]
                .as_array()
                .unwrap()
                .iter()
                .map(|jig| jig["id"].as_str().unwrap().to_owned())
                .collect();
            anyhow::Ok((ids, body["totalJigCount"].as_u64().unwrap()))
        }
    };

    let (all, total) = browse("", true).await?;
    assert!(all.len() > 1);
    assert_eq!(browse("&builtWithAiCreator=true", true).await?, (vec![], 0));

    let mine = "1f241e1b-b537-493f-a230-075cb16315be";
    let other: uuid::Uuid = sqlx::query_scalar(r#"select id from "user" where id <> $1 limit 1"#)
        .bind(uuid::Uuid::parse_str(mine)?)
        .fetch_one(&db)
        .await?;
    // Two builds of one JIG still show it once.
    for (user, jig) in [
        (uuid::Uuid::parse_str(mine)?, &all[0]),
        (uuid::Uuid::parse_str(mine)?, &all[0]),
        (other, &all[1]),
    ] {
        sqlx::query(
            "insert into ai_creator_job (user_id, jig_id, brief, source_ids, state) values ($1, $2, '{}', '{}', '{\"done\": true}')",
        )
        .bind(user)
        .bind(uuid::Uuid::parse_str(jig)?)
        .execute(&db)
        .await?;
    }

    assert_eq!(
        browse("&builtWithAiCreator=true", true).await?,
        (vec![all[0].clone()], 1)
    );
    let (rest, rest_total) = browse("&builtWithAiCreator=false", true).await?;
    assert!(!rest.contains(&all[0]) && rest.contains(&all[1]));
    assert_eq!(rest_total, total - 1);
    assert_eq!(browse("", true).await?.1, total);
    // A visitor has built nothing.
    assert_eq!(
        browse("&builtWithAiCreator=true", false).await?,
        (vec![], 0)
    );

    Ok(())
}

/// `isPublished` chooses between the drafts of published and of unpublished JIGs.
#[sqlx::test]
async fn browse_is_published(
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

    // The JIGs of the fixture are all published.
    sqlx::query("update jig set published_at = null where id = $1")
        .bind(uuid::Uuid::parse_str(
            "0cc084bc-7c83-11eb-9f77-e3218dffb008",
        )?)
        .execute(&db)
        .await?;

    let mut totals = Vec::new();

    for filter in ["", "&isPublished=true", "&isPublished=false"] {
        let body: serde_json::Value = client
            .get(&format!(
                "http://0.0.0.0:{}/v1/jig/browse?draftOrLive=draft{}",
                port, filter
            ))
            .login()
            .send()
            .await?
            .error_for_status()?
            .json()
            .await?;
        let jigs = body["jigs"].as_array().unwrap();
        if !filter.is_empty() {
            let is_published = filter.ends_with("true");
            assert!(jigs
                .iter()
                .all(|jig| jig["publishedAt"].is_null() != is_published));
        }
        totals.push(body["totalJigCount"].as_u64().unwrap());
    }

    assert!(totals[1] > 0);
    assert_eq!(totals, [totals[1] + 1, totals[1], 1]);

    Ok(())
}

#[test_service(
    setup = "setup_service",
    fixtures("Fixture::MetaKinds", "Fixture::User", "Fixture::Jig")
)]
async fn browse_order_by(port: u16) -> anyhow::Result<()> {
    let name = "browse_order_by";
    let client = reqwest::Client::new();

    let resp = client
        .get(&format!("http://0.0.0.0:{}/v1/jig/browse", port))
        .login()
        .send()
        .await?
        .error_for_status()?;

    assert_eq!(resp.status(), StatusCode::OK);

    let body: serde_json::Value = resp.json().await?;

    insta::assert_json_snapshot!(
    format!("{}-1",name),
            body, {
                ".**.lastEdited" => "[last_edited]",
                ".**.feedbackPositive" => "[audio]",
                ".**.feedbackNegative" => "[audio]"
            }
        );

    let resp = client
        .get(&format!("http://0.0.0.0:{}/v1/jig/browse", port))
        .login()
        .json(&json!({
            "orderBy": "createdAt",
        }))
        .send()
        .await?
        .error_for_status()?;

    assert_eq!(resp.status(), StatusCode::OK);

    let body: serde_json::Value = resp.json().await?;

    insta::assert_json_snapshot!(
    format!("{}-2",name),
            body, {
                ".**.lastEdited" => "[last_edited]",
                ".**.feedbackPositive" => "[audio]",
                ".**.feedbackNegative" => "[audio]"
            }
        );

    let resp = client
        .get(&format!("http://0.0.0.0:{}/v1/jig/browse", port))
        .login()
        .json(&json!({
            "orderBy": "publishedAt",
        }))
        .send()
        .await?
        .error_for_status()?;

    assert_eq!(resp.status(), StatusCode::OK);

    let body: serde_json::Value = resp.json().await?;

    insta::assert_json_snapshot!(
    format!("{}-3",name),
            body, {
                ".**.lastEdited" => "[last_edited]",
                ".**.feedbackPositive" => "[audio]",
                ".**.feedbackNegative" => "[audio]"
            }
        );

    Ok(())
}

#[test_service(
    setup = "setup_service",
    fixtures("Fixture::MetaKinds", "Fixture::UserDefaultPerms", "Fixture::Jig")
)]
async fn count(port: u16) -> anyhow::Result<()> {
    let name = "count";
    let client = reqwest::Client::new();

    let resp = client
        .get(&format!("http://0.0.0.0:{}/v1/jig/count", port))
        .login()
        .send()
        .await?
        .error_for_status()?;

    assert_eq!(resp.status(), StatusCode::OK);

    let body: serde_json::Value = resp.json().await?;

    insta::assert_json_snapshot!(format!("{}", name), body);

    Ok(())
}

#[test_service(
    setup = "setup_service",
    fixtures(
        "Fixture::MetaKinds",
        "Fixture::User",
        "Fixture::Jig",
        "Fixture::CategoryOrdering"
    )
)]
async fn update_and_publish(port: u16) -> anyhow::Result<()> {
    let name = "update_and_publish";
    let client = reqwest::Client::new();

    let resp = client
        .get(&format!(
            "http://0.0.0.0:{}/v1/jig/19becb2b-bff7-4c1b-bb2c-16f2e098d3d3/draft",
            port
        ))
        .login()
        .send()
        .await?
        .error_for_status()?;

    let body: serde_json::Value = resp.json().await?;

    insta::assert_json_snapshot!(
        format!("{}-1",name),
        body, {
            ".**.lastEdited" => "[last_edited]",
            ".**.feedbackPositive" => "[audio]",
            ".**.feedbackNegative" => "[audio]",
        }
    );

    let resp = client
        .patch(&format!(
            "http://0.0.0.0:{}/v1/jig/19becb2b-bff7-4c1b-bb2c-16f2e098d3d3",
            port
        ))
        .json(&json!({
            "description": "asdasdasd",
            "language": "en-us",
            "categories":["7fe19326-e883-11ea-93f0-5343493c17c4", "81c4796a-e883-11ea-93f0-df2484ab6b11"],
        }))
        .login()
        .send()
        .await?
        .error_for_status()?;

    assert_eq!(resp.status(), StatusCode::NO_CONTENT);

    let resp = client
        .get(&format!(
            "http://0.0.0.0:{}/v1/jig/19becb2b-bff7-4c1b-bb2c-16f2e098d3d3/draft",
            port
        ))
        .login()
        .send()
        .await?
        .error_for_status()?;

    let body: serde_json::Value = resp.json().await?;

    insta::assert_json_snapshot!(
        format!("{}-2",name),
        body, {
            ".**.lastEdited" => "[last_edited]",
            ".**.feedbackPositive" => "[audio]",
            ".**.feedbackNegative" => "[audio]",
        }
    );

    let resp = client
        .get(&format!(
            "http://0.0.0.0:{}/v1/jig/19becb2b-bff7-4c1b-bb2c-16f2e098d3d3/live",
            port
        ))
        .login()
        .send()
        .await?
        .error_for_status()?;

    let body: serde_json::Value = resp.json().await?;

    insta::assert_json_snapshot!(
        format!("{}-3",name),
        body, {
            ".**.lastEdited" => "[last_edited]",
            ".**.feedbackPositive" => "[audio]",
            ".**.feedbackNegative" => "[audio]",
        }
    );

    let _resp = client
        .put(&format!(
            "http://0.0.0.0:{}/v1/jig/19becb2b-bff7-4c1b-bb2c-16f2e098d3d3/draft/publish",
            port
        ))
        .login()
        .send()
        .await?
        .error_for_status()?;

    let resp = client
        .get(&format!(
            "http://0.0.0.0:{}/v1/jig/19becb2b-bff7-4c1b-bb2c-16f2e098d3d3/live",
            port
        ))
        .login()
        .send()
        .await?
        .error_for_status()?;

    let body: serde_json::Value = resp.json().await?;

    insta::assert_json_snapshot!(
        format!("{}-4",name),
        body, {
            // Really just need to redact the module ID because it is recreated for the live data,
            // but I couldn't get a selector working correctly... So redacting all IDs.
            ".**.id" => "[id]",
            ".**.lastEdited" => "[last_edited]",
            ".**.publishedAt" => "[published_at]",
            ".**.feedbackPositive" => "[audio]",
            ".**.feedbackNegative" => "[audio]"
        }
    );

    Ok(())
}

#[test_service(
    setup = "setup_service",
    fixtures(
        "Fixture::MetaKinds",
        "Fixture::User",
        "Fixture::Jig",
        "Fixture::CategoryOrdering"
    )
)]
async fn live_up_to_date_flag(port: u16) -> anyhow::Result<()> {
    let name = "live_up_to_date_flag";
    let client = reqwest::Client::new();

    let resp = client
        .get(&format!(
            "http://0.0.0.0:{}/v1/jig/19becb2b-bff7-4c1b-bb2c-16f2e098d3d3/draft",
            port
        ))
        .login()
        .send()
        .await?
        .error_for_status()?;

    let body: serde_json::Value = resp.json().await?;

    insta::assert_json_snapshot!(
        format!("{}-1",name),
        body, {
            ".**.lastEdited" => "[last_edited]",
            ".**.feedbackPositive" => "[audio]",
            ".**.feedbackNegative" => "[audio]",
        }
    );

    let _resp = client
        .put(&format!(
            "http://0.0.0.0:{}/v1/jig/19becb2b-bff7-4c1b-bb2c-16f2e098d3d3/draft/publish",
            port
        ))
        .login()
        .send()
        .await?
        .error_for_status()?;

    let resp = client
        .get(&format!(
            "http://0.0.0.0:{}/v1/jig/19becb2b-bff7-4c1b-bb2c-16f2e098d3d3/live",
            port
        ))
        .login()
        .send()
        .await?
        .error_for_status()?;

    let body: serde_json::Value = resp.json().await?;

    insta::assert_json_snapshot!(
        format!("{}-2",name),
        body, {
            // Really just need to redact the module ID because it is recreated for the live data,
            // but I couldn't get a selector working correctly... So redacting all IDs.
            ".**.id" => "[id]",
            ".**.stable_id" => "[stable_id]",
            ".**.lastEdited" => "[last_edited]",
            ".**.publishedAt" => "[published_at]",
            ".**.feedbackPositive" => "[audio]",
            ".**.feedbackNegative" => "[audio]"
        }
    );

    Ok(())
}

#[test_service(
    setup = "setup_service",
    fixtures(
        "Fixture::MetaKinds",
        "Fixture::User",
        "Fixture::Jig",
        "Fixture::Playlist"
    )
)]
async fn jig_in_playlists(port: u16) -> anyhow::Result<()> {
    let name = "jig_in_playlists";
    let client = reqwest::Client::new();

    let jig_id = "3a71522a-cd77-11eb-8dc1-af3e35f7c743";

    let resp = client
        .get(&format!(
            "http://0.0.0.0:{}/v1/jig/{jig_id}/playlists",
            port
        ))
        .login()
        .send()
        .await?
        .error_for_status()?;

    let body: serde_json::Value = resp.json().await?;

    insta::assert_json_snapshot!(
        format!("{}-1",name),
        body, {
            ".**.lastEdited" => "[last_edited]"
        }
    );

    // let _resp = client
    //     .put(&format!(
    //         "http://0.0.0.0:{}/v1/jig/19becb2b-bff7-4c1b-bb2c-16f2e098d3d3/draft/publish",
    //         port
    //     ))
    //     .login()
    //     .send()
    //     .await?
    //     .error_for_status()?;

    // let resp = client
    //     .get(&format!(
    //         "http://0.0.0.0:{}/v1/jig/19becb2b-bff7-4c1b-bb2c-16f2e098d3d3/live",
    //         port
    //     ))
    //     .login()
    //     .send()
    //     .await?
    //     .error_for_status()?;

    // let body: serde_json::Value = resp.json().await?;

    // insta::assert_json_snapshot!(
    //     format!("{}-2",name),
    //     body, {
    //         // Really just need to redact the module ID because it is recreated for the live data,
    //         // but I couldn't get a selector working correctly... So redacting all IDs.
    //         ".**.id" => "[id]",
    //         ".**.lastEdited" => "[last_edited]",
    //         ".**.publishedAt" => "[published_at]",
    //         ".**.feedbackPositive" => "[audio]",
    //         ".**.feedbackNegative" => "[audio]"
    //     }
    // );

    Ok(())
}

// #[ignore]
// #[test_service(
//     setup = "setup_service",
//     fixtures(
//         "Fixture::MetaKinds",
//         "Fixture::User",
//         "Fixture::Jig",
//         "Fixture::CategoryOrdering"
//     )
// )]
// async fn update_and_publish_incomplete_modules(port: u16) -> anyhow::Result<()> {
//     let client = reqwest::Client::new();

//     // Test no modules on JIG returns HTTP 400
//     let resp = client
//         .put(&format!(
//             "http://0.0.0.0:{}/v1/jig/3a71522a-cd77-11eb-8dc1-af3e35f7c743/draft/publish",
//             port
//         ))
//         .login()
//         .send()
//         .await?;

//     assert_eq!(resp.status(), StatusCode::BAD_REQUEST);

//     // Test no modules on JIG returns HTTP 400
//     let resp = client
//         .put(&format!(
//             "http://0.0.0.0:{}/v1/jig/0cc084bc-7c83-11eb-9f77-e3218dffb008/draft/publish",
//             port
//         ))
//         .login()
//         .send()
//         .await?;

//     assert_eq!(resp.status(), StatusCode::BAD_REQUEST);

//     Ok(())
// }

// todo: test-exhaustiveness: create a `JigBrowse` Fixture, actually test the cases (paging, jig count, etc)
// #[test_service(
//     setup = "setup_service",
//     fixtures("Fixture::MetaKinds", "Fixture::UserDefaultPerms", "Fixture::Jig")
// )]
// async fn browse_own_simple(port: u16) -> anyhow::Result<()> {
//     let name = "browse_own_simple";
//     let client = reqwest::Client::new();

//     let resp = client
//         .get(&format!(
//             "http://0.0.0.0:{}/v1/jig/browse?authorId=me",
//             port
//         ))
//         .login()
//         .send()
//         .await?
//         .error_for_status()?;

//     assert_eq!(resp.status(), StatusCode::OK);

//     let body: serde_json::Value = resp.json().await?;

//     insta::assert_json_snapshot!(
//     format!("{}",name),
//             body, {
//                 ".**.lastEdited" => "[last_edited]",
//                 ".**.feedbackPositive" => "[audio]",
//                 ".**.feedbackNegative" => "[audio]"
//             }
//         );

//     Ok(())
// }

/// Republishing keeps search translations for unchanged text, and resets them
/// (so the translation job runs again) for changed text.
#[sqlx::test]
async fn republish_keeps_translations(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    crate::helpers::check_translations_survive_republish(
        &[
            Fixture::MetaKinds,
            Fixture::User,
            Fixture::Jig,
            Fixture::CategoryOrdering,
        ],
        pool_opts,
        conn_opts,
        "jig",
        "19becb2b-bff7-4c1b-bb2c-16f2e098d3d3",
    )
    .await
}
