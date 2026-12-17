# Database

Postgres, accessed with [sqlx](https://github.com/launchbadge/sqlx). Migrations are in `backend/api/migrations`, and the compile-time query data is in `backend/api/.sqlx` and `backend/pages/.sqlx`.

There are three targets:

- **local**: your own Postgres
- **sandbox**: Cloud SQL instance `ji-cloud-developer-sandbox:europe-west1:ji-cloud-004-sandbox`
- **release**: Cloud SQL instance `ji-cloud:europe-west1:ji-cloud-003`

(These constants are in `backend/ji_core/src/config.rs`.)

## Local

1. Start Postgres, e.g. as in `backend/api/README.md`:
    ```
    docker run -d --name postgres -p 5432:5432 -e POSTGRES_PASSWORD=password -e POSTGRES_DB=ji-jicloud-dev postgres:17
    ```
2. Set `DATABASE_URL` in `.env`, e.g. `postgres://postgres:password@localhost/ji-jicloud-dev`.
3. `cd backend/api && sqlx migrate run`.

After changing queries, run `cargo sqlx prepare` in `backend/api` (and `backend/pages`) so CI can build without a database.

`build-utils/db_local` has an older docker-compose setup (`cargo make db-local`, Postgres 12.3) that needs its own untracked `.env`; the commands above are simpler.

## Sandbox or release, through the proxy

1. Install the v1 `cloud_sql_proxy` binary and log in with an account that has Cloud SQL access.
2. In `build-utils`: `npm run cloud-sql-proxy-sandbox` (or `-release`). It listens on port 6432.
3. Run the server with the `sqlproxy` argument: `cargo run -- local sqlproxy` in `backend/api`. For the sandbox database, `cargo make dev-proxy` in `backend/api` starts the proxy and the server together. The user is `postgres`, the database `jicloud`, and the password `DB_PASS` comes from Secret Manager or `.env`.

## On Cloud Run

The servers connect through the Unix socket `/cloudsql/<instance>`. `INSTANCE_CONNECTION_NAME` and `DB_SOCKET_PATH` override the defaults.
