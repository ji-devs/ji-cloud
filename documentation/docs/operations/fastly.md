# Fastly

Fastly is the CDN in front of the static hosts `frontend.*`, `uploads.*` and `media.jigzi.org`. Each one's origin is a Cloud Storage bucket (see [Buckets](google-cloud.md#buckets)). Services of their own, one for sandbox and one for the live site, also give out [Custom Activities](../architecture/how-it-runs/html-packages.md#how-files-reach-the-browser); their settings are in the repo, and nothing below applies to them.
{ .lead }

The repo doesn't record whether `legacy.jigzi.org`, the API or the pages server sit behind Fastly or another cache.

## Purging

Cloud Functions (`backend/fastly-purge/index.js`) run whenever a file is added or changed in the frontend, uploads or media buckets. For each file they:

1. Set its cache headers: `no-cache` for `.html`, `.css` and `.js`, so that browsers ask for changes each time and download only what changed, and `public, max-age=86400` for everything else. `.wasm` files also get `contentType: application/wasm`.
2. Send an HTTP `PURGE` request for its public URL.

!!! note
    Deleting a file doesn't purge it; purge by hand in the Fastly console if needed. The legacy bucket isn't purged automatically.

## Service settings

!!! note "Unverified"
    From the original setup guide. These settings live in the Fastly console, not the repo.

- Each origin has a host request condition so it only serves its domain (e.g. `req.http.host == "media.jigzi.org"`).
- Objects are cached at the edge for a year and purged as above:
    ```
    set beresp.ttl = 1y;
    if (beresp.status >= 200 && beresp.status < 300) {
      set beresp.cacheable = true;
    }
    ```
- The shield (interconnect) location is the one nearest the buckets' region (e.g. Amsterdam for `europe-west1`).
