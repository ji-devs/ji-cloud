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
    `Canvas` 1920×1080, `Sticker` 1440×810, `UserProfile` 256×256; thumbnails 256×144. A picture that a user uploads as a background keeps its proportions within the `Canvas` size. File names are fixed: `original.png`, `resized.png`, `thumbnail.png`, `animation.gif`, `audio.mp3`, `document.pdf`.

!!! note "Size limits"
    images and audio 30 MB, animations 40 MB, PDFs 10 MB. An upload that never finishes is deleted after 3 days by the media-clean job. The same job deletes pictures and recordings of KidZone students that no JIG has used for a day.

!!! note "Three libraries"
    global (admin-curated, tagged, searchable through Algolia), user (one user's own files) and web (imported by URL).

!!! note "Thumbnails share the bucket"
    [module](../product/glossary.md#module) screenshots land in `screenshot/{asset}/{module}/full.jpg` and `thumb.jpg`. Anyone can open them, so JIGs that students make never get one. Their cards show the activity itself, opened with the viewer's pass and `screenshot=true` (`frontend/src/ui/kidzone/first-screen.tsx`).

## Images made with AI

Admins can edit a copy of a library image with AI ("Edit a copy with AI" on Label Images; routes in the [API contract map](../product/api-contract-map.md)). Which image service makes a picture is decided in one place, the image dispatch module (`service/image_dispatch.rs`), so any feature can ask to *edit* or *create* a picture without knowing the services:

- **Edit** (change a colour, add or remove something, restyle, keep the rest) goes to **Gemini**, only when `GEMINI_API_KEY` is set. A transparent sticker asks for a transparent background.
- **Create** (a brand-new picture from a prompt alone) goes to **Recraft** generate, only when `RECRAFT_API_KEY` is set. For a transparent sticker the result is handed, as a Recraft-hosted URL, straight to Recraft remove background (retried once).

Sizes: each job is asked for at its *target*, the size the new picture will be (by default exactly the size of the picture it's made from; the admin can ask for another). Gemini gets the aspect ratio nearest the target and 1K up to 1400 px on the long side, otherwise 2K (never 4K: Jigzi shows pictures at most 1920×1080); Recraft draws in the aspect ratio nearest the target. The services draw only fixed shapes and sizes, so every result is then fitted to exactly the target (scaled to cover, trimmed evenly from the centre). Sizing from the target, never from what a service drew last, keeps repeated edits from growing past the 15 MB Gemini fetches by URL; an AI-edit library original over that is sent as the library's resized copy instead.

The services fetch pictures by URL (a public or presigned one); no picture passes through the API on the way in. Each call returns what it made and its cost: the service's own figure, or the listed price when a failed call may still have been charged. The AI-edit turn records each call in its run as it goes; a one-shot caller uses `create_image` or `edit_image`. Handlers build the services with `ImageDispatch::from_settings`. Each service is optional (Gemini needs `GEMINI_API_KEY`, Recraft `RECRAFT_API_KEY`), so a feature checks `can_edit` or `can_create` for what it needs: "Edit a copy with AI" answers 501 without Gemini, while a create-only feature needs only Recraft. A job for a service that isn't configured fails at no cost. The keys are in [.env and secrets](../../getting-started/env.md).

### Generate with AI in the image picker

Every signed-in user who sees the Images or Backgrounds selector can describe a picture and pick one of four (`service/image_generate.rs`). There is no plan check. Admins set two limits for 24 hours in **Admin → AI images**: how often one person can do it (25 times at first, which is 100 pictures), and what everybody's pictures together may cost at Recraft ($50 at first). Pictures made through an AI app count towards both. Admins have no limits, except through an AI app. It isn't offered for overlays, or in KidZone, which has its own picture finder.

1. Claude (`claude-haiku-5-5`) checks the description is suitable for a classroom and puts it in English. An unsuitable one answers 422, and nothing is drawn.
2. The image dispatch draws four options (`create_options`) with the model chosen in **Admin → AI images** (`/admin/image-generation`), and removes their backgrounds if asked. The four are drawn side by side, and one that takes over 8 seconds is started again (at most three times), because about one Recraft call in four hangs for a minute and a half. After 30 seconds the ones that are ready are shown, even if that's fewer than four. Most generations take 10 to 20 seconds, at the cost of an extra picture sometimes.
3. Claude looks at small copies of the options, and unsuitable ones are dropped. If a check fails, nothing is shown (502).
4. The options stay on Recraft's servers for about a day. The one that's used is copied to the user's own image library at the size Jigzi shows it, so to modules it's like any uploaded picture.

Each generation is a row in `image_generation` (description, options, cost), which the admin page adds up. The picture kept points to it (`user_image_library.generation_id`), so that [**My pictures**](../../backend/uploads.md#my-pictures) shows it with its description, and finds it by that.

## Where this lives in the code

- [`backend/api/src/service/image_dispatch.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/service/image_dispatch.rs) (which service edits or creates, one call, its cost)
- [`backend/api/src/service/image_generate.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/service/image_generate.rs) and [`frontend/src/module/systems/image-search/generate`](https://github.com/ji-devs/ji-cloud/tree/sandbox/frontend/src/module/systems/image-search/generate) ("Generate with AI")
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

*Checked against the code on 2026-12-25.*
