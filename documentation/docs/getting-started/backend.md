# Backend setup

Only needed to run the API (`backend/api`) or pages (`backend/pages`) server on your machine. Frontend work doesn't need any of this.
{ .lead }

## Install the tools

```sh
cargo install cargo-make cargo-watch systemfd sqlx-cli cargo-insta
```

| Tool | Used for |
|---|---|
| `cargo-make` | the project's tasks |
| `cargo-watch`, `systemfd` | `cargo make dev`: rebuild and restart on changes, on port 8080 |
| `sqlx-cli` | migrations and `cargo sqlx prepare` |
| `cargo-insta` | the API's snapshot tests |

You also need **Docker**, for Postgres (and optionally MinIO as a local S3).

For manual deploys or the cloud databases only, add the [Google Cloud SDK](https://cloud.google.com/sdk/docs/install), Docker `buildx`, and the v1 `cloud_sql_proxy` binary on your `PATH`.

You don't need OpenSSL or Postgres client libraries: the servers use rustls, and sqlx is pure Rust.

## Run the API

1. Set up your [`.env`](env.md) and a [database](database.md).
2. Start the API. It rebuilds when the API, `backend/ji_core` or `shared/rust` changes:

    ```sh
    cd backend/api
    cargo make dev
    ```

    It listens on <http://localhost:8080>. To run it once without watching, use `cargo run -- local`, which listens on `LOCAL_API_PORT`.

3. To use it from the frontend, set `LOCAL_API_URL=http://localhost:8080` in `.env` and restart the frontend dev server.

Next: [tests, migrations and deploys](../backend/index.md).
