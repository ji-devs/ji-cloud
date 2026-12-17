# .env

All local configuration lives in one git-ignored `.env` file in the repo root. It's read by the backend servers (`dotenv`), by `cargo make` in `frontend/apps` (`env_files`), and by the frontend rollup configs.

Get the team `.env` from a teammate. `.env.sample` lists most variables with comments, but no secret values, and it's partly stale (see below).

## Frontend variables

The `LOCAL_*` URLs, `LOCAL_API_AUTH_OVERRIDE`, `LOCAL_CDN_MEDIA_DIR` and `FONTAWESOME_NPM_AUTH_TOKEN` are covered in [Frontend setup](../requirements/frontend.md). `bash .claude/skills/frontend-dev/scripts/setup.sh` checks them.

## Backend secrets: Secret Manager or `.env`

The servers read their secrets (database password, `TOKEN_SECRET`, Algolia, SendGrid, Stripe, Google OAuth, ...; the full list is in `backend/ji_core/src/env/keys.rs`) in one of two ways:

- **Default: from Google Secret Manager**, using the secret of the same name in the project (`projects/<project>/secrets/<NAME>/versions/latest`). Locally, the credentials come from the service-account JSON file that `GOOGLE_APPLICATION_CREDENTIALS_DEV_SANDBOX` points to (for the `local` and `sandbox` targets) or `GOOGLE_APPLICATION_CREDENTIALS_DEV_RELEASE` (for `release`). By convention these files live in a git-ignored `_secret-keys/` folder in the repo root. On Cloud Run, the service's own account is used.
- **With `DISABLE_GOOGLE_CLOUD=true`: from `.env`**, using the same names. `PROJECT_ID` is then required too.

Required: `TOKEN_SECRET` (32 bytes, hex) and, except with a local database, `DB_PASS`. The rest are optional: if one is missing, the server logs a warning and disables that feature (search, email, payments, ...).

A minimal fully-local setup is `DISABLE_GOOGLE_CLOUD=true`, `PROJECT_ID`, `TOKEN_SECRET`, `DATABASE_URL` and the three ports below; everything else is optional.

Running a server locally also requires `LOCAL_API_PORT`, `LOCAL_PAGES_PORT` and `LOCAL_MEDIA_TRANSFORM_PORT`. The last one is a leftover of the removed media-watch service, but `backend/ji_core/src/settings.rs` still requires it.

## Known gaps in `.env.sample`

It still lists variables nothing reads any more (`GOOGLE_EVENTARC_*`, `BING_SEARCH_KEY`, `SENTRY_DSN_API`, `DEV_AUTH`), and it lacks some that the code does read (`ALGOLIA_USER_INDEX`, `EMAIL_INFO_ADDRESS`, `EMAIL_RESET_TEMPLATE`, `STRIPE_*`, `BLOCKED_SIGNUP_COUNTRIES`, `FONTAWESOME_NPM_AUTH_TOKEN`). `backend/ji_core/src/env/keys.rs` is the source of truth.
