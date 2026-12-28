// Plays a JIG in a real browser over WebDriver and checks, at every activity, that the player's progress bar can be
// seen: in the page, and in the pixels of a screenshot (Safari can fail to draw an element that the page says is there).
//
// node check-player-bar.mjs <url> <out dir> <webdriver url> <capabilities JSON> [command that photographs the screen]
// The command gets a file name as its last argument. What it shows is what a person would see, so it decides; the
// driver's own picture is drawn by the page again and can differ.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const [url, out, driver, capabilities, ...photograph] = process.argv.slice(2);
const SETTLE = Number(process.env.SETTLE_MS ?? 5000);
const MAX_STEPS = Number(process.env.MAX_STEPS ?? 30);
fs.mkdirSync(out, { recursive: true });

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

async function wd(method, route, body) {
  const response = await fetch(`${driver}${route}`, { method, body: body && JSON.stringify(body), headers: { "content-type": "application/json" } });
  const { value } = await response.json();
  if (value?.error) throw new Error(`${route}: ${value.error}: ${value.message}`);
  return value;
}

/** 8-bit RGB or RGBA PNG, as every driver makes. */
function decodePng(buffer) {
  let at = 8, width, height, channels, wide = false;
  const parts = [];
  while (at < buffer.length) {
    const length = buffer.readUInt32BE(at), type = buffer.toString("latin1", at + 4, at + 8), data = buffer.subarray(at + 8, at + 8 + length);
    if (type === "IHDR") {
      [width, height] = [data.readUInt32BE(0), data.readUInt32BE(4)];
      if ((data[8] !== 8 && data[8] !== 16) || data[12] !== 0) throw new Error(`PNG depth ${data[8]}, interlace ${data[12]}`);
      channels = { 2: 3, 6: 4 }[data[9]] * (data[8] / 8);
      wide = data[8] === 16;
    } else if (type === "IDAT") parts.push(data);
    at += length + 12;
  }
  const raw = zlib.inflateSync(Buffer.concat(parts)), stride = width * channels, pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const i = y * stride + x, left = x >= channels ? pixels[i - channels] : 0, up = y ? pixels[i - stride] : 0, corner = x >= channels && y ? pixels[i - stride - channels] : 0;
      let add = 0;
      if (filter === 1) add = left;
      else if (filter === 2) add = up;
      else if (filter === 3) add = (left + up) >> 1;
      else if (filter === 4) {
        const p = left + up - corner, [a, b, c] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - corner)];
        add = a <= b && a <= c ? left : b <= c ? up : corner;
      }
      pixels[i] = raw[y * (stride + 1) + 1 + x] + add;
    }
  }
  const step = wide ? 2 : 1;
  return { width, height, at: (x, y) => [0, 1, 2].map((c) => pixels[y * stride + x * channels + c * step]) };
}

const near = (pixel, color) => pixel.every((value, i) => Math.abs(value - color[i]) < 40);

/** How much of the bar's middle line has the bar's colours, from 0 to 1. Looks in all rows from `top` to `bottom`. */
function seen(png, left, right, top, bottom, colors) {
  let best = 0;
  for (let y = Math.max(0, Math.round(top)); y <= Math.min(png.height - 1, Math.round(bottom)); y++) {
    let hits = 0, all = 0;
    for (let x = Math.round(left); x < right; x += 2, all++) if (colors.some((color) => near(png.at(x, y), color))) hits++;
    best = Math.max(best, hits / all);
  }
  return Number(best.toFixed(2));
}

const LOOK = `
  const q = (s) => document.querySelector(s);
  const bar = q('[data-component="JigPlayProgressBar"]'), frame = q('iframe[data-slot="iframe"]'), forward = q('[data-testid="player.forward"]');
  if (!bar) return { bar: null, body: document.body.innerText.slice(0, 200), href: location.href };
  const r = bar.getBoundingClientRect(), f = forward && forward.getBoundingClientRect(), css = getComputedStyle(bar), fill = getComputedStyle(bar.firstElementChild);
  const rgb = (c) => c.match(/[\\d.]+/g).slice(0, 3).map(Number);
  let shown = true;
  for (let e = bar; e; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility !== 'visible' || Number(s.opacity) === 0) shown = false; }
  return {
    bar: { x: r.x, y: r.y, w: r.width, h: r.height }, shown, percent: bar.firstElementChild.style.width, colors: [rgb(css.backgroundColor), rgb(fill.backgroundColor)],
    forward: f && { x: f.x + f.width / 2, y: f.y + f.height / 2 },
    module: frame && frame.src ? new URL(frame.src).pathname : null,
    done: !!q('[data-component="DialogOverlay"]'),
    view: { w: innerWidth, h: innerHeight, dpr: devicePixelRatio, visual: visualViewport.height, page: document.documentElement.scrollHeight },
    ua: navigator.userAgent, touch: navigator.maxTouchPoints,
  };`;

/** The first start of Safari on a new simulator can take longer than its driver waits. */
async function openBrowser(triesLeft = 4) {
  try {
    return await wd("POST", "/session", { capabilities: { alwaysMatch: JSON.parse(capabilities) } });
  } catch (error) {
    if (triesLeft === 0) throw error;
    console.log(`the browser did not start, trying again: ${error.message.slice(0, 160)}`);
    await sleep(10_000);
    return openBrowser(triesLeft - 1);
  }
}

