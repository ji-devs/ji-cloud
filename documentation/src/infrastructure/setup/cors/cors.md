# CORS

## Servers

The API and pages servers allow the origins in `CORS_ORIGINS` (`backend/ji_core/src/config.rs`), applied in `backend/api/src/http/cors.rs` and `backend/pages/src/server/cors.rs`. When running locally, any origin is allowed.

## Buckets

The bucket CORS settings are in `frontend/build-utils/storage-{frontend,uploads,media,legacy}-cors.json`. `npm run cors` in `frontend/build-utils` applies all of them with `gsutil` (or `npm run _cors:media` and so on, for one).

To check what's set on a bucket: `node ./src/cors.cjs --media --get` (or `--frontend-release`, `--uploads-sandbox`, ...).
