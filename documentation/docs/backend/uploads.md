# Uploads

Users upload images, audio, animations and PDFs to the API, which stores them in the uploads bucket (served at `uploads.jigzi.org` / `uploads.sandbox.jigzi.org`).

1. **User uploads** are one request: the file is the body of `POST /v1/user/me/image` (or `/audio`, `/pdf`), and the API creates the record and processes the file in the same request (`upload_user_image` in `frontend/apps/crates/components/src/image/upload.rs`; `backend/api/src/http/endpoints/image/user.rs`). **The admin image library** instead creates the record (`POST /v1/image`) and then `PUT`s the file to `/v1/image/{id}/raw`. Both use `api_upload_file_with_auth_abortable` (`frontend/apps/crates/utils/src/fetch.rs`).
2. The API checks the size (30 MB for images and audio, 40 MB for animations, 10 MB for PDFs; `backend/ji_core/src/config.rs`) and processes the file. For images it makes PNG `original`, `resized` and `thumbnail` versions (`backend/api/src/service/upload.rs`, `image_ops.rs`); GIF animations are stored as they are.
3. The files are written to the bucket through the S3-compatible API, under `media/<library>/<id>/<file>` (`media_key` in `shared/rust/src/media.rs`), and the record is marked processed.
4. Uploads that are still unprocessed after three days are deleted by the `media-clean` scheduled job.

Locally, uploads need an S3-compatible store (e.g. MinIO, see `backend/api/README.md`) and the `S3_*` variables; without them the upload routes return 501.

Nothing else transforms uploads: the separate media-watch service was removed in June 2026 (commit `d30044a53`).