const { sessionId, capabilities: got } = await openBrowser();
console.log("browser", JSON.stringify({ name: got.browserName, version: got.browserVersion, platform: got.platformName, device: got["safari:deviceName"], os: got["safari:platformVersion"] }));
const s = `/session/${sessionId}`;
const look = () => wd("POST", `${s}/execute/sync`, { script: LOOK, args: [] });
const rows = [];
let stuck = false;

/**
 * Clicks an element with a script. Safari on the iPad Simulator does nothing with WebDriver's own clicks and touches,
 * except to select text. Returns false if there is nothing to click or it had no effect; `hasWorked` runs in the frame
 * that is open.
 */
async function clickOn(selector, hasWorked) {
  const [element] = await wd("POST", `${s}/elements`, { using: "css selector", value: selector });
  if (element === undefined) return false;
  await wd("POST", `${s}/execute/sync`, { script: "arguments[0].click()", args: [element] });
  for (let i = 0; i < 20; i++) {
    await sleep(250);
    if (await hasWorked()) return true;
  }
  return false;
}

/** An activity waits for a click on its play button. A Custom Activity loads its own files only then. */
async function startActivity() {
  const [frame] = await wd("POST", `${s}/elements`, { using: "css selector", value: 'iframe[data-slot="iframe"]' });
  if (frame === undefined) return false;
  await wd("POST", `${s}/frame`, { id: frame });
  try {
    const start = '[data-testid="player.start"]';
    return await clickOn(start, async () => (await wd("POST", `${s}/elements`, { using: "css selector", value: start })).length === 0);
  } finally {
    await wd("POST", `${s}/frame`, { id: null });
  }
}

async function check(step, phase) {
  const now = await look();
  if (!now.bar) { console.log("no bar in the page", JSON.stringify(now)); return undefined; }
  if (rows.length === 0) console.log("view", JSON.stringify(now.view), now.ua, "touch points", now.touch);
  const name = `${String(step).padStart(2, "0")}-${phase}`;
  const { x, y, w, h } = now.bar, inset = h, line = y + h / 2;
  let inPage;
  // Not next to a photograph of the screen: asking the driver for a picture makes the browser draw, which can change what is seen.
  if (photograph.length === 0) {
    const png = Buffer.from(await wd("GET", `${s}/screenshot`), "base64");
    fs.writeFileSync(path.join(out, `${name}-page.png`), png);
    const page = decodePng(png), scale = page.width / now.view.w;
    inPage = seen(page, (x + inset) * scale, (x + w - inset) * scale, line * scale - 1, line * scale + 1, now.colors);
  }
  let onScreen;
  if (photograph.length > 0) {
    const file = path.join(out, `${name}-screen.png`);
    execFileSync(photograph[0], [...photograph.slice(1), file], { stdio: "ignore" });
    const screen = decodePng(fs.readFileSync(file)), k = Number(process.env.SCREEN_SCALE ?? screen.width / now.view.w);
    // Safari's own bars move the page down by an amount that it doesn't tell, so look in all of the lower part.
    onScreen = seen(screen, (x + inset) * k, (x + w - inset) * k, screen.height * 0.5, screen.height - 1, now.colors);
  }
  const row = { step, phase, module: now.module?.replace(/^\/module\//, "").split("/")[0], percent: now.percent, inDom: now.shown, inView: y + h <= now.view.h, inPage, onScreen, done: now.done };
  rows.push(row);
  console.log(JSON.stringify(row));
  return row;
}

try {
  if (process.env.WINDOW) {
    const [width, height] = process.env.WINDOW.split("x").map(Number);
    await wd("POST", `${s}/window/rect`, { width, height });
  }
  await wd("POST", `${s}/url`, { url });
  for (let i = 0; i < 40; i++) { await sleep(500); const now = await look(); if (now.bar && now.module) break; }
  for (let step = 1; step <= MAX_STEPS; step++) {
    await sleep(SETTLE);
    const before = await check(step, "waiting");
    if (before === undefined || before.done) break;
    if (await startActivity()) {
      await sleep(SETTLE);
      const after = await check(step, "playing");
      if (after === undefined || after.done) break;
    }
    const hasMoved = await clickOn('[data-testid="player.forward"]', async () => {
      const now = await look();
      return now.done || now.percent !== before.percent;
    });
    if (!hasMoved) {
      console.log("the forward arrow did nothing");
      stuck = true;
      break;
    }
  }
} finally {
  await wd("DELETE", s).catch(() => {});
}
fs.writeFileSync(path.join(out, "result.json"), JSON.stringify(rows, null, 2));
// At the end of the JIG a popup covers the player and dims the bar on purpose.
const bad = rows.filter((row) => !row.done).filter((row) => !row.inDom || !row.inView || (row.onScreen ?? row.inPage) < 0.9);
console.log(rows.length === 0 ? "nothing was checked" : bad.length ? `MISSING at ${bad.map((row) => `${row.step} (${row.module}, ${row.phase})`).join(", ")}` : `visible in all ${rows.length} checks`);
process.exitCode = rows.length === 0 || stuck || bad.length ? 1 : 0;
