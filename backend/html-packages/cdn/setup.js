// REMOTE: puts Fastly in front of the packages of Custom Activities, and tries it. For an owner of
// the Google Cloud project with a token of Fastly. `setup.sh` has to have run once. Running it again
// is safe, and is how a change to `vcl.js` or `../policy.js` gets to Fastly.
//
//   read -rs FASTLY_API_TOKEN && export FASTLY_API_TOKEN
//   node backend/html-packages/cdn/setup.js sandbox
//
// With `--new-key`, Fastly gets a new key for the storage. Needed if the last run broke off.

const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { randomBytes, randomUUID } = require('node:crypto');
const { mkdirSync, mkdtempSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { setTimeout: sleep } = require('node:timers/promises');
const { policyHeaders } = require('../policy');
const SERVICES = require('./services.json');
const { makeVcl } = require('./vcl');

const API = process.env.FASTLY_API_URL ?? 'https://api.fastly.com';
const STORAGE = 'storage.googleapis.com';

const step = (text) => console.log(`\n== ${text}`);

/** Quiet about failures only where the caller expects them. */
function gcloud(project, args, options = {}) {
  return execFileSync('gcloud', [...args, `--project=${project}`, '--quiet'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', options.isExpectedToFail ? 'ignore' : 'inherit'],
  });
}

async function fastly(method, path, body) {
  const response = await fetch(API + path, {
    method,
    headers: {
      'Fastly-Key': process.env.FASTLY_API_TOKEN,
      Accept: 'application/json',
      ...(body && { 'Content-Type': 'application/json' }),
    },
    body: body && JSON.stringify(body),
  });
  const text = await response.text();
  if (response.status === 404 && method === 'GET') return undefined;
  if (!response.ok) throw new Error(`Fastly answered ${response.status} to ${method} ${path}: ${text}`);
  return JSON.parse(text);
}

/** An account that can read `live/` and nothing else. */
async function makeAccount({ project, bucket }) {
  const account = `html-package-cdn@${project}.iam.gserviceaccount.com`;
  try {
    gcloud(project, ['iam', 'service-accounts', 'describe', account], { isExpectedToFail: true });
  } catch {
    gcloud(project, ['iam', 'service-accounts', 'create', 'html-package-cdn']);
  }
  const live = `projects/_/buckets/${bucket}/objects/live/`;
  for (let tries = 1; ; tries += 1) {
    try {
      gcloud(project, [
        'storage', 'buckets', 'add-iam-policy-binding', `gs://${bucket}`,
        `--member=serviceAccount:${account}`,
        '--role=roles/storage.objectViewer',
        `--condition=title=only-live,expression=resource.name.startsWith("${live}")`,
      ]);
      return account;
    } catch (error) {
      // A new account takes a little while to be known everywhere
      if (tries === 5) throw error;
      await sleep(10_000);
    }
  }
}

/** The search can miss a service that was just made, so the list is asked too. */
async function findService(name) {
  const found = await fastly('GET', `/service/search?name=${name}`);
  if (found) return found;
  for (let page = 1; ; page += 1) {
    const services = (await fastly('GET', `/service?per_page=100&page=${page}`)) ?? [];
    const service = services.find((one) => one.name === name);
    if (service || services.length < 100) return service;
  }
}

/** Makes or updates the service. Says whether it still needs a key for the storage. */
async function makeService({ bucket, name }) {
  const service = (await findService(name)) ?? (await fastly('POST', '/service', { name, type: 'vcl' }));
  console.log(`Its id is ${service.id}`);
  const versions = await fastly('GET', `/service/${service.id}/version`);
  if (!versions?.length) throw new Error('Fastly does not know the new service yet. Run this again in a minute.');
  const active = versions.find((version) => version.active);
  const { number } = active
    ? await fastly('PUT', `/service/${service.id}/version/${active.number}/clone`)
    : versions.at(-1);
  const version = `/service/${service.id}/version/${number}`;
  const ensure = async (kind, wanted) => {
    const found = (await fastly('GET', `${version}/${kind}`)).find((one) => one.name === wanted.name);
    return found ?? { ...(await fastly('POST', `${version}/${kind}`, wanted)), isNew: true };
  };
  // Fastly gives out the same under `freetls.fastly.net`, with HTTP/2. Only this name can be added.
  await ensure('domain', { name: `${name}.global.ssl.fastly.net` });
  await ensure('backend', {
    name: 'storage',
    address: STORAGE,
    port: 443,
    use_ssl: true,
    ssl_check_cert: true,
    ssl_cert_hostname: STORAGE,
    ssl_sni_hostname: STORAGE,
    override_host: STORAGE,
  });
  // `write_only`: nobody can read the key back, neither in the console nor in a copy of the rules.
  const key = await ensure('dictionary', { name: 'storage_key', write_only: true });
  const content = makeVcl({ bucket, address: addressOf(name) });
  const main = await ensure('vcl', { name: 'main', content, main: true });
  if (!main.isNew) await fastly('PUT', `${version}/vcl/main`, { content });
  const check = await fastly('GET', `${version}/validate`);
  if (check.status !== 'ok') throw new Error(`Fastly refuses the rules: ${JSON.stringify(check)}`);
  await fastly('PUT', `${version}/activate`);
  return { keyPath: `/service/${service.id}/dictionary/${key.id}/items`, needsKey: Boolean(key.isNew) };
}

const addressOf = (name) => `https://${name}.freetls.fastly.net`;

async function giveKey(project, account, keyPath) {
  const made = JSON.parse(gcloud(project, ['storage', 'hmac', 'create', account, '--format=json']));
  const id = made.metadata?.accessId ?? made.accessId;
  if (!id || !made.secret) throw new Error('Google made a key, but its answer was not understood');
  // Both at once, so that no request is signed with halves of two keys
  const items = Object.entries({ id, secret: made.secret });
  await fastly('PATCH', keyPath, {
    items: items.map(([item_key, item_value]) => ({ op: 'upsert', item_key, item_value })),
  });
}

/** Tries the real thing with a package of its own, which is removed at the end. */
async function tryIt({ project, bucket, name }) {
  const id = randomUUID();
  const address = addressOf(name);
  const folder = mkdtempSync(join(tmpdir(), 'cdn-'));
  // As big as a file can be, and nothing that gets smaller
  const big = randomBytes(25 * 1024 * 1024);
  const files = {
    'live/index.html': '<p>A test of the CDN',
    'live/app.js': `// ${'a test '.repeat(1000)}`,
    'live/a b/song.mp3': '0123456789',
    'live/big.wasm': big,
    'live/big.mp3': big,
    'checked/index.html': 'not approved',
  };
  const get = (path, headers = {}, method = 'GET') => fetch(address + path, { headers, method });
  const timeOf = async (url) => {
    const times = [];
    for (let i = 0; i < 5; i += 1) {
      const start = performance.now();
      await (await fetch(url)).arrayBuffer();
      times.push(performance.now() - start);
    }
    return `${Math.round(times.sort((a, b) => a - b)[2])} ms`;
  };
  try {
    for (const [path, content] of Object.entries(files)) {
      const [top, ...rest] = path.split('/');
      const file = join(folder, top, id, ...rest);
      mkdirSync(join(file, '..'), { recursive: true });
      writeFileSync(file, content);
    }
    for (const top of ['live', 'checked']) {
      gcloud(project, ['storage', 'cp', '-r', join(folder, top, id), `gs://${bucket}/${top}/`]);
    }

    console.log('Waiting until it answers. This can take a few minutes the first time.');
    for (let tries = 1; ; tries += 1) {
      const status = await get(`/${id}/index.html`).then((response) => response.status, (error) => error.cause?.code);
      if (status === 200) break;
      if (tries === 40) throw new Error(`It still answers ${status}. Try again with --new-key.`);
      await sleep(10_000);
    }

    const page = await get(`/${id}/index.html`);
    assert.equal(await page.text(), files['live/index.html']);
    for (const [header, value] of Object.entries(policyHeaders(`${address}/${id}/`))) {
      assert.equal(page.headers.get(header), value, header);
    }
    assert.equal(page.headers.get('Cache-Control'), 'no-store');
    console.log('ok: a page has its security headers');

    // Before anything else has fetched it
    assert.equal((await get(`/${id}/app.js`, {}, 'HEAD')).status, 200);
    const script = await get(`/${id}/app.js`);
    assert.equal(await script.text(), files['live/app.js']);
    assert.equal(script.headers.get('Content-Encoding'), 'gzip');
    console.log('ok: code is compressed');

    const part = await get(`/${id}/a%20b/song.mp3`, { Range: 'bytes=2-4' });
    assert.equal(part.status, 206);
    assert.equal(await part.text(), '234');
    console.log('ok: a part of a sound');

    for (const file of ['big.wasm', 'big.mp3']) {
      const response = await get(`/${id}/${file}`);
      assert.equal(response.status, 200, file);
      assert.ok(big.equals(Buffer.from(await response.arrayBuffer())), file);
    }
    console.log('ok: files of 25 MB');

    const checked = await fetch(`${address}/checked/${id}/index.html`);
    for (const [response, status] of [
      [checked, 404],
      [await get(`/${id}/%2e%2e%2f%2e%2e%2fchecked%2f${id}%2findex.html`), 404],
      [await get(`/${randomUUID()}/index.html`), 404],
      [await get(`/${id}/index.html`, { 'Service-Worker': 'script' }), 403],
      [await get(`/${id}/index.html`, {}, 'POST'), 405],
    ]) {
      assert.equal(response.status, status, response.url);
      assert.equal(response.headers.get('Cache-Control'), 'no-store', response.url);
    }
    // `fetch` can't send this header
    const direct = execFileSync(
      'curl',
      ['-s', '-o', '/dev/null', '-w', '%{http_code} %{http_version}', '-H', 'Sec-Fetch-Dest: document', `${address}/${id}/index.html`],
      { encoding: 'utf8' },
    );
    assert.equal(direct.split(' ')[0], '403', 'a page opened by itself');
    console.log(`ok: nothing else is given out (HTTP version ${direct.split(' ')[1]})`);

    const old = `https://europe-west1-${project}.cloudfunctions.net/html-package/${id}/app.js`;
    console.log(`A small file takes ${await timeOf(old)} from the function, ${await timeOf(`${address}/${id}/app.js`)} from Fastly`);
  } finally {
    rmSync(folder, { recursive: true });
    for (const top of ['live', 'checked']) {
      try {
        gcloud(project, ['storage', 'rm', '-r', `gs://${bucket}/${top}/${id}`]);
      } catch {
        console.warn(`Remove this yourself: gs://${bucket}/${top}/${id}`);
      }
    }
  }
}

async function main([target, ...flags]) {
  const place = Object.hasOwn(SERVICES, target ?? '') && SERVICES[target];
  if (!place || flags.some((flag) => flag !== '--new-key')) {
    throw new Error(`Usage: node setup.js ${Object.keys(SERVICES).join('|')} [--new-key]`);
  }
  if (!process.env.FASTLY_API_TOKEN) throw new Error('Set FASTLY_API_TOKEN first');

  step('The account that reads the approved packages');
  const account = await makeAccount(place);
  step(`The service ${place.name} at Fastly`);
  const { keyPath, needsKey } = await makeService(place);
  if (needsKey || flags.includes('--new-key')) {
    step('Its key for the storage');
    await giveKey(place.project, account, keyPath);
    console.log(`Older keys of ${account}, if any, can be removed in the Google Cloud console.`);
  }
  step('Trying it');
  await tryIt(place);
  step(`Done: ${addressOf(place.name)}`);
}

main(process.argv.slice(2)).catch((error) => {
  console.error(`\n${error.message}`);
  process.exitCode = 1;
});
