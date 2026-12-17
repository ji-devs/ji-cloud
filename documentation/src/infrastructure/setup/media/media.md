# Media

"Media" is the static UI media (images, audio, fonts, theme backgrounds, config JSON) that the frontend loads from `https://media.jigzi.org`. Its bucket is `ji-cloud-media-origin-eu-001`, shared by release and sandbox, and the `purgeMedia` function purges Fastly when a file changes (see [Fastly](../fastly/fastly.md)).

For local development you can point `LOCAL_CDN_MEDIA_DIR` at a local copy of the media folder (called `ji-cloud-media` in `.env.sample`) and use the `local-main` tasks, which serve it on port 4102 (`frontend/build-utils/src/local-media-server.js`). Where the master copy lives isn't recorded in the repo; ask the team.

**Unverified:** the original setup synced a Dropbox folder to the bucket every two minutes with `rclone` on a small Compute Engine VM, so that artists could contribute without git. Nothing in this repo shows whether that is still how files reach the bucket.
