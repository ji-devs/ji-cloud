# Search

Search uses [Algolia](https://www.algolia.com/), with one index each for media, JIGs, resources, playlists, circles, users, public users and courses (`backend/api/src/algolia.rs`).
{ .lead }

## Searching

The frontend calls the API's search endpoints, such as `GET /v1/jig?q=...`, and the API queries Algolia. The frontend also reports click and conversion events straight to Algolia Insights (`frontend/src/lib/algolia-events.ts`).

`POST /v1/search/key` can hand out a 15-minute, per-user Algolia key derived from `ALGOLIA_FRONTEND_SEARCH_KEY`, but the frontend doesn't currently use it.

## Keeping the indexes up to date

- **Settings:** on startup, the API applies the index settings in `backend/api/src/algolia/migration.rs` if they've changed.
- **Records:** the `update-algolia` [scheduled job](../operations/google-cloud.md#scheduled-jobs) pushes rows that are published but never synced, or changed since their last sync (`last_synced_at`), up to 100 of each type per run.

In a JIG search, JIGs with exactly the name searched for come first, then the searcher's own (`JigsToPutFirst`), before anything else in the index's ranking. The rest of the ranking (rating, plays, likes and date before how well the words match) is set in Algolia's dashboard.

JIG search also searches the text inside activities: see [Search inside JIGs](search-inside-jigs.md).

## Image search

Web image search in the editors uses Pixabay (`backend/api/src/image_search.rs`, `PIXABAY_SEARCH_KEY`).

!!! note
    If the Algolia secrets are missing, the API starts without search. See [.env and secrets](../getting-started/env.md).
