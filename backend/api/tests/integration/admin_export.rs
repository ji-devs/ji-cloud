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
async fn exports_are_files_with_a_header(port: u16) -> anyhow::Result<()> {
    let client = reqwest::Client::new();

    for (path, columns) in [
        ("users?date_filter_type=onlynew", "id\tusername\temail\t"),
        ("jigs", "id\tdescription\tdisplay_name\t"),
        ("playlists", "id\t"),
    ] {
        let resp = client
            .get(&format!("http://0.0.0.0:{}/v1/admin/export/{}", port, path))
            .login()
            .send()
            .await?
            .error_for_status()?;

        assert_eq!(resp.headers()["content-type"], "text/csv; charset=utf-8");
        let text = resp.text().await?;
        assert!(text.starts_with(columns), "{}: {}", path, text);
        assert!(text.lines().count() > 1, "{}: {}", path, text);
    }

    Ok(())
}
