# Running, testing and deploying

The day-to-day workflow for the API (`backend/api`) and the pages server (`backend/pages`). For installing the tools, see [Backend setup](../getting-started/backend.md).
{ .lead }

## Run locally

=== "API"

    ```sh
    task api:dev
    ```

    From the repo root. Watches `backend/api`, `backend/ji_core` and `shared/rust`, and restarts on port 8080. `task api:dev-proxy` does the same against the sandbox database, through the [proxy](../getting-started/database.md#sandbox-or-release-through-the-proxy).

=== "Pages server"

    ```sh
    task pages:dev
    ```

    From the repo root. The same watching, also on port 8080, so run it when the API isn't running. Or use `cargo run -- local`, which listens on `LOCAL_PAGES_PORT`.

The first argument to the server chooses its target: `local`, `sandbox` or `release`.

## Change the database

1. Add a migration:

    ```sh
    cd backend/api
    sqlx migrate add <name>
    sqlx migrate run
    ```

2. After changing any `query!`, refresh the offline query data, in `backend/api` and, if affected, `backend/pages`:

    ```sh
    cargo sqlx prepare
    ```

3. Commit the updated `.sqlx/` folder. CI builds without a database, so it relies on it.

## Run the tests

`task api:test` runs the API tests. They need a Postgres (`DATABASE_URL`) and use [insta](https://insta.rs) snapshots. `cargo insta review` updates the snapshots, and `backend/api/README.md` has the details.

!!! note
    CI doesn't run the tests at the moment.

## Pull requests and deploys

- **Pull request:** `backend-api-pr.yml` and `backend-pages-pr.yml` run `cargo fmt --check` and `cargo check`.
- **Push to `sandbox` or `master`:** `backend-api.yml` and `backend-pages.yml` build the Docker images and deploy them to Cloud Run. See [CI/CD](../operations/ci-cd.md).
