---
hide:
  - toc
---

# Draft and live

Editors only ever touch the draft. Publishing clones the draft into a brand-new live row and deletes the old one, so anything pointing at a live row id goes stale on every publish. Database triggers keep `live_up_to_date` honest. [Playlists](../product/glossary.md#playlist), [courses](../product/glossary.md#course) and [resources](../product/glossary.md#resource) follow the same steps with their own `clone_data`.

Related: [Database model](../code/database-model.md) · [Search](search.md) · [Billing and plans](../product/billing-and-plans.md) · [Developing a module](../code/module-development.md)

[![Draft and live](../../assets/diagrams/draft-and-live-lifecycle.drawio.svg)](../../assets/diagrams/draft-and-live-lifecycle.drawio.svg)

*Editable: open the .drawio.svg file in draw.io.*

## Who reads which copy

### Draft

- JIG editor and module editors (save on every change)
- Preview player (`?draft_or_live=draft`), allowed through the owner's cookie
- Duplicating a JIG (`clone_jig`) copies both draft and live

### Live

- Public play and signed share links
- Algolia search: syncs live rows where `updated_at` > `last_synced_at`
- Playlists and courses that include the JIG

## Gotchas for refactors

!!! warning "Live row ids change"
    Live row ids change on every publish: reference `jig.id` or a [module](../product/glossary.md#module)'s `stable_id`, never `jig_data.id`.

!!! warning "Stable ids"
    `stable_id` carries a module's identity from the draft to the live copy; [JIG codes](../product/glossary.md#jig-code), play sessions and the [links](../product/glossary.md#link) of a menu rely on it. Duplicating a JIG gives its modules new ones, so `clone_data` rewrites the links (`db/jig/links.rs`). Do the same for any other content that names a module.

!!! warning "Publish checks"
    Publish checks the author's JIG limit, but the "all modules complete" check is commented out, so empty JIGs can go live.

!!! warning "Students' JIGs"
    A JIG that a student makes has only a draft and can't be published or duplicated. See [JIGs students make](../../backend/auth.md#jigs-students-make).

!!! warning "Triggers, not Rust"
    `live_up_to_date` is maintained by Postgres triggers, not Rust code: grep the migrations, not the API.

## Where this lives in the code

- [`backend/api/src/db/jig.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/db/jig.rs) (`create`, `publish_draft_to_live`, `clone_data`, `clone_jig`, `within_jig_limit`)
- [`shared/rust/src/api/endpoints/jig.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/shared/rust/src/api/endpoints/jig.rs) (the lifecycle doc comment on `Create`)
- [`backend/api/migrations/20220916183631_add-asset-up-to-date-flag.sql`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/migrations/20220916183631_add-asset-up-to-date-flag.sql)
- [`backend/api/src/algolia.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/algolia.rs) (`update_jigs`)
- [`backend/api/src/db/playlist.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/db/playlist.rs)
- [`backend/api/src/db/course.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/db/course.rs)
- [`backend/api/src/db/resource.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/db/resource.rs)

*Checked against the code on 2026-12-25.*
