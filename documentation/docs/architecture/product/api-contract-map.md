---
hide:
  - toc
---

# API contract map

340 endpoints are defined once in `shared/rust/src/api/endpoints` as `ApiEndpoint` types (request, response, path, error, method). The API implements them, and the frontend calls them through [TypeScript generated from them](../../frontend/contract.md), so a breaking change becomes a compile error on both sides. The two sides still ship separately. Seven more routes (the Stripe webhook, four scheduler jobs and the two that run the checks of a Custom Activity and of its source) exist only in the API, and four endpoints (`Cover` and `DeleteAll` of JIGs and of resources) are defined but have no route in it.

Related: [Auth](../how-it-runs/auth.md) · [Route map](route-map.md) · [Code dependencies](../code/crate-dependencies.md)

[![API contract map](../../assets/diagrams/api-contract-flow.drawio.svg)](../../assets/diagrams/api-contract-flow.drawio.svg)

*Editable: open the .drawio.svg file in draw.io.*

| Area | Endpoints | Main callers | Watch out for |
|---|---:|---|---|
| JIGs | 41 | `asset/edit`, `asset/play`, home, community, classroom, kids, admin | includes codes (8), curation, reports |
| Modules | 5 | module editors and players (through the module shell), `asset/edit` | body is the shared Body enum as JSON |
| Playlists | 18 | `asset/edit`, `asset/play`, home, community, admin | were called courses before May 2023 |
| Courses | 17 | `asset/edit`, `asset/play`, community, admin | were called `pro_dev`; units add 5 |
| Resources | 29 | `asset/edit`, home, community, admin | includes additional resources, curation, reports |
| Media | 39 | `asset/edit`, admin, module editors | images 20, audio 5, animation 4, pdf 5, media 5 |
| Users & sign-in | 37 | user, community, most other pages | session 4, user 11, profile / colors / fonts 12, public users 10 |
| Billing & accounts | 12 | user, admin | Stripe-backed |
| Community | 10 | community | circles |
| KidZone | 42 | classroom, kids | classes 23 (teachers), students 19 |
| Admin & config | 39 | admin | admin 21, categories 4, locale 7, meta 1, visibility 3, [limits](../../backend/limits.md) 3 |
| Search | 2 | module editors (web images in the image picker) | the other one hands out Algolia search keys; the frontend doesn't use it |
| Tracing alphabets | 8 | `module/tracing/edit` | shared by every teacher; only the creator or an admin edits; admins hide |
| Generate with AI (images) | 5 | module editors (image picker), admin | any signed-in user, up to the daily [limits](../../backend/limits.md); the settings (`/v1/admin/image-generation-settings`) are admin only; 429 when one is reached; 422 for unsuitable content; 501 without `RECRAFT_API_KEY` or `ANTHROPIC_API_KEY`; generating happens inside the request, usually in 10 to 20 seconds |
| Edit a copy with AI (images) | 10 | admin (Label Images) | `ManageImage`; Claude dispatches each change to Gemini (edits) or Recraft (brand-new pictures, optional), which fetch pictures by URL; 501 without S3, `ANTHROPIC_API_KEY` or `GEMINI_API_KEY`; `message` runs a whole assistant turn inside the request (8 MiB body for the mask); never writes to the source image |
| AI Creator & Assess & Review | 16 | `asset/edit` (AI Creator chat, question bank, settings), `asset/play`, classroom | chat, sources (file, link), build (in an empty JIG or a new one), `advance`, `approve` (after the teacher checks the questions), build status, cancel and suggestions under `/v1/ai-creator`; the question bank (draft, live, update, regenerate, shorten) and the Assess & Review settings and theme under `/v1/jig/{id}`; the model routes return 501 without `ANTHROPIC_API_KEY` (unless `AI_CREATOR_MOCK=1`) and are rate-limited per user; the live bank is public but hides the brief and sources from non-owners |
| Word Puzzles suggestions | 2 | `module/word-puzzles/edit` | call the Claude API; 501 without `ANTHROPIC_API_KEY`, 502 on upstream errors, [limited](../../backend/limits.md) per user and hour (in memory) |
| Say It | 2 | `module/say-it/play`, `module/say-it/edit` | `listen` hears what a student said, through Google Speech-to-Text, for everybody, also without an account: nothing is stored or logged; 501 without access to Google or while Say It is hidden from the person, 429 past the limits per network and for all together, 502 when Google fails. `suggest` calls the Claude API, with the same answers as Word Puzzles |
| [Custom Activities](../how-it-runs/html-packages.md) | 15 | `module/html-package/edit`, admin | files go straight to storage with signed addresses; the check runs from a queue, so the editor asks for the status; a [source](../how-it-runs/html-packages.md#the-source) only for who can edit the JIG; 501 without `ANTHROPIC_API_KEY` |

## How the route handlers check who's calling

Counted over the API's 339 routes.

| Check | Handlers |
|---|---:|
| Signed in (`TokenUser`) | 163 |
| Admin scope | 61 |
| No sign-in (public) | 38 |
| Optional sign-in | 32 |
| Other scopes (image, category…) | 24 |
| Student in KidZone (`TokenStudent`) | 13 |
| Sign-up / sign-in stage tokens | 4 |
| Cloud Scheduler token | 4 |

!!! warning "Stale docs"
    endpoint doc comments still mention `UserScope::ManageJig` and `ManageResource`, which no longer exist. Trust the handler's extractor, not the docs.

!!! note "Two layers"
    the extractor checks sign-in and [scope](glossary.md#scope); handlers that touch an [asset](glossary.md#asset) then call `db::<asset>::authz()` (the owner with `ManageSelfAsset`, or Admin / `AdminAsset`).

!!! warning "No sign-in needed"
    **No sign-in needed** for live reads, share URLs, JIG-code sessions, sign-up and password reset, and also for draft [module](glossary.md#module) and draft [course](glossary.md#course) reads (`GET …/draft`). A [student's JIG](../../backend/auth.md#jigs-students-make) is the exception: it always needs a pass.

## Where this lives in the code

- [`shared/rust/src/api/endpoints.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/shared/rust/src/api/endpoints.rs) (`ApiEndpoint`)
- [`shared/rust/src/api/endpoints/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/shared/rust/src/api/endpoints)
- [`backend/api/src/http/endpoints/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/backend/api/src/http/endpoints)
- [`backend/api/src/extractor.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/extractor.rs)

*Checked against the code on 2026-12-25.*
