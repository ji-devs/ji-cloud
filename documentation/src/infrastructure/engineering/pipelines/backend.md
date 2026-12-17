# Backend pipeline

For the one-time setup, see [Backend setup](../../setup/requirements/backend.md).

## Run locally

- **API**: `cd backend/api && cargo run -- local`, which listens on `LOCAL_API_PORT` (add `cargo watch` to rebuild on change, see [Backend setup](../../setup/requirements/backend.md)). Use `cargo run -- local sqlproxy` to use a cloud database through the proxy (see [Database](../../setup/database/database.md)). The `cargo make dev` and `dev-proxy` tasks are broken (they watch a removed `config/rust` path).
- **Pages**: `cd backend/pages && cargo run -- local`, which listens on `LOCAL_PAGES_PORT`. Its `cargo make dev-noquiet` task is broken.

The first argument chooses the target: `local`, `sandbox` or `release` (`backend/ji_core/src/settings.rs`).

## Database changes

Add a migration in `backend/api/migrations` (`sqlx migrate add <name>`), run it with `sqlx migrate run`, and after changing any `query!` run `cargo sqlx prepare` (in `backend/api` and, if affected, `backend/pages`). Commit the updated `.sqlx/` files, since CI builds without a database.

## Tests

API tests need a Postgres (`DATABASE_URL`) and use [insta](https://insta.rs) snapshots; see `backend/api/README.md`. `cargo insta review` updates the snapshots. CI doesn't run the tests at the moment.

## Pull requests and deploys

- On a pull request, `backend-api-pr.yml` and `backend-pages-pr.yml` run `cargo fmt --check` and `cargo check`.
- On a push to `sandbox` or `master`, `backend-api.yml` and `backend-pages.yml` build the Docker images and deploy them to Cloud Run (see [CI/CD](../../setup/ci-cd/ci_cd.md)). Note that `backend-pages.yml` still watches the old `backend/_core` path, so a change only to `backend/ji_core` doesn't redeploy the pages server.
