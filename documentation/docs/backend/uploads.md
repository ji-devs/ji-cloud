# Uploads

Users upload images, audio, animations and PDFs to the API, which processes them and stores them in the uploads bucket (`uploads.jigzi.org`, or `uploads.sandbox.jigzi.org`).
{ .lead }

## How an upload works

1. **The file is sent to the API.**
    - **User uploads** are a single request: the file is the body of `POST /v1/user/me/image` (or `/audio`, or `/pdf`), and the API creates the record and processes the file in that request.
    - **The admin image library** first creates the record (`POST /v1/image`), then `PUT`s the file to `/v1/image/{id}/raw`.
2. **The API checks the size and processes it.** The limits are 30 MB for images and audio, 40 MB for animations, and 10 MB for PDFs. Images become PNG `original`, `resized` and `thumbnail` versions; GIF animations are stored as they are.
3. **The files go to the bucket** through the S3-compatible API, under `media/<library>/<id>/<file>`, and the record is marked as processed.
4. **Clean-up:** uploads still unprocessed after three days are deleted by the `media-clean` scheduled job.

## Where it is in the code

| | |
|---|---|
| Frontend | `upload_user_image` in `frontend/apps/crates/components/src/image/upload.rs`; `api_upload_file_with_auth_abortable` in `frontend/apps/crates/utils/src/fetch.rs` |
| API | `backend/api/src/http/endpoints/image/user.rs`, `backend/api/src/service/upload.rs`, `backend/api/src/image_ops.rs` |
| Limits | `backend/ji_core/src/config.rs` |
| Storage paths | `media_key` in `shared/rust/src/media.rs` |

!!! note "Uploads in local development"
    Uploads need an S3-compatible store, such as MinIO (see `backend/api/README.md`), and the `S3_*` variables. Without them, the upload routes return 501.
