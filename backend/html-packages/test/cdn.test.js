const assert = require('node:assert/strict');
const { execFileSync, spawn } = require('node:child_process');
const { createHmac } = require('node:crypto');
const { mkdtempSync, rmSync, writeFileSync } = require('node:fs');
const { createServer } = require('node:http');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { after, before, describe, test } = require('node:test');
const { makeVcl } = require('../cdn/vcl');
const { policyHeaders } = require('../policy');

// Runs the rules in falco, which imitates Fastly:
//   go install github.com/ysugimoto/falco/cmd/falco@v1.21.1
// It isn't Fastly, so `cdn/setup.js` also tries the real thing.
const FALCO = process.env.FALCO ?? 'falco';
let hasFalco = true;
try {
  execFileSync(FALCO, ['--version'], { stdio: 'ignore' });
} catch {
  hasFalco = false;
}

const ID = '6a000000-0000-4000-8000-000000000001';
const ADDRESS = 'https://activities.test';
const FILES = {
  [`/packages/live/${ID}/index.html`]: '<p>hello',
  [`/packages/live/${ID}/a%20b/song.mp3`]: '0123456789',
  [`/packages/live/${ID}/big.wasm`]: 'x'.repeat(21_000_000),
  [`/packages/live/${ID}/small.wasm`]: 'x',
  [`/packages/live/${ID}/packed.js`]: 'other bytes than were checked',
};

describe('the rules of Fastly', { skip: !hasFalco && 'falco is not installed' }, () => {
  const folder = mkdtempSync(join(tmpdir(), 'cdn-'));
  const asked = [];
  let storage;
  let falco;
  let origin;

  before(async () => {
    storage = createServer((req, res) => {
      asked.push(req.url);
      const signed = `${req.method}\n\n\n${req.headers.date}\n${req.url}`;
      const signature = createHmac('sha1', 'the secret').update(signed).digest('base64');
      const isAllowed = req.headers.authorization === `AWS the-id:${signature}` && !req.headers.cookie;
      if (!isAllowed) return res.writeHead(500).end();
      if (!(req.url in FILES)) return res.writeHead(403).end('<Error>AccessDenied</Error>');
      res.writeHead(200, {
        'Content-Type': 'text/x-wrong',
        'Cache-Control': 'private, max-age=0',
        'Content-Length': FILES[req.url].length,
        'x-goog-hash': 'x',
        'x-goog-stored-content-encoding': req.url.endsWith('packed.js') ? 'gzip' : 'identity',
      });
      res.end(FILES[req.url]);
    });
    await new Promise((resolve) => storage.listen(0, resolve));
    const main = join(folder, 'main.vcl');
    // What `setup.js` makes in Fastly itself
    writeFileSync(
      main,
      `backend F_storage { .host = "127.0.0.1"; .port = "${storage.address().port}"; }
table storage_key { "id": "the-id", "secret": "the secret" }
${makeVcl({ bucket: 'packages', address: ADDRESS })}`,
    );
    execFileSync(FALCO, ['lint', main], { stdio: 'pipe' });
    const port = 20000 + (process.pid % 20000);
    origin = `http://127.0.0.1:${port}`;
    falco = spawn(FALCO, ['simulate', '--proxy', `--port=${port}`, main], { stdio: 'ignore' });
    for (let tries = 0; ; tries += 1) {
      try {
        await fetch(origin);
        break;
      } catch (error) {
        if (tries > 50) throw error;
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }
  });
  after(() => {
    falco?.kill();
    storage?.close();
    rmSync(folder, { recursive: true });
  });

  // falco answers with the whole response, written out, as its body
  const get = async (path, headers = {}, method = 'GET') => {
    const answer = await fetch(origin + path, { headers: { 'Fastly-SSL': '1', ...headers }, method });
    const text = await answer.text();
    const end = text.indexOf('\r\n\r\n');
    const [first, ...lines] = text.slice(0, end).split('\r\n');
    const found = new Headers(lines.map((line) => line.split(/: (.*)/s).slice(0, 2)));
    const isChunked = found.get('Transfer-Encoding') === 'chunked';
    const body = text.slice(end + 4);
    return {
      status: Number(first.split(' ')[1]),
      headers: found,
      text: async () => (isChunked ? body.replace(/^[0-9a-f]+\r\n|\r\n0\r\n\r\n$/g, '') : body),
    };
  };

  test('a page comes with the same rules as from the package server', async () => {
    const response = await get(`/${ID}/index.html?x=1`, { Cookie: 'a=b' });
    assert.equal(response.status, 200);
    assert.equal(await response.text(), '<p>hello');
    for (const [name, value] of Object.entries(policyHeaders(`${ADDRESS}/${ID}/`))) {
      assert.equal(response.headers.get(name), value, name);
    }
    assert.equal(response.headers.get('Content-Type'), 'text/html; charset=utf-8');
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    assert.equal(response.headers.get('x-goog-hash'), null);
  });

  test('other files stay in the browser', async () => {
    const response = await get(`/${ID}/a%20b/song.mp3`);
    assert.equal(await response.text(), '0123456789');
    assert.equal(response.headers.get('Content-Type'), 'audio/mpeg');
    assert.equal(response.headers.get('Cache-Control'), 'public, max-age=86400');
  });

  test('a file that is too big for one piece is asked for again, in parts', async () => {
    for (const [name, times] of [['big', 2], ['small', 1]]) {
      asked.length = 0;
      assert.equal((await get(`/${ID}/${name}.wasm`)).status, 200);
      assert.equal(asked.length, times, name);
    }
  });

  test('only approved files are given out, and only inside a JIG', async () => {
    asked.length = 0;
    for (const [path, status, headers, method] of [
      [`/${ID}/notes.exe`, 404],
      [`/${ID}/`, 404],
      [`/${ID}/%2e%2e%2f%2e%2e%2fchecked%2f${ID}%2findex.html`, 404],
      [`/checked/${ID}/index.html`, 404],
      [`/live/${ID}/index.html`, 404],
      ['/', 404],
      [`/${ID}/index.html`, 403, { 'Sec-Fetch-Dest': 'document' }],
      [`/${ID}/index.html`, 403, { 'Service-Worker': 'script' }],
      [`/${ID}/index.html`, 405, {}, 'POST'],
    ]) {
      const response = await get(path, headers, method);
      assert.equal(response.status, status, path);
      assert.equal(response.headers.get('Cache-Control'), 'no-store', path);
      assert.ok(!(await response.text()).includes('hello'), path);
    }
    assert.deepEqual(asked, []);
    for (const path of [`/${ID}/missing.js`, `/${ID}/packed.js`]) {
      const response = await get(path);
      assert.equal(response.status, 404, path);
      assert.equal(await response.text(), '', path);
    }
  });

  test('an activity that was switched off says so', async () => {
    const response = await get(`/${ID.replace('6a', '6b')}/index.html`);
    assert.equal(response.status, 404);
    // falco sends only the beginning of it
    assert.match(await response.text(), /^<!doctype/);
    assert.match(response.headers.get('Content-Type'), /^text\/html/);
    assert.match(response.headers.get('Content-Security-Policy'), /^sandbox allow-scripts; /);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
  });
});
