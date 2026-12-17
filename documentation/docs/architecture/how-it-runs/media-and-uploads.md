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
    [module](../product/glossary.md#module) screenshots land in `screenshot/{asset}/{module}/full.jpg` and `thumb.jpg`.

## Where this lives in the code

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
