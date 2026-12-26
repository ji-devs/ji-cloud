// The package server: gives out the files of packages that passed their check, and nothing else.

const { pipeline } = require('node:stream/promises');
const { createGzip } = require('node:zlib');
const { contentType, policyHeaders } = require('./policy');

const PACKAGE_PATH = /^(?:\/html-package)?\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/(.+)$/;

/** What stands in for a package that was switched off or removed. */
const NOT_AVAILABLE = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Not available</title>
<style>
  body { margin: 0; height: 100vh; display: grid; place-content: center; padding: 24px; box-sizing: border-box; }
  p { margin: 0; font: 600 20px/1.5 Poppins, system-ui, sans-serif; color: #4a4a4a; text-align: center; }
</style>
<p>This activity isn’t available right now.</p>
</html>
`;

/** Files that get much smaller */
const COMPRESSES = /^(?:text\/|application\/(?:json|manifest|wasm)|model\/|image\/svg)/;

/** The part of a file that a `Range` header asks for; null for all of it, undefined for none. */
function parseRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header ?? '');
  if (!match || (match[1] === '' && match[2] === '')) return null;
  const start = match[1] === '' ? Math.max(0, size - Number(match[2])) : Number(match[1]);
  const end = match[1] === '' || match[2] === '' ? size - 1 : Math.min(Number(match[2]), size - 1);
  return start <= end ? { start, end } : undefined;
}

/**
 * The handler. `bucket` is the Google Cloud Storage bucket, and `address` is where the browser
 * finds this server, without a slash at the end.
 */
function servePackage(bucket, address) {
  return async (req, res) => {
    const refuse = (status) => res.status(status).set('Cache-Control', 'no-store').end();
    if (req.method !== 'GET' && req.method !== 'HEAD') return refuse(405);
    let match;
    try {
      match = PACKAGE_PATH.exec(decodeURIComponent(req.path));
    } catch {
      return refuse(400);
    }
    if (!match) return refuse(404);
    const [, id, path] = match;
    const type = contentType(path);
    if (!type || path.split('/').includes('..')) return refuse(404);
    const isPage = type.startsWith('text/html');
    // Only inside a JIG: never as a page of its own, and never a worker that outlives it.
    if (req.get('Sec-Fetch-Dest') === 'document' || req.get('Service-Worker')) return refuse(403);

    const file = bucket.file(`live/${id}/${path}`);
    let size;
    try {
      const [metadata] = await file.getMetadata();
      // The check copies files without one. The storage would send something else than was checked.
      if (metadata.contentEncoding) return refuse(404);
      size = Number(metadata.size);
    } catch (error) {
      if (error.code !== 404) throw error;
      if (!isPage) return refuse(404);
      return res
        .status(404)
        .set({ ...policyHeaders(`${address}/${id}/`), 'Content-Type': type, 'Cache-Control': 'no-store' })
        .send(req.method === 'HEAD' ? '' : NOT_AVAILABLE);
    }

    // Short, so that a package that is switched off stops soon.
    res.set({
      ...policyHeaders(`${address}/${id}/`),
      'Content-Type': type,
      'Cache-Control': isPage ? 'no-store' : 'public, max-age=600',
      'Accept-Ranges': 'bytes',
      Vary: 'Accept-Encoding',
    });
    const range = parseRange(req.get('Range'), size);
    if (range === undefined) {
      return res.status(416).set('Content-Range', `bytes */${size}`).end();
    }
    const gzip = !range && COMPRESSES.test(type) && /\bgzip\b/.test(req.get('Accept-Encoding') ?? '');
    if (gzip) {
      res.set('Content-Encoding', 'gzip');
    } else {
      res.set('Content-Length', String(range ? range.end - range.start + 1 : size));
    }
    if (range) res.status(206).set('Content-Range', `bytes ${range.start}-${range.end}/${size}`);
    if (req.method === 'HEAD') return res.end();
    const stages = [file.createReadStream({ ...range, decompress: false }), ...(gzip ? [createGzip()] : []), res];
    try {
      await pipeline(...stages);
    } catch (error) {
      // The browser left, or the answer is already on its way: too late for another status.
      console.warn(`sending ${path} stopped: ${error.message}`);
      res.destroy();
    }
  };
}

module.exports = { parseRange, servePackage };
