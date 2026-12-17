# Search

Search uses [Algolia](https://www.algolia.com/), with one index each for media, JIGs, resources, playlists, circles, users, public users and courses (`backend/api/src/algolia.rs`).

- **Index settings**: on startup, the API applies the index settings defined in `backend/api/src/algolia/migration.rs` if they changed.
- **Keeping indexes up to date**: the `update-algolia` scheduled job (see [Google Cloud](../../setup/google_cloud/google_cloud.md#scheduled-jobs)) pushes rows that are published but never synced, or changed since their last sync (`last_synced_at`), up to 100 per type per run.
- **Searching**: the frontend calls the API's search endpoints (e.g. `GET /v1/jig?q=...`), and the API queries Algolia. The frontend also reports click and conversion events straight to Algolia Insights (`frontend/apps/crates/utils/src/algolia_events.rs`). `POST /v1/search/key` can hand out a 15-minute per-user Algolia key derived from `ALGOLIA_FRONTEND_SEARCH_KEY`, but the frontend doesn't currently use it.
- **Web image search** in the editors uses Pixabay (`backend/api/src/image_search.rs`, `PIXABAY_SEARCH_KEY`).

If the Algolia secrets are missing, the API starts without search (see [.env](../../setup/config/dot_env.md)).
