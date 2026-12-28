// The test browser: opens a package under the rules that it plays under, clicks around, and says
// what it saw and what the package tried to reach.
//
// Chrome gets no way to the internet. This server answers every request it makes, also the ones
// for other addresses, because Chrome uses it as its proxy.

const { randomUUID } = require('node:crypto');
const { createServer } = require('node:http');
const puppeteer = require('puppeteer');
const { playerPage } = require('./player');
const { contentType, policyHeaders } = require('./policy');

const WIDTH = 1024;
const HEIGHT = 576;
/** Pictures on a sheet: SHEET_CELLS across and down, each this many pixels */
const SHEET_CELLS = 3;
const CELL = 400;
/** Moments shown of a moving picture */
const FRAMES = 4;
/** Most lines of each kind in the report */
const MAX_LINES = 20;
/** How long everything together may take, in milliseconds */
const TIME_LIMIT = 90_000;

/** How long an activity that says "Loading" is waited for, as in `backend/screenshot`, in milliseconds */
const LOADING_LIMIT = 30_000;

const PICTURES = /^image\/(?!ktx2)/;

/** What Chrome asks for by itself, whatever page is open */
const CHROMES_OWN =
  /(?:^|\.)(?:google\.com|googleapis\.com|gvt1\.com|gstatic\.com|google-analytics\.com)$/;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** A list without doubles that stops growing. */
function lines() {
  const found = new Set();
  return {
    add(line) {
      if (found.size < MAX_LINES) found.add(String(line).slice(0, 300));
    },
    list: () => [...found],
  };
}

/** The origin of an address on the internet, or null for anything else. */
function outsideOrigin(address) {
  try {
    const { protocol, hostname, host } = new URL(address);
    if (!/^(?:https?|wss?):$/.test(protocol) || hostname === 'localhost') return null;
    return `${protocol}//${host}`;
  } catch {
    return null;
  }
}

