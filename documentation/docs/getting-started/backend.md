# Backend setup

Only needed to run the API (`backend/api`) or pages (`backend/pages`) server on your machine. Frontend work doesn't need any of this.
{ .lead }

## Install the tools

Install Rust with [rustup](https://rustup.rs/). It picks the right version by itself, from `rust-toolchain.toml` in the repo root. Then:

```sh
cargo install cargo-watch systemfd sqlx-cli cargo-insta
```

and [Task](https://taskfile.dev/installation/), which runs the project's tasks.

| Tool | Used for |
|---|---|
| `task` | the project's tasks: run `task` in the repo root to list them, `task setup` to check your tools |
| `cargo-watch`, `systemfd` | `task api:dev`: rebuild and restart on changes, on port 8080 |
| `sqlx-cli` | migrations and `cargo sqlx prepare` |
| `cargo-insta` | the API's snapshot tests |

You also need **Docker**, for Postgres (and optionally MinIO as a local S3).

For manual deploys or the cloud databases only, add the [Google Cloud SDK](https://cloud.google.com/sdk/docs/install), Docker `buildx`, and the v1 `cloud_sql_proxy` binary on your `PATH`.

You don't need OpenSSL or Postgres client libraries: the servers use rustls, and sqlx is pure Rust.

## Run the API

1. Set up your [`.env`](env.md) and a [database](database.md).
2. Start the API. It rebuilds when the API, `backend/ji_core` or `shared/rust` changes:

    ```sh
    task api:dev
    ```

    Run it from the repo root. It listens on <http://localhost:8080>. To run it once without watching, use `cargo run -- local` in `backend/api`, which listens on `LOCAL_API_PORT`.

3. To use it from the frontend, set `LOCAL_API_URL=http://localhost:8080` in `.env` and restart the frontend dev server.

`task pages:dev` runs the pages server in the same way, also on port 8080, so run one of the two at a time.

| What you see | Why |
|---|---|
| `Address already in use` | something else, often the other server, listens on port 8080 |
| `systemfd: command not found` | run the `cargo install` line above |

Next: [tests, migrations and deploys](../backend/index.md).

*Checked against the code on 2026-12-25.*
