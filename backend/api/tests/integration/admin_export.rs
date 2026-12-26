use macros::test_service;
use sqlx::postgres::{PgConnectOptions, PgPoolOptions};

use crate::{
    fixture::Fixture,
    helpers::{setup_service, LoginExt},
};

#[test_service(
    setup = "setup_service",
    fixtures(
        "Fixture::MetaKinds",
        "Fixture::User",
        "Fixture::Jig",
        "Fixture::Playlist"
    )
)]
async fn exports_are_excel_files(port: u16) -> anyhow::Result<()> {
    let client = reqwest::Client::new();

    for (path, name) in [
        ("users?date_filter_type=onlynew", "users.xlsx"),
        ("jigs", "jigs.xlsx"),
        ("playlists", "playlists.xlsx"),
    ] {
        let resp = client
            .get(&format!("http://0.0.0.0:{}/v1/admin/export/{}", port, path))
            .login()
            .send()
            .await?
            .error_for_status()?;

        assert_eq!(
            resp.headers()["content-type"],
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        );
        assert_eq!(
            resp.headers()["content-disposition"],
            format!("attachment; filename=\"{}\"", name)
        );
        assert!(resp.bytes().await?.starts_with(b"PK"));
    }

    Ok(())
}