/** Serves the package and the pages around it, and refuses everything else. */
function startServer(files, id, blocked) {
  // Inside the package's folder, because the rules stop everything outside it, reports too.
  const reportPath = `/${id}/${randomUUID()}`;
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const port = server.address().port;
    const origin = `http://localhost:${port}`;
    if (url.host !== 'localhost' && url.host !== `localhost:${port}`) {
      if (!CHROMES_OWN.test(url.hostname)) blocked.add(url.origin);
      return res.writeHead(403).end();
    }
    if (url.pathname === reportPath) {
      const parts = [];
      req.on('data', (part) => parts.push(part));
      req.on('end', () => {
        try {
          const report = JSON.parse(Buffer.concat(parts).toString())['csp-report'];
          const outside = outsideOrigin(report['blocked-uri']);
          if (outside) blocked.add(outside);
        } catch {
          // Not a report
        }
        res.writeHead(204).end();
      });
      return undefined;
    }
    if (url.pathname === '/blank') {
      return res.writeHead(200, { 'Content-Type': 'text/html' }).end('<!DOCTYPE html>');
    }
    if (url.pathname === '/favicon.ico') return res.writeHead(204).end();
    const base = `${origin}/${id}/`;
    if (url.pathname === '/player') {
      return res
        .writeHead(200, {
          'Content-Type': 'text/html',
          'Content-Security-Policy': `frame-src ${base}; report-uri ${origin}${reportPath}`,
        })
        .end(playerPage(`${base}index.html`));
    }
    let path;
    try {
      path = decodeURIComponent(url.pathname.slice(1));
    } catch {
      return res.writeHead(400).end();
    }
    const file = path.startsWith(`${id}/`) ? files.get(path.slice(id.length + 1)) : undefined;
    if (!file) return res.writeHead(404).end();
    return res
      .writeHead(200, {
        ...policyHeaders(base, `${origin}${reportPath}`),
        'Content-Type': contentType(path) ?? 'application/octet-stream',
      })
      .end(file);
  });
  // Secure connections come here as a request for a tunnel.
  server.on('connect', (req, socket) => {
    const [hostname, port] = req.url.split(':');
    if (!CHROMES_OWN.test(hostname)) {
      blocked.add(`https://${port === '443' ? hostname : req.url}`);
    }
    socket.on('error', () => {});
    socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

/**
 * Runs in every frame before the package's own code: tells of WebRTC, which leaves no other trace,
 * also when the code hides its name. The package's files stay as they are.
 */
function watchWebRtc(tell) {
  for (const name of ['RTCPeerConnection', 'webkitRTCPeerConnection']) {
    if (!window[name]) continue;
    const report = window[tell];
    window[name] = new Proxy(window[name], {
      construct(target, args, self) {
        report?.();
        return Reflect.construct(target, args, self);
      },
    });
  }
}

/** Runs in the page: draws pictures on one sheet, and gives back the ones that don't open. */
async function drawSheet({ pictures, cells, cell, frames }) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = cells * cell;
  const context = canvas.getContext('2d');
  // Gray, so that both black and white drawings show
  context.fillStyle = '#9a9a9a';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.font = '14px sans-serif';
  const broken = [];

  async function moments({ url, type }) {
    if (type !== 'image/svg+xml' && (await ImageDecoder.isTypeSupported(type))) {
      const data = await (await fetch(url)).arrayBuffer();
      const decoder = new ImageDecoder({ data, type });
      await decoder.tracks.ready;
      await decoder.completed;
      const count = decoder.tracks.selectedTrack.frameCount;
      const wanted = Math.min(count, frames);
      const found = [];
      for (let i = 0; i < wanted; i += 1) {
        const frameIndex = Math.round((i * (count - 1)) / Math.max(1, wanted - 1));
        found.push((await decoder.decode({ frameIndex })).image);
      }
      return found;
    }
    const image = new Image();
    image.src = url;
    await image.decode();
    return [image];
  }

  const label = 20;
  await Promise.all(
    pictures.map(async (picture, index) => {
      const left = (index % cells) * cell;
      const top = Math.floor(index / cells) * cell;
      let found = [];
      try {
        found = await moments(picture);
      } catch {
        broken.push(picture.path);
      }
      const across = found.length > 1 ? 2 : 1;
      const size = (cell - label) / across;
      found.forEach((image, i) => {
        const width = image.displayWidth ?? (image.naturalWidth || size);
        const height = image.displayHeight ?? (image.naturalHeight || size);
        const scale = Math.min(size / width, size / height, 4);
        const x = left + (i % 2) * size + (size - width * scale) / 2;
        const y = top + label + Math.floor(i / 2) * size + (size - height * scale) / 2;
        context.drawImage(image, x, y, width * scale, height * scale);
        image.close?.();
      });
      context.fillStyle = '#000';
      context.fillRect(left, top, cell, label);
      context.fillStyle = '#fff';
      context.fillText(picture.path.slice(-55), left + 4, top + 15, cell - 8);
    }),
  );
  return { broken, sheet: canvas.toDataURL('image/jpeg', 0.8).split(',')[1] };
}

async function drawSheets(browser, origin, id, files) {
  const pictures = [...files.keys()]
    .filter((path) => PICTURES.test(contentType(path) ?? ''))
    .map((path) => ({
      path,
      type: contentType(path),
      url: `${origin}/${id}/${path.split('/').map(encodeURIComponent).join('/')}`,
    }));
  const sheets = [];
  const brokenImages = [];
  const perSheet = SHEET_CELLS ** 2;
  for (let i = 0; i < pictures.length; i += perSheet) {
    const batch = pictures.slice(i, i + perSheet);
    try {
      // A new page each time, so that the memory of the last pictures is free again
      const page = await browser.newPage();
      await page.goto(`${origin}/blank`);
      const { sheet, broken } = await page.evaluate(drawSheet, {
        pictures: batch,
        cells: SHEET_CELLS,
        cell: CELL,
        frames: FRAMES,
      });
      await page.close();
      sheets.push(sheet);
      brokenImages.push(...broken);
    } catch (error) {
      // A picture that brings the browser down. The package is refused, so the rest can wait.
      console.warn(`pictures couldn't be drawn: ${error.message}`);
      return { sheets, brokenImages, unseen: batch.map(({ path }) => path) };
    }
  }
  return { sheets, brokenImages, unseen: [] };
}

/** Play for a while like someone who doesn't know the activity. */
async function play(page, origin, blocked, errors) {
  const screenshots = [];
  let messages = [];
  /** What the package said to the player so far */
  const listen = async () => {
    messages = await page.evaluate(() => window.heard());
  };
  const act = (message) => page.evaluate((name) => window.act(name), message);
  const look = async () => {
    for (const frame of page.frames()) {
      // Early connections send only a name, but a name can carry something too.
      const links = await frame
        .$$eval('link[rel~="preconnect" i], link[rel~="dns-prefetch" i]', (all) =>
          all.map((link) => link.href),
        )
        .catch(() => []);
      for (const address of links.map(outsideOrigin)) if (address) blocked.add(address);
    }
    screenshots.push(
      await page.screenshot({ type: 'jpeg', quality: 70, encoding: 'base64', timeout: 15_000 }),
    );
  };
  page.on('pageerror', (error) => errors.add(error?.message ?? error));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.add(message.text());
  });
  const tell = `tell${randomUUID().replaceAll('-', '')}`;
  await page.exposeFunction(tell, () => blocked.add('another computer, with WebRTC'));
  await page.evaluateOnNewDocument(watchWebRtc, tell);
  try {
    await page.goto(`${origin}/player`, { waitUntil: 'load', timeout: 20_000 });
    await sleep(1_500);
    await look();
    await sleep(2_500);
    // It said that it will be ready: whoever judges it should see it, and the clicks should reach it.
    const until = Date.now() + LOADING_LIMIT;
    while ((await page.evaluate(() => window.isLoading())) && Date.now() < until) await sleep(250);
    await look();

    const frame = page.frames().find((candidate) => candidate !== page.mainFrame());
    // Not links to other sites, which would only replace the activity with an error
    const buttons =
      (await frame?.$$(
        'button, a:not([href*="//"]), [role="button"], input, select, canvas',
      )) ?? [];
    for (const button of buttons.slice(0, 8)) {
      // One that has gone or is covered is no problem
      await button.click().catch(() => {});
      await sleep(250);
    }
    await sleep(500);
    await look();
    await listen();
    await act('Pause');
    await sleep(300);
    await act('Play');
    await act('Next');

    for (const [x, y] of [
      [0.5, 0.5],
      [0.25, 0.3],
      [0.75, 0.3],
      [0.25, 0.75],
      [0.75, 0.75],
      [0.5, 0.85],
    ]) {
      await page.mouse.click(WIDTH * x, HEIGHT * y);
      await sleep(200);
    }
    await look();
    for (const key of ['Enter', 'Space', 'ArrowRight', 'ArrowRight', 'ArrowUp', 'ArrowDown']) {
      await page.keyboard.press(key, { delay: 80 });
    }
    await page.keyboard.type('abc 123');
    await sleep(1_000);
    await act('TimerDone');
    await sleep(500);
    await look();
    await listen();
  } catch (error) {
    errors.add(`The activity stopped answering: ${error.message}`);
  }
  return { screenshots, messages };
}

