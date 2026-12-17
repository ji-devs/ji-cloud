# Images

There is rarely a need to use `<img>` directly. Use one of these elements (in `frontend/elements/src/core/images/`):

* `<img-ui path="...">`: static UI images from the media CDN, under `ui/` (`https://media.jigzi.org/ui/...`; in local dev, `LOCAL_MEDIA_URL`). With `LOCAL_CDN_MEDIA_DIR` set to a local copy of the media folder, the `local-main` tasks serve that on port 4102 instead (see [Media](../../infrastructure/setup/media/media.md)).
* `<img-ji>`: images from the image library, i.e. uploaded through the API to the uploads bucket (`uploads.jigzi.org`; in local dev, `LOCAL_UPLOADS_URL`).
* `<img-module-screenshot>`: a module's screenshot (used for thumbnails).

`<img-legacy>` also exists, but only for Storybook mocks: its real-URL helper (`legacyMedia` in `frontend/ts-utils/path.ts`) is a `TODO`, and the apps don't use it.

See each element's properties in its source file.
