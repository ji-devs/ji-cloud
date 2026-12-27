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

test('a package that says when it is ready', async () => {
  const report = await openPackage(
    pack({
      'index.html': `<button onclick="console.error('clicked ' + window.done)">x</button><script>
        parent.postMessage({ type: 'jiMessage', message: 'Loading', data: 20 }, '*');
        setTimeout(() => { window.done = true; parent.postMessage({ type: 'jiMessage', message: 'Ready' }, '*'); }, 7000);
      </script>`,
    }),
  );
  assert.deepEqual(report.messages, ['Loading 20', 'Ready']);
  assert.ok(report.errors.includes('clicked true'));
});

test('a package that talks to the player', async () => {
  const report = await openPackage(
    pack({
      'index.html': `<script>
        const heard = [];
        const say = (id, message, data) => parent.postMessage({ type: 'jiMessage', id, message, data }, '*');
        addEventListener('message', ({ data }) => heard.push(JSON.stringify(data)));
        say('1', 'SetKey', { key: 'a', value: [1] });
        say('2', 'GetKey', { key: 'a' });
        say('3', 'GetKey', { key: 'b' });
        say('4', 'Dance');
        say('5', 'ModuleAssist', { text: 'Hi', type: 'Feedback' });
        say('6', 'SetNavigationHandler', 'Module');
        say('7', 'AddPoints', 2);
        parent.postMessage('finished', '*');
        setTimeout(() => console.error(heard.join(' ').slice(0, 290)), 1000);
        setTimeout(() => console.error('later ' + heard.slice(7).join(' ')), 6500);
      </script>`,
    }),
  );
  const [first, later] = report.errors;
  assert.ok(first.startsWith('{"type":"jiMessage","id":"1","ok":true} {"type":"jiMessage","id":"2","ok":true,"data":[1]} {"type":"jiMessage","id":"3","ok":true,"data":null} {"type":"jiMessage","id":"4","ok":false'), first);
  for (const message of ['Pause', 'Play', 'Next']) assert.ok(later.includes(`"message":"${message}"`), later);
  assert.ok(!later.includes('TimerDone'));
  assert.deepEqual(report.messages.slice(0, 5), [
    'SetKey {"key":"a","value":[1]}',
    'GetKey {"key":"a"}',
    'GetKey {"key":"b"}',
    'Dance',
    'refused Dance: unknown message Dance',
  ]);
  assert.ok(report.messages.includes('refused AddPoints: send SetMaxPoints first'));
  assert.ok(report.messages.includes('not a jiMessage: finished'));
});

test('a package that freezes still gets a report', async () => {
  const report = await openPackage(pack({ 'index.html': '<p>x<script>for (;;);</script>' }));
  assert.ok(report.errors.length > 0);
});
