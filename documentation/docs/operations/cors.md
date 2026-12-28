# CORS

Which origins can call the servers and load files from the buckets.
{ .lead }

## Servers

The API and pages servers allow the origins in `CORS_ORIGINS` (`backend/ji_core/src/config.rs`), applied in `backend/api/src/http/cors.rs` and `backend/pages/src/server/cors.rs`. When running locally, any origin is allowed.

## Buckets

The bucket CORS settings are in `frontend/build-utils/storage-{frontend,uploads,media,legacy}-cors.json`. To apply them, from the repo root (it changes the live buckets, and needs a Google Cloud login):

```sh
node frontend/build-utils/cors.mjs --set            # all buckets
node frontend/build-utils/cors.mjs --media --set    # one bucket
```

To see what's currently set on a bucket:

```sh
node frontend/build-utils/cors.mjs --media --get
```

The buckets are `--frontend-release`, `--frontend-sandbox`, `--uploads-release`, `--uploads-sandbox`, `--media` and `--legacy`.
