const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { Readable } = require('node:stream');
const { after, before, test } = require('node:test');
const { gunzipSync } = require('node:zlib');
const express = require('express');
const { parseRange, servePackage } = require('../serve');

const ID = '6a000000-0000-4000-8000-000000000001';
const FILES = {
  [`live/${ID}/index.html`]: '<p>hello',
  [`live/${ID}/a b/song.mp3`]: '0123456789',
  [`live/${ID}/notes.exe`]: 'no',
  [`live/${ID}/packed.js`]: 'other bytes than were checked',
  [`checked/${ID}/index.html`]: 'not approved',
};

const bucket = {
  file: (key) => ({
    getMetadata: async () => {
      if (!(key in FILES)) throw Object.assign(new Error('missing'), { code: 404 });
      return [
        {
          size: String(FILES[key].length),
          contentEncoding: key.endsWith('packed.js') ? 'gzip' : undefined,
        },
      ];
    },
    createReadStream: ({ start = 0, end } = {}) =>
      Readable.from([FILES[key].slice(start, end === undefined ? undefined : end + 1)]),
  }),
};

let server;
let origin;
before(async () => {
  const app = express();
  app.use(servePackage(bucket, 'https://packages.test/html-package'));
  server = createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  origin = `http://localhost:${server.address().port}`;
});
after(() => server.close());

const get = (path, headers = {}, method = 'GET') =>
  fetch(origin + path, { headers: { 'Accept-Encoding': 'identity', ...headers }, method });

test('a page comes with its rules', async () => {
  const response = await get(`/${ID}/index.html`);
  assert.equal(response.status, 200);
  assert.equal(await response.text(), '<p>hello');
  const policy = response.headers.get('Content-Security-Policy');
  const base = `https://packages.test/html-package/${ID}/`;
  assert.match(policy, /^sandbox allow-scripts; /);
  assert.ok(policy.includes(`connect-src ${base} blob: data:`));
  assert.ok(!policy.includes('report-uri'));
  assert.equal(response.headers.get('Connection-Allowlist'), `("${base}*")`);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*');
});

test('the name of the function may be part of the path', async () => {
  assert.equal((await get(`/html-package/${ID}/index.html`)).status, 200);
});

test('only approved files are given out, and only inside a JIG', async () => {
  for (const [path, status, headers, method] of [
    [`/${ID}/missing.js`, 404],
    [`/${ID}/notes.exe`, 404],
    [`/${ID}/packed.js`, 404],
    [`/${ID}/`, 404],
    [`/${ID}/..%2F..%2Fchecked%2F${ID}%2Findex.html`, 404],
    [`/checked/${ID}/index.html`, 404],
    ['/%zz', 400],
    ['/', 404],
    [`/${ID}/index.html`, 403, { 'Service-Worker': 'script' }],
    [`/${ID}/index.html`, 405, {}, 'POST'],
  ]) {
    const response = await get(path, headers, method);
    assert.equal(response.status, status, path);
    assert.equal(await response.text(), '');
  }
});

test('an activity that was switched off says so', async () => {
  const response = await get(`/${ID.replace('6a', '6b')}/index.html`);
  assert.equal(response.status, 404);
  assert.match(await response.text(), /isn’t available right now/);
  assert.match(response.headers.get('Content-Security-Policy'), /^sandbox allow-scripts; /);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
});

test('parts of a file', async () => {
  const response = await get(`/${ID}/a%20b/song.mp3`, { Range: 'bytes=2-4' });
  assert.equal(response.status, 206);
  assert.equal(response.headers.get('Content-Range'), 'bytes 2-4/10');
  assert.equal(await response.text(), '234');
  const beyond = await get(`/${ID}/a%20b/song.mp3`, { Range: 'bytes=10-' });
  assert.equal(beyond.status, 416);
  assert.deepEqual(parseRange('bytes=0-', 10), { start: 0, end: 9 });
  assert.deepEqual(parseRange('bytes=-3', 10), { start: 7, end: 9 });
  assert.deepEqual(parseRange('bytes=5-99', 10), { start: 5, end: 9 });
  assert.equal(parseRange('bytes=5-2', 10), undefined);
  for (const whole of [undefined, 'bytes=-', 'items=1-2', 'bytes=0-1,4-5']) {
    assert.equal(parseRange(whole, 10), null);
  }
});

test('text is compressed', async () => {
  const { get: request } = require('node:http');
  const options = { headers: { 'Accept-Encoding': 'gzip' } };
  const response = await new Promise((resolve) => {
    request(`${origin}/${ID}/index.html`, options, resolve);
  });
  assert.equal(response.headers['content-encoding'], 'gzip');
  assert.equal(gunzipSync(Buffer.concat(await response.toArray())).toString(), '<p>hello');
});
