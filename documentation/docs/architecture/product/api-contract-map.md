---
hide:
  - toc
---

# API contract map

277 endpoints are defined once in `shared/rust/src/api/endpoints` as `ApiEndpoint` types (request, response, path, error, method). The API implements them and the WASM apps call them through the same types, so a breaking change becomes a compile error on both sides, but only if both are rebuilt and shipped together. Five more routes (the Stripe webhook and four scheduler jobs) exist only in the API.

Related: [Auth](../how-it-runs/auth.md) · [Route map](route-map.md) · [Crate dependencies](../code/crate-dependencies.md)

[![API contract map](../../assets/diagrams/api-contract-flow.drawio.svg)](../../assets/diagrams/api-contract-flow.drawio.svg)

*Editable: open the .drawio.svg file in draw.io.*

| Area | Endpoints | Main callers | Watch out for |
|---|---:|---|---|
| JIGs | 41 | `asset/edit`, `asset/play`, home, community, classroom, kids, admin | includes codes (8), curation, reports |
| Modules | 5 | module editors (through components) | body is the shared Body enum as JSON |
| Playlists | 18 | `asset/edit`, `asset/play`, home, community, admin | were called courses before May 2023 |
| Courses | 17 | `asset/edit`, `asset/play`, community, admin | were called `pro_dev`; units add 5 |
| Resources | 29 | `asset/edit`, home, community, admin | includes additional resources, curation, reports |
| Media | 39 | `asset/edit`, admin, components | images 20, audio 5, animation 4, pdf 5, media 5 |
| Users & sign-in | 37 | user, components, community | session 4, user 11, profile / colors / fonts 12, public users 10 |
| Billing & accounts | 12 | user, admin | Stripe-backed |
| Community | 10 | community | circles |
| Admin & config | 31 | admin | admin 19, categories 4, locale 7, meta 1 |
| Search | 2 | home, components | hands out Algolia search keys |
| Tracing alphabets | 8 | `module/tracing/edit` | shared by every teacher; only the creator or an admin edits; admins hide |
| Generate with AI (images) | 5 | components (image picker), admin | any signed-in user, no limit, like web image search; the settings (`/v1/admin/image-generation-settings`) are admin only; 422 for unsuitable content; 501 without `RECRAFT_API_KEY` or `ANTHROPIC_API_KEY`; generating takes up to a few minutes inside the request |
| Edit a copy with AI (images) | 10 | admin (Label Images) | `ManageImage`; Claude dispatches each change to Gemini (edits) or Recraft (brand-new pictures, optional), which fetch pictures by URL; 501 without S3, `ANTHROPIC_API_KEY` or `GEMINI_API_KEY`; `message` runs a whole assistant turn inside the request (8 MiB body for the mask); never writes to the source image |
| AI Creator & Assess & Review | 16 | `asset/edit` (AI Creator chat, question bank, settings), `asset/play`, classroom | chat, sources (file, link), build (in an empty JIG or a new one), `advance`, `approve` (after the teacher checks the questions), build status, cancel and suggestions under `/v1/ai-creator`; the question bank (draft, live, update, regenerate, shorten) and the Assess & Review settings and theme under `/v1/jig/{id}`; the model routes return 501 without `ANTHROPIC_API_KEY` (unless `AI_CREATOR_MOCK=1`) and are rate-limited per user; the live bank is public but hides the brief and sources from non-owners |
| Word Puzzles suggestions | 2 | `module/word-puzzles/edit` | call the Claude API; 501 without `ANTHROPIC_API_KEY`, 502 on upstream errors, 30 calls per user per hour (in memory) |

## How the 263 route handlers check who's calling

| Check | Handlers |
|---|---:|
| Signed in (`TokenUser`) | 120 |
| Admin scope | 49 |
| No sign-in (public) | 32 |
| Optional sign-in | 30 |
| Other scopes (image, category…) | 24 |
| Sign-up / sign-in stage tokens | 4 |
| Cloud Scheduler token | 4 |

!!! warning "Stale docs"
    endpoint doc comments still mention `UserScope::ManageJig` and `ManageResource`, which no longer exist. Trust the handler's extractor, not the docs.

!!! note "Two layers"
    the extractor checks sign-in and [scope](glossary.md#scope); handlers that touch an [asset](glossary.md#asset) then call `db::<asset>::authz()` (the owner with `ManageSelfAsset`, or Admin / `AdminAsset`).

!!! warning "No sign-in needed"
    **No sign-in needed** for live reads, share URLs, JIG-code sessions, sign-up and password reset, and also for draft [module](glossary.md#module) and draft [course](glossary.md#course) reads (`GET …/draft`).

## Where this lives in the code

- [`shared/rust/src/api/endpoints.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/shared/rust/src/api/endpoints.rs) (`ApiEndpoint`)
- [`shared/rust/src/api/endpoints/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/shared/rust/src/api/endpoints)
- [`backend/api/src/http/endpoints/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/backend/api/src/http/endpoints)
- [`backend/api/src/extractor.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/extractor.rs)

*Checked against the code at commit 3f232e6 (2026-12-17), and updated for later changes up to commit dcf516d.*
