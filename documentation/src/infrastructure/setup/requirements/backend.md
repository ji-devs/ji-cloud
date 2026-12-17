# Backend one-time setup

Needed to run the API (`backend/api`) or pages (`backend/pages`) server locally. For frontend-only work you don't need any of this: the frontend uses the sandbox API.

## Tools

- Rust nightly (from `rust-toolchain.toml`) and [cargo-make](https://github.com/sagiegurari/cargo-make)
- Optional: `cargo install cargo-watch` to rebuild on changes
- `cargo install sqlx-cli`: migrations and `cargo sqlx prepare`
- `cargo install cargo-insta`: snapshot tests in `backend/api`
- Docker, for Postgres (and optionally MinIO as a local S3)

Only for manual deploys or connecting to the cloud databases: the [Google Cloud SDK](https://cloud.google.com/sdk/docs/install), Docker `buildx`, and the v1 `cloud_sql_proxy` binary on your `PATH` (see [Database](../database/database.md)).

No OpenSSL or Postgres client libraries are needed: the servers use rustls, and sqlx is pure Rust.

## Run the API locally

1. Set up `.env` (see [.env](../config/dot_env.md)) and a database (see [Database](../database/database.md)).
2. `cd backend/api && cargo run -- local`. The server listens on `LOCAL_API_PORT` (e.g. 8080). For rebuild on change: `cargo watch -w . -w ../ji_core/src -w ../../shared/rust/src -x 'run -- local'`.
3. Point the frontend at it by setting `LOCAL_API_URL=http://localhost:<LOCAL_API_PORT>` and restarting the frontend dev server.

`cargo make dev` and `cargo make dev-proxy` in `backend/api` are broken: they watch `../../config/rust/src`, which no longer exists, and cargo-watch refuses to start.

See [Backend pipeline](../../engineering/pipelines/backend.md) for tests and deploys.
