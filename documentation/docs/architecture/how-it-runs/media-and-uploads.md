---
hide:
  - toc
---

# Media and uploads

Media reaches the product three ways: stock art synced from a Dropbox folder, uploads that pass through the API, and web images imported by URL. Everything is served from storage buckets behind Fastly; Postgres keeps only metadata and an upload status.

Related: [Background jobs](../operations/background-jobs.md) · [Architecture](../index.md) · [Search](search.md)

## Uploads through the API

[![Media and uploads: Uploads through the API](../../assets/diagrams/media-uploads-api.drawio.svg)](../../assets/diagrams/media-uploads-api.drawio.svg)

*Editable: open the .drawio.svg file in draw.io.*

## Stock media (set up by hand, per the docs)

[![Media and uploads: Stock media (set up by hand, per the docs)](../../assets/diagrams/media-stock.drawio.svg)](../../assets/diagrams/media-stock.drawio.svg)

!!! note "Source"
    This flow is described in the old setup notes; nothing in this repository runs it.

## Images from the web

[![Media and uploads: Images from the web](../../assets/diagrams/media-web-images.drawio.svg)](../../assets/diagrams/media-web-images.drawio.svg)

!!! note "Image sizes"
    `Canvas` 1920×1080, `Sticker` 1440×810, `UserProfile` 256×256; thumbnails 256×144. File names are fixed: `original.png`, `resized.png`, `thumbnail.png`, `animation.gif`, `audio.mp3`, `document.pdf`.

!!! note "Size limits"
    images and audio 30 MB, animations 40 MB, PDFs 10 MB. An upload that never finishes is deleted after 3 days by the media-clean job.

!!! note "Three libraries"
    global (admin-curated, tagged, searchable through Algolia), user (one user's own files) and web (imported by URL).

!!! note "Thumbnails share the bucket"
    [module](../product/glossary.md#module) screenshots land in `screenshot/{asset}/{module}/full.jpg` and `thumb.jpg`. Anyone can open them, so JIGs that students make never get one. Their cards show the activity itself, opened with the viewer's pass and `screenshot=true` (`first_screen` in `frontend/apps/crates/components/src/kidzone/student_jig.rs`).

## Images made with AI

Admins can edit a copy of a library image with AI ("Edit a copy with AI" on Label Images; routes in the [API contract map](../product/api-contract-map.md)). Which image service makes a picture is decided in one place, the image dispatch module (`service/image_dispatch.rs`), so any feature can ask to *edit* or *create* a picture without knowing the services:

- **Edit** (change a colour, add or remove something, restyle, keep the rest) goes to **Gemini**, only when `GEMINI_API_KEY` is set. A transparent sticker asks for a transparent background.
- **Create** (a brand-new picture from a prompt alone) goes to **Recraft** generate, only when `RECRAFT_API_KEY` is set. For a transparent sticker the result is handed, as a Recraft-hosted URL, straight to Recraft remove background (retried once).

Sizes: each job is asked for at its *target*, the size the new picture will be (by default exactly the size of the picture it's made from; the admin can ask for another). Gemini gets the aspect ratio nearest the target and 1K up to 1400 px on the long side, otherwise 2K (never 4K: Jigzi shows pictures at most 1920×1080); Recraft draws in the aspect ratio nearest the target. The services draw only fixed shapes and sizes, so every result is then fitted to exactly the target (scaled to cover, trimmed evenly from the centre). Sizing from the target, never from what a service drew last, keeps repeated edits from growing past the 15 MB Gemini fetches by URL; an AI-edit library original over that is sent as the library's resized copy instead.

The services fetch pictures by URL (a public or presigned one); no picture passes through the API on the way in. Each call returns what it made and its cost: the service's own figure, or the listed price when a failed call may still have been charged. The AI-edit turn records each call in its run as it goes; a one-shot caller uses `create_image` or `edit_image`. Handlers build the services with `ImageDispatch::from_settings`. Each service is optional (Gemini needs `GEMINI_API_KEY`, Recraft `RECRAFT_API_KEY`), so a feature checks `can_edit` or `can_create` for what it needs: "Edit a copy with AI" answers 501 without Gemini, while a create-only feature needs only Recraft. A job for a service that isn't configured fails at no cost. The keys are in [.env and secrets](../../getting-started/env.md).

## Where this lives in the code

- [`backend/api/src/service/image_dispatch.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/service/image_dispatch.rs) (which service edits or creates, one call, its cost)
- [`backend/api/src/service/image_ai_edit.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/service/image_ai_edit.rs) ("Edit a copy with AI")
- [`shared/rust/src/media.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/shared/rust/src/media.rs) (`media_key`, `FileKind`, `MediaLibrary`)
- [`backend/api/src/service/upload.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/service/upload.rs)
- [`backend/api/src/service/s3.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/service/s3.rs)
- [`backend/api/src/service/storage.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/service/storage.rs)
- [`backend/api/src/image_ops.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/image_ops.rs)
- [`shared/rust/src/domain/image.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/shared/rust/src/domain/image.rs) (`ImageSize`)
- [`backend/ji_core/src/config.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/ji_core/src/config.rs) (size limits)
- [`backend/api/src/http/endpoints/image.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/http/endpoints/image.rs)
- [`backend/api/src/http/endpoints/media.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/http/endpoints/media.rs)
- [`backend/api/src/http/endpoints/search.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/http/endpoints/search.rs)
- [`backend/api/src/db/media.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/db/media.rs)
- [`backend/api/src/image_search.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/image_search.rs)

*Checked against the code at commit 3f232e6 (2026-12-17), and updated for later changes up to commit dcf516d.*