/** Open a package. `files` maps each path to its bytes. Without `play`, only its pictures are looked at. */
async function openPackage(files, { play: isPlayed = true } = {}) {
  const id = randomUUID();
  const blocked = lines();
  const errors = lines();
  const server = await startServer(files, id, blocked);
  const { port } = server.address();
  const origin = `http://localhost:${port}`;
  let browser;
  let timer;
  try {
    browser = await puppeteer.launch({
      headless: true,
      protocolTimeout: 30_000,
      defaultViewport: { width: WIDTH, height: HEIGHT },
      executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
      args: [
        // The container is the wall here: it holds nothing but this package, and may do nothing.
        '--no-sandbox',
        `--proxy-server=http://127.0.0.1:${port}`,
        '--proxy-bypass-list=<-loopback>',
        '--force-webrtc-ip-handling-policy=disable_non_proxied_udp',
        '--autoplay-policy=no-user-gesture-required',
        '--mute-audio',
        // Drawing without a graphics card
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
        '--enable-unsafe-webgpu',
        '--use-webgpu-adapter=swiftshader',
      ],
    });
    const open = browser;
    timer = setTimeout(() => {
      errors.add('The activity took too long');
      void open.close();
    }, TIME_LIMIT);
    const pictures = await drawSheets(open, origin, id, files);
    const played =
      !isPlayed || pictures.unseen.length > 0
        ? { screenshots: [], messages: [] }
        : await play(await open.newPage(), origin, blocked, errors);
    return { ...played, ...pictures, blocked: blocked.list(), errors: errors.list() };
  } finally {
    clearTimeout(timer);
    await browser?.close().catch(() => {});
    server.closeAllConnections();
    server.close();
  }
}

module.exports = { openPackage };
