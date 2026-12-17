# Internal tooling and utils

- `frontend/build-utils`: part of every local frontend run: it writes each app's dev `index.html` (`npm run local-dev-files`), runs the local media server, and holds the bucket CORS configs (see [CORS](../../setup/cors/cors.md)).

The rest are ad-hoc tools; none of them run in CI. Read the code before using one.

- `build-utils/db_local`: an older docker-compose Postgres (see [Database](../../setup/database/database.md)).
- `build-utils/batch-tag`, `build-utils/batch-user-jigs`: one-off batch jobs against the API (e.g. queue screenshots for all of a user's JIGs).
- `build-utils/legacy-player`: exploratory scripts from the legacy JIG migration.
- `backend/util`: `media-refresh`, `s3-key-migrate` and `cloud-fn-sticker-resize`, one-off maintenance tools.
- `build-utils/image-upload` and `frontend/build-utils/templates-builder` depend on a `config/rust` crate that no longer exists, so they don't build.
