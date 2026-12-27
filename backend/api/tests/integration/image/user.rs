use http::StatusCode;
use ji_cloud_api::{db::image::user as images, error::Delete};
use macros::test_service;
use serde_json::json;
use shared::{
    domain::{
        additional_resource::ResourceContent,
        image::{ImageFileKind, ImageId},
        module::{
            body::{
                _groups::design::{Backgrounds, BaseContent},
                resource_cover, Background, Image,
            },
            ModuleBody,
        },
        user::UserId,
    },
    media::MediaLibrary,
};
use sqlx::{
    postgres::{PgConnectOptions, PgPoolOptions},
    AssertSqlSafe,
};
use uuid::Uuid;

use crate::{
    fixture::Fixture,
    helpers::{initialize_server_and_get_db, setup_service, LoginExt},
};

async fn list(query: &[(&str, &str)], name: &str, port: u16) -> anyhow::Result<()> {
    let client = reqwest::Client::new();

    let resp = client
        .get(&format!("http://0.0.0.0:{}/v1/user/me/image", port))
        .query(query)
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
async fn list_kind(port: u16) -> anyhow::Result<()> {
    let name = "list_kind";

    list(&[("kind", "Sticker")], name, port).await
}

#[test_service(setup = "setup_service", fixtures("Fixture::User", "Fixture::Image"))]
async fn list_all(port: u16) -> anyhow::Result<()> {
    let name = "list_all";

    list(&[], name, port).await
}

#[test_service(setup = "setup_service", fixtures("Fixture::User", "Fixture::Image"))]
async fn create(port: u16) -> anyhow::Result<()> {
    let name = "create";
    let client = reqwest::Client::new();

    let resp = client
        .post(&format!("http://0.0.0.0:{}/v1/user/me/image", port))
        .json(&json!({
            "size": "Sticker",
        }))
        .login()
        .send()
        .await?
        .error_for_status()?;

    assert_eq!(resp.status(), StatusCode::CREATED);

    let body: serde_json::Value = resp.json().await?;

    insta::assert_json_snapshot!(format!("{}", name), body, {".**.id" => "[id]"});

    Ok(())
}

#[test_service(setup = "setup_service", fixtures("Fixture::User", "Fixture::Image"))]
async fn get(port: u16) -> anyhow::Result<()> {
    let name = "get";
    let client = reqwest::Client::new();

    let resp = client
        .get(&format!(
            "http://0.0.0.0:{}/v1/user/me/image/{}",
            port, "89125d88-ffaa-11eb-86a5-9fd50ab8d8df"
        ))
        .login()
        .send()
        .await?
        .error_for_status()?;

    assert_eq!(resp.status(), StatusCode::OK);

    let body: serde_json::Value = resp.json().await?;

    insta::assert_json_snapshot!(format!("{}",name), body, {".**.id" => "[id]"});

    Ok(())
}

#[test_service(setup = "setup_service", fixtures("Fixture::User", "Fixture::Image"))]
async fn list_goes_on_after_a_picture(port: u16) -> anyhow::Result<()> {
    let ids = |query: Vec<(&'static str, &'static str)>| async move {
        let body: serde_json::Value = reqwest::Client::new()
            .get(&format!("http://0.0.0.0:{port}/v1/user/me/image"))
            .query(&query)
            .login()
            .send()
            .await?
            .error_for_status()?
            .json()
            .await?;
        assert_eq!(body["has_more"], json!(false));
        let images = body["images"].as_array().cloned().unwrap_or_default();
        anyhow::Ok(
            images
                .iter()
                .map(|image| image["metadata"]["id"].as_str().unwrap_or("").to_owned())
                .collect::<Vec<_>>(),
        )
    };
    // All of the same moment, so the id decides
    assert_eq!(
        ids(vec![("after", "89fa4c10-ffaa-11eb-86a5-870d6a01dc37")]).await?,
        ["89125d88-ffaa-11eb-86a5-9fd50ab8d8df"]
    );
    assert_eq!(ids(vec![("q", "dog")]).await?, Vec::<String>::new());
    Ok(())
}

const PICTURE: ImageId = ImageId(Uuid::from_u128(0x0b0de1f0_0000_4000_8000_000000000001));
const USER: UserId = UserId(Uuid::from_u128(0x1f241e1b_b537_493f_a230_075cb16315be));
const OTHER: UserId = UserId(Uuid::from_u128(0x7b96a41c_e406_11eb_8176_efd86dd7f444));

/// Each place that can hold a picture is found, says so, and keeps it from being deleted.
#[sqlx::test]
async fn a_picture_in_use_is_kept(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let fixtures = [
        Fixture::User,
        Fixture::MetaKinds,
        Fixture::Image,
        Fixture::Circle,
        Fixture::Jig,
        Fixture::Playlist,
        Fixture::Resource,
        Fixture::Course,
    ];
    let (_app, db) = initialize_server_and_get_db(&fixtures, &[], pool_opts, conn_opts).await;
    sqlx::raw_sql(
        "insert into user_image_library (id, user_id, name) values
            ('0b0de1f0-0000-4000-8000-000000000001', '1f241e1b-b537-493f-a230-075cb16315be', 'dog.png');
         insert into user_image_upload (image_id, processing_result) values
            ('0b0de1f0-0000-4000-8000-000000000001', true);
         insert into account (account_id, account_type) values ('0b0de1f0-0000-4000-8000-000000000009', 1);",
    )
    .execute(&db)
    .await?;

    // As the API saves them
    let body = ModuleBody::ResourceCover(resource_cover::ModuleData {
        content: Some(resource_cover::Content {
            base: BaseContent {
                backgrounds: Backgrounds {
                    layer_1: Some(Background::Image(Image {
                        id: PICTURE,
                        lib: MediaLibrary::User,
                        kind: ImageFileKind::Png,
                    })),
                    layer_2: None,
                },
                ..Default::default()
            },
            ..Default::default()
        }),
    });
    let body = format!("'{}'", serde_json::to_string(&body)?);
    let file_content = ResourceContent::ImageId(PICTURE);
    let file_content = format!("'{}'", serde_json::to_string(&file_content)?);
    const ID: &str = "'0b0de1f0-0000-4000-8000-000000000001'";
    let kind = "(select id from resource_type limit 1)";
    let module = |asset: &str| {
        format!(
            "delete from {asset}_data_module where {asset}_data_id = (select draft_id from {asset} where author_id = '{0}' order by id limit 1);
             insert into {asset}_data_module ({asset}_data_id, index, kind, contents)
             select draft_id, 0, 0, {body} from {asset} where author_id = '{0}' order by id limit 1",
            USER.0
        )
    };
    let file = |table: &str, asset: &str| {
        format!(
            "insert into {table} ({asset}_data_id, display_name, resource_type_id, resource_content)
             select draft_id, '', {kind}, {file_content} from {asset} where author_id = '{0}' order by id limit 1",
            USER.0
        )
    };
    let places = [
        ("activity", module("jig")),
        ("jig", file("jig_data_additional_resource", "jig")),
        ("course", module("course")),
        ("course", file("course_data_resource", "course")),
        (
            "course",
            format!("update course_data_unit set value = {file_content} where course_data_id = 'f7722350-906b-11ed-b4f6-7f6f12b6b72a'"),
        ),
        ("playlist", module("playlist")),
        ("playlist", file("playlist_data_resource", "playlist")),
        ("resource", module("resource")),
        ("resource", file("resource_data_resource", "resource")),
        (
            "circle",
            format!("update circle set image = {ID} where id = '57a1eaaa-f182-11ec-a96e-13f3929f5b22'"),
        ),
        (
            "profile",
            format!("update user_profile set profile_image_id = {ID} where user_id = '{}'", USER.0),
        ),
        (
            "school",
            format!("insert into school (email, school_name, account_id, profile_image_id) values ('a@a.a', 'x', '0b0de1f0-0000-4000-8000-000000000009', {ID})"),
        ),
    ];
    for (place, sql) in places {
        let mut txn = db.begin().await?;
        sqlx::raw_sql(AssertSqlSafe(sql)).execute(&mut *txn).await?;
        let found = images::uses(&mut txn, USER, PICTURE).await?;
        assert_eq!((found.uses.len(), found.used_by_others), (1, 0), "{place}");
        let found = serde_json::to_value(&found.uses[0])?;
        let named = &found["place"];
        assert!(
            named == &json!(place) || named.get(place).is_some(),
            "{found}"
        );
        assert_eq!(found["isPublishedOnly"], json!(false));
        txn.rollback().await?;
    }

    // In the published version alone, and then in a JIG of somebody else
    sqlx::raw_sql(AssertSqlSafe(format!(
        "update jig_data_module set contents = {body} where jig_data_id = 'd4cad43c-1dd5-11ec-8426-83d4a42e3ac9' and index = 1"
    )))
    .execute(&db)
    .await?;
    let found = images::uses(&mut *db.acquire().await?, USER, PICTURE).await?;
    assert!(found.uses.len() == 1 && found.uses[0].is_published_only);
    let refused = images::delete(&db, USER, PICTURE).await;
    assert!(matches!(refused, Err(Delete::Conflict)));
    sqlx::query("update jig set author_id = $1")
        .bind(OTHER.0)
        .execute(&db)
        .await?;
    let found = images::uses(&mut *db.acquire().await?, USER, PICTURE).await?;
    assert_eq!((found.uses.len(), found.used_by_others), (0, 1));
    let refused = images::delete(&db, USER, PICTURE).await;
    assert!(matches!(refused, Err(Delete::Conflict)));

    // Used no more. Only its owner can delete it
    sqlx::query("update jig_data_module set contents = '{}'")
        .execute(&db)
        .await?;
    let refused = images::delete(&db, OTHER, PICTURE).await;
    assert!(matches!(refused, Err(Delete::ResourceNotFound)));
    assert!(images::delete(&db, USER, PICTURE).await.is_ok());
    let again = images::delete(&db, USER, PICTURE).await;
    assert!(matches!(again, Err(Delete::ResourceNotFound)));
    Ok(())
}

/// Deleting a picture would delete a circle with it, so a circle can't get the picture in the meantime.
#[sqlx::test]
async fn a_circle_cant_get_a_picture_that_is_being_deleted(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let fixtures = [Fixture::User, Fixture::Image, Fixture::Circle];
    let (_app, db) = initialize_server_and_get_db(&fixtures, &[], pool_opts, conn_opts).await;
    let picture = ImageId("8a473dd6-ffaa-11eb-86a5-dba3538e5a15".parse()?);
    let mut deleting = db.begin().await?;
    assert!(images::lock(&mut deleting, USER, picture).await?);
    let mut other = db.begin().await?;
    sqlx::query("set local lock_timeout = '200ms'")
        .execute(&mut *other)
        .await?;
    let taken = sqlx::query("update circle set image = $1")
        .bind(picture.0)
        .execute(&mut *other)
        .await;
    let code = taken
        .err()
        .and_then(|e| Some(e.as_database_error()?.code()?.into_owned()));
    assert_eq!(code.as_deref(), Some("55P03"));
    Ok(())
}

/// The indexes only help while the query has the very expression that they are on.
#[sqlx::test]
async fn the_indexes_on_pictures_are_used(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let db = ji_cloud_api::db::get_test_pool(pool_opts, conn_opts).await?;
    let mut txn = db.begin().await?;
    sqlx::query("set local enable_seqscan = off")
        .execute(&mut *txn)
        .await?;
    for asset in ["jig", "course", "playlist", "resource"] {
        let sql = format!(
            "explain select id from {asset}_data_module where own_pictures_in(contents) @> array ['{}'::uuid]",
            PICTURE.0
        );
        let plan: Vec<String> = sqlx::query_scalar(AssertSqlSafe(sql))
            .fetch_all(&mut *txn)
            .await?;
        assert!(plan.join(" ").contains("_own_pictures_idx"), "{plan:?}");
    }
    Ok(())
}

/// A picture may be deleted when nothing uses it, so `db/image/user/uses.rs` has to know every place.
/// If this fails, a new place may hold people's pictures: look there first, and then add it here.
#[sqlx::test]
async fn every_place_that_can_hold_a_picture_is_known(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let db = ji_cloud_api::db::get_test_pool(pool_opts, conn_opts).await?;
    let found: Vec<String> = sqlx::query_scalar(
        "select table_name || '.' || column_name from information_schema.columns
         where table_schema = 'public' and (udt_name in ('json', 'jsonb') or column_name ~ 'image|picture')
         union
         select conrelid::regclass || ' refers to it' from pg_constraint
         where contype = 'f' and confrelid in ('user_image_library'::regclass, 'user_image_upload'::regclass)
         order by 1",
    )
    .fetch_all(&db)
    .await?;
    insta::assert_json_snapshot!("every_place_that_can_hold_a_picture", found);
    Ok(())
}
