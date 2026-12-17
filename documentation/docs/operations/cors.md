# CORS

Which origins can call the servers and load files from the buckets.
{ .lead }

## Servers

The API and pages servers allow the origins in `CORS_ORIGINS` (`backend/ji_core/src/config.rs`), applied in `backend/api/src/http/cors.rs` and `backend/pages/src/server/cors.rs`. When running locally, any origin is allowed.

## Buckets

The bucket CORS settings are in `frontend/build-utils/storage-{frontend,uploads,media,legacy}-cors.json`. To apply them, from `frontend/build-utils`:

```sh
npm run cors          # all buckets
npm run _cors:media   # one bucket (also _cors:frontend, _cors:uploads, _cors:legacy)
```

To see what's currently set on a bucket:

```sh
node ./src/cors.cjs --media --get   # or --frontend-release, --uploads-sandbox, ...
```
