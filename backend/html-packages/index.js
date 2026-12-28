// The two Cloud Functions of Custom Activities. See
// documentation/docs/architecture/how-it-runs/html-packages.md.

/** `html-package`, for everyone. Needs `PACKAGES_BUCKET` and `PACKAGES_URL`. */
exports.servePackage = (req, res) => {
  handler ??= makeHandler();
  return handler(req, res);
};

let handler;
function makeHandler() {
  const { Storage } = require('@google-cloud/storage');
  const { servePackage } = require('./serve');
  const { PACKAGES_BUCKET, PACKAGES_URL } = process.env;
  return servePackage(new Storage().bucket(PACKAGES_BUCKET), PACKAGES_URL);
}

/** `html-package-check`, for the API only: Google Cloud refuses anyone else. */
exports.checkPackage = async (req, res) => {
  const { openPackage } = require('./check');
  const files = await Promise.all(
    req.body.files.map(async ({ path, url }) => {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`a file answered ${response.status}`);
      return [path, Buffer.from(await response.arrayBuffer())];
    }),
  );
  res.json(await openPackage(new Map(files), { play: req.body.play !== false }));
};
