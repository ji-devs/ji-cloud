---
hide:
  - toc
---

# Database model

108 tables, rebuilt here by running all 209 migrations (the API applies pending ones itself at every start). Every [asset](../product/glossary.md#asset) ([JIG](../product/glossary.md#jig), [playlist](../product/glossary.md#playlist), [course](../product/glossary.md#course), [resource](../product/glossary.md#resource)) is a thin row pointing at two copies of its content, a draft and a live one, and each copy owns its [modules](../product/glossary.md#module) and tags. Learn the JIG version and the other three read the same.

Related: [Draft and live](../how-it-runs/draft-and-live.md) · [Glossary](../product/glossary.md) · [Billing and plans](../product/billing-and-plans.md) · [Search](../how-it-runs/search.md)

[![Database model](../../assets/diagrams/database-model.drawio.svg)](../../assets/diagrams/database-model.drawio.svg)

*Editable: open the .drawio.svg file in draw.io.*

!!! warning "Naming trap"
    the old course tables were renamed to playlist (May 2023), then `pro_dev` became course (June 2023). Older migrations and comments use the previous names.

!!! warning "Triggers do real work"
    `*_update_on_draft` sets `live_up_to_date` = false, `*_update_on_publish` sets it back, and `bump_*` triggers move `updated_at` so the search sync picks rows up.

## Where this lives in the code

- [`backend/api/migrations/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/backend/api/migrations) (the schema is what all 209 migrations produce; to see it, run them in order against an empty Postgres)
- [`backend/api/src/db.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/db.rs) (`sqlx::migrate!` at startup)
- [`backend/api/migrations/20220916183631_add-asset-up-to-date-flag.sql`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/migrations/20220916183631_add-asset-up-to-date-flag.sql) (the `live_up_to_date` triggers)
- [`backend/api/migrations/20230529201658_rename_course_to_playlist.sql`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/migrations/20230529201658_rename_course_to_playlist.sql)
- [`backend/api/migrations/20230602140256_rename_pro_dev_to_course.sql`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/migrations/20230602140256_rename_pro_dev_to_course.sql)

*Checked against the code at commit 3f232e6 (2026-12-17).*
