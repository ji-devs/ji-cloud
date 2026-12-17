# Database

The backend uses Postgres through [sqlx](https://github.com/launchbadge/sqlx). You can run against your own Postgres, or connect to the sandbox or release database through a proxy.
{ .lead }

| Target | Database |
|---|---|
| local | your own Postgres, from `DATABASE_URL` |
| sandbox | Cloud SQL `ji-cloud-developer-sandbox:europe-west1:ji-cloud-004-sandbox` |
| release | Cloud SQL `ji-cloud:europe-west1:ji-cloud-003` |

Migrations are in `backend/api/migrations`. The instance names are in `backend/ji_core/src/config.rs`.

## A local database

1. Start Postgres:

    ```sh
    docker run -d --name postgres -p 5432:5432 \
      -e POSTGRES_PASSWORD=password -e POSTGRES_DB=ji-jicloud-dev postgres:17
    ```

2. Point `.env` at it:

    ```sh
    DATABASE_URL=postgres://postgres:password@localhost/ji-jicloud-dev
    ```

3. Create the schema:

    ```sh
    cd backend/api
    sqlx migrate run
    ```

`build-utils/db_local` has an older docker-compose setup (`cargo make db-local`, Postgres 12.3). It needs its own untracked `.env`, so the steps above are simpler.

## Sandbox or release, through the proxy

1. Install the v1 `cloud_sql_proxy` binary and log in with an account that has Cloud SQL access.
2. Start the proxy. It listens on port 6432:

    ```sh
    cd build-utils
    npm run cloud-sql-proxy-sandbox   # or cloud-sql-proxy-release
    ```

3. Run the server with the `sqlproxy` argument:

    ```sh
    cd backend/api
    cargo run -- local sqlproxy
    ```

For the sandbox database, `cargo make dev-proxy` in `backend/api` does steps 2 and 3 together. The proxy connection uses user `postgres` and database `jicloud`, with `DB_PASS` from Secret Manager or `.env`.

!!! note "On Cloud Run"
    The servers connect through the Unix socket `/cloudsql/<instance>`. `INSTANCE_CONNECTION_NAME` and `DB_SOCKET_PATH` override the defaults.
