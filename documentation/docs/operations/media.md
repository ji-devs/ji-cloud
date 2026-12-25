# Media

"Media" is the static UI material the frontend loads from `https://media.jigzi.org`: images, audio, fonts, theme backgrounds and config JSON.
{ .lead }

Its bucket is `ji-cloud-media-origin-eu-001`, shared by release and sandbox, and the `purgeMedia` function purges Fastly when a file changes (see [Fastly](fastly.md)).

## Local development

You can point `LOCAL_CDN_MEDIA_DIR` at a local copy of the media folder (called `ji-cloud-media` in `.env.sample`) and run `task frontend:dev APP=<app> MEDIA=true`, which serves it on port 4102 (`frontend/dev/server/media.ts`). Where the master copy lives isn't recorded in the repo; ask the team.

## How files get there

!!! note "Unverified"
    The original setup synced a Dropbox folder to the bucket every two minutes with `rclone` on a small Compute Engine VM, so that artists could contribute without git. Nothing in the repo shows whether that's still how files reach the bucket.
