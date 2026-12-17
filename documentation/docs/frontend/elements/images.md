# Images

You rarely need `<img>` directly. Use one of these elements, from `frontend/elements/src/core/images/`.
{ .lead }

| Element | Shows | Loads from |
|---|---|---|
| `<img-ui path="...">` | static UI images | the media CDN, under `ui/` (`https://media.jigzi.org/ui/...`) |
| `<img-ji>` | images from the image library, uploaded through the API | the uploads bucket (`uploads.jigzi.org`) |
| `<img-module-screenshot>` | a module's screenshot, for thumbnails | the uploads bucket |

In local development the URLs come from `LOCAL_MEDIA_URL` and `LOCAL_UPLOADS_URL`. With `LOCAL_CDN_MEDIA_DIR` set to a local copy of the media folder, the `local-main` tasks serve UI images from port 4102 instead (see [Media](../../operations/media.md)).

Each element's properties are listed in its source file.

!!! note
    `<img-legacy>` also exists, but only for Storybook mocks: its real-URL helper (`legacyMedia` in `frontend/ts-utils/path.ts`) is a `TODO`, and the apps don't use it.
