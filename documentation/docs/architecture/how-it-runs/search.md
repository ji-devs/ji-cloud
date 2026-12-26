---
hide:
  - toc
---

# Search

Postgres is the source of truth and Algolia is a copy. A scheduled job pushes changed rows to the index; a search asks Algolia for matching ids and then reads the real rows from Postgres. Browse routes skip Algolia altogether.

Related: [Background jobs](../operations/background-jobs.md) · [Draft and live](draft-and-live.md) · [Database model](../code/database-model.md)

## Keeping the index current

[![Search: Keeping the index current](../../assets/diagrams/search-indexing.drawio.svg)](../../assets/diagrams/search-indexing.drawio.svg)

*Editable: open the .drawio.svg file in draw.io.*

## Answering a search

[![Search: Answering a search](../../assets/diagrams/search-query.drawio.svg)](../../assets/diagrams/search-query.drawio.svg)

!!! note "Search vs. browse"
    GET `/v1/jig` is Algolia-backed; GET `/v1/jig/browse` (and the other `…/browse` routes) reads Postgres directly and never touches the index.

!!! note "What is searched"
    besides names, descriptions and tags, the JIG index holds the text inside a JIG's activities (`jig_data_content_text`) and its translations.
    The translations of names and descriptions into every language share one field, and the English ones are also in `translated_english`. A search in English looks only there first, so that "monster" doesn't find Swedish patterns (`backend/api/src/db/search_language.rs`).

!!! note "Index settings are code"
    `algolia/migration.rs` holds them; a hash per index sits in `algolia_index_settings` and the API re-applies changed settings at start.

!!! warning "Lag and privacy"
    a published change is searchable only after the next scheduler run. Privacy level is stored as a tag in the index and used to filter public searches.

!!! note "Also Algolia"
    trending [JIGs](../product/glossary.md#jig) come from Algolia Recommend (cached 1 hour), the player sends view and finish events to Algolia Insights, and POST `/v1/search/key` mints a 15-minute frontend key, which nothing in the frontend uses now. Without `ALGOLIA_*` settings, search routes answer 501.

## Where this lives in the code

- [`backend/api/src/algolia.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/algolia.rs) (`Manager`, the `update_*` and `search_*` functions, `migrate`)
- [`backend/api/src/algolia/migration.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/algolia/migration.rs)
- [`backend/api/src/http/endpoints/search.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/http/endpoints/search.rs)
- [`backend/api/src/http/endpoints/jig.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/http/endpoints/jig.rs) (`search` and `browse`)
- [`backend/api/src/trending.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/trending.rs)
- [`frontend/src/lib/algolia-events.ts`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/src/lib/algolia-events.ts)

*Checked against the code on 2026-12-25.*
