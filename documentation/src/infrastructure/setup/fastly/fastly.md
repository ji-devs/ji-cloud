# Fastly CDN

Fastly serves the static hosts `frontend.*`, `uploads.*` and `media.jigzi.org`, each with a Cloud Storage bucket as its origin (see [Google Cloud](../google_cloud/google_cloud.md#buckets)). `legacy.jigzi.org` is also a bucket; whether it's behind Fastly isn't recorded in the repo. Whether anything caches in front of the API and pages servers (on Cloud Run) isn't recorded in the repo.

## Purging

The functions in `backend/fastly-purge/index.js` run on every file added or changed (`google.storage.object.finalize`) in the frontend (release and sandbox), uploads (release and sandbox) and media buckets. For each file they:

1. set its cache headers: `no-cache, no-store` for `.html`, `.css` and `.js`, `public, max-age=86400` for everything else, plus `contentType: application/wasm` for `.wasm`
2. send an HTTP `PURGE` request for its public URL

Deleting a file doesn't purge it; purge by hand in the Fastly console if needed. The legacy bucket isn't purged automatically.

## Service settings (unverified)

From the original setup guide; these live in the Fastly console, not the repo.

- Each origin has a host request condition so it only serves its domain (e.g. `req.http.host == "media.jigzi.org"`).
- Objects are cached at the edge for a year and purged as above:
  ```
  set beresp.ttl = 1y;
  if (beresp.status >= 200 && beresp.status < 300) {
    set beresp.cacheable = true;
  }
  ```
- The shield (interconnect) location is the one nearest the buckets' region (e.g. Amsterdam for `europe-west1`).
