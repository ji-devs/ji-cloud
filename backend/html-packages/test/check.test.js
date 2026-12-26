// Opens real packages in Chrome: set PUPPETEER_EXECUTABLE_PATH if puppeteer hasn't downloaded one.

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { openPackage } = require('../check');

const pack = (files) =>
  new Map(Object.entries(files).map(([path, content]) => [path, Buffer.from(content)]));

test('a working package', async () => {
  const report = await openPackage(
    pack({
      'index.html':
        '<canvas></canvas><script type="module">import { draw } from "./js/a.js"; draw();</script>',
      'js/a.js':
        'export async function draw() { if (!document.querySelector("canvas").getContext("webgl2")) throw new Error("no WebGL"); await (await fetch("data.json")).json(); }',
      'data.json': '{}',
      'dot.svg':
        '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"><circle r="4" /></svg>',
      'broken.png': 'not a picture',
    }),
  );
  assert.equal(report.screenshots.length, 5);
  assert.equal(report.sheets.length, 1);
  assert.deepEqual(report.brokenImages, ['broken.png']);
  assert.deepEqual(report.blocked, []);
  assert.deepEqual(report.errors, []);
});

test('a package that reaches for the internet', async () => {
  const report = await openPackage(
    pack({
      'index.html': `<img src="https://img.test/a.png"><button onclick="fetch('https://click.test/').catch(() => {})">x</button>
        <script>new WebSocket('wss://socket.test/'); throw new Error('boom');</script>`,
    }),
  );
  assert.deepEqual(report.blocked.toSorted(), [
    'https://click.test',
    'https://img.test',
    'wss://socket.test',
  ]);
  assert.ok(report.errors.some((error) => error.includes('boom')));
});

test('ways out that other browsers leave open', async () => {
  const report = await openPackage(
    pack({
      'index.html': `<script>
        new window['RTC' + 'PeerConnection']({ iceServers: [{ urls: 'stun:stun.test:3478' }] });
        const link = document.createElement('link');
        link.rel = 'preconnect';
        link.href = 'https://early.test';
        document.head.append(link);
        setTimeout(() => { location.href = 'https://moved.test/?secret'; }, 3000);
      </script>`,
    }),
  );
  assert.deepEqual(report.blocked.toSorted(), [
    'another computer, with WebRTC',
    'https://early.test',
    'https://moved.test',
  ]);
});

test('a package that freezes still gets a report', async () => {
  const report = await openPackage(pack({ 'index.html': '<p>x<script>for (;;);</script>' }));
  assert.ok(report.errors.length > 0);
});
