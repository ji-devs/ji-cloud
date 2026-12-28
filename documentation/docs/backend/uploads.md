# Uploads

Users upload images, audio, animations and PDFs to the API, which processes them and stores them in the uploads bucket (`uploads.jigzi.org`, or `uploads.sandbox.jigzi.org`).
{ .lead }

## How an upload works

1. **The file is sent to the API.**
    - **User uploads** are a single request: the file is the body of `POST /v1/user/me/image` (or `/audio`, or `/pdf`), and the API creates the record and processes the file in that request. An [AI app](../architecture/how-it-runs/mcp.md#pictures) sends a picture or an MP3 file the same way, to an address with a ticket instead of a login.
    - **The admin image library** first creates the record (`POST /v1/image`), then `PUT`s the file to `/v1/image/{id}/raw`.
2. **The API checks the size and processes it.** Admins set how large each kind of file can be, on [Admin → Limits](limits.md). Images become PNG `original`, `resized` and `thumbnail` versions; GIF animations are stored as they are.
3. **The files go to the bucket** through the S3-compatible API, under `media/<library>/<id>/<file>`, and the record is marked as processed.
4. **Clean-up:** uploads still unprocessed after three days are deleted by the `media-clean` scheduled job.

## My pictures

A picture that a teacher uploads belongs to the teacher, not to the activity it was uploaded in. **My pictures** (`/user/pictures`) lists them all, with those they made with AI and used. Teachers can add pictures there, search them by name, see where each is used, and delete those that aren't used anywhere. The image picker of the editors has the same list as a source, and [Claude](../claude/index.md) can use and add to it. Profile pictures aren't in it.

- **Where a picture is used** is read from what is saved, not counted along the way, so it can't drift. `backend/api/src/db/image/user/uses.rs` looks at activities, covers, attached files, course units, circles, profiles and schools, in drafts and in published versions. An index on `own_pictures_in(contents)` makes that quick.
- **Copies by other people count too.** A copied JIG keeps using the same picture. The owner sees how many there are, but not whose, and can't delete the picture while they exist.
- **Deleting** (`DELETE /v1/user/me/image/{id}`) checks all of this again, and answers 409 if the picture is used. Otherwise the record and its files are gone for good.
- **Custom Activities** aren't places of use: a package has its own copy of its files, also of [pictures from Jigzi](../architecture/how-it-runs/html-packages.md#pictures-from-jigzi).

!!! warning "A new place that can hold a teacher's picture"
    Add it to `uses.rs`, or teachers can delete a picture that it uses. The test `every_place_that_can_hold_a_picture_is_known` fails when a new column might be one.

## Pictures and recordings from students

Students in KidZone have their own routes (`backend/api/src/http/endpoints/student_picture.rs`), because a teacher's uploads are reused across that teacher's JIGs and a student's must not be.

- `POST /v1/kids/pictures` takes a picture. The student's browser first shrinks the picture and turns it the right way up, because the API ignores a photo's rotation note. The API draws every picture again as PNG, which also removes the place and time a phone stores in photos.
- `POST /v1/kids/recordings` takes an MP3 file. The studio records it in the browser with `vmsg`. How long it can be, and how large both kinds of file can be, is set on [Admin → Limits](limits.md). Its encoder, `static/vmsg.wasm`, comes from Jigzi's own file server. The build copies it out of the same `vmsg` package, so the two always match. The teachers' recorder uses the same file.
- `student_media` records which student a file belongs to, and which JIG uses it. Saving a JIG that names another student's file is refused.
- Files are deleted when their JIG, student or class is. The `media-clean` job deletes those that weren't used in a JIG within a day.
- Until then, anyone who has a file's address can open it, as with every upload. The address contains a random id and is only given to people who can open the JIG.
- A teacher's recorded instructions for a JIG they give to a class (`class_given_jig.instructions_audio`) are an ordinary teacher's upload, not one of these.

## Where it is in the code

| | |
|---|---|
| Frontend | `uploadUserImage` in `frontend/src/lib/image-upload.ts`; `uploadFileWithAuthAbortable` in `frontend/src/contract/client.ts` |
| API | `backend/api/src/http/endpoints/image/user.rs`, `backend/api/src/db/image/user.rs`, `backend/api/src/service/upload.rs`, `backend/api/src/image_ops.rs` |
| Limits | `backend/ji_core/src/config.rs` |
| Storage paths | `media_key` in `shared/rust/src/media.rs` |

!!! note "Uploads in local development"
    Uploads need an S3-compatible store, such as MinIO (see `backend/api/README.md`), and the `S3_*` variables. Without them, the upload routes return 501.
