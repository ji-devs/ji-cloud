# Internal tooling

Scripts and tools outside the apps and servers.
{ .lead }

## Used every day

`frontend/build-utils` is part of every local frontend run. It writes each app's dev `index.html` (`npm run local-dev-files`), runs the local media server, and holds the bucket [CORS](../operations/cors.md) configs.

## Ad-hoc tools

None of these run in CI. Read the code before using one.

- `build-utils/db_local`: an older docker-compose Postgres (see [Database](../getting-started/database.md)).
- `build-utils/batch-tag`, `build-utils/batch-user-jigs`: one-off batch jobs against the API (e.g. queue screenshots for all of a user's JIGs).
- `build-utils/legacy-player`: exploratory scripts from the legacy JIG migration.
- `backend/util`: `media-refresh`, `s3-key-migrate` and `cloud-fn-sticker-resize`, one-off maintenance tools.

!!! warning "Broken"
    `build-utils/image-upload` and `frontend/build-utils/templates-builder` depend on a `config/rust` crate that no longer exists, so they don't build.
