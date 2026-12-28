// Plays a JIG in a real browser over WebDriver and checks, at every activity, that the player's progress bar can be
// seen: in the page, and in the pixels of a screenshot (Safari can fail to draw an element that the page says is there).
//
// node check-player-bar.mjs <url> <out dir> <webdriver url> <capabilities JSON> [command that photographs the screen]
// The command gets a file name as its last argument. What it shows is what a person would see, so it decides; the
// driver's own picture is drawn by the page again and can differ.
// Ends with 0 if the bar was seen everywhere, 1 if not, and 2 if the browser wasn't ready, which says nothing about the bar.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const [url, out, driver, capabilities, ...photograph] = process.argv.slice(2);
const SETTLE = Number(process.env.SETTLE_MS ?? 5000);
const MAX_STEPS = Number(process.env.MAX_STEPS ?? 30);
/** The part of the bar that has to be seen. */
const VISIBLE = 0.9;
const NOT_READY = 2;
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

/**
 * How much of a row has the bar's colours, from 0 to 1, in the best row between `top` and `bottom`. Counts only rows
 * that together are at most as tall as the bar: a larger area in its colours is a background and not the bar.
 */
function seen(png, left, right, top, bottom, barHeight, colors) {
  let best = 0, tall = 0, bestOfThese = 0;
  const end = Math.min(png.height - 1, Math.round(bottom));
  for (let y = Math.max(0, Math.round(top)); y <= end + 1; y++) {
    let hits = 0, all = 0;
    if (y <= end) for (let x = Math.round(left); x < right; x += 2, all++) if (colors.some((color) => near(png.at(x, y), color))) hits++;
    const part = all === 0 ? 0 : hits / all;
    if (part >= VISIBLE) {
      tall++;
      bestOfThese = Math.max(bestOfThese, part);
      continue;
    }
    if (tall > 0 && tall <= barHeight) best = Math.max(best, bestOfThese);
    [tall, bestOfThese] = [0, 0];
    best = Math.max(best, part);
  }
  return Number(best.toFixed(2));
}

const LOOK = `
  const q = (s) => document.querySelector(s);
  const bar = q('[data-component="JigPlayProgressBar"]'), frame = q('iframe[data-slot="iframe"]');
  if (!bar) return { bar: null, body: document.body.innerText.slice(0, 200), href: location.href };
  const r = bar.getBoundingClientRect(), css = getComputedStyle(bar), fill = getComputedStyle(bar.firstElementChild);
  const rgb = (c) => c.match(/[\\d.]+/g).slice(0, 3).map(Number);
  let shown = true;
  for (let e = bar; e; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility !== 'visible' || Number(s.opacity) === 0) shown = false; }
  return {
    bar: { x: r.x, y: r.y, w: r.width, h: r.height }, shown, percent: bar.firstElementChild.style.width, colors: [rgb(css.backgroundColor), rgb(fill.backgroundColor)],
    module: frame && frame.src ? new URL(frame.src).pathname : null,
    done: !!q('[data-testid="player.done"]'),
    dialog: !!q('[data-component="DialogOverlay"]'),
    view: { w: innerWidth, h: innerHeight, dpr: devicePixelRatio, visual: visualViewport.height, page: document.documentElement.scrollHeight },
    ua: navigator.userAgent,
  };`;

/** Not a verdict on the player: the browser didn't start, or something else is on top of it. */
function notReady(why) {
  console.log(`NOT READY: ${why}`);
  process.exit(NOT_READY);
}

/** The first start of Safari on a new simulator can take longer than its driver waits. */
async function openBrowser(triesLeft = 4) {
  try {
    return await wd("POST", "/session", { capabilities: { alwaysMatch: JSON.parse(capabilities) } });
  } catch (error) {
    if (triesLeft === 0) notReady(`the browser did not start: ${error.message.slice(0, 160)}`);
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

/** iPadOS can put its own things over the page, such as the windows of Safari to choose from. Looks for them on a plain page. */
async function isCovered() {
  await wd("POST", `${s}/url`, { url: "about:blank" });
  await wd("POST", `${s}/execute/sync`, { script: "document.documentElement.style.background = 'rgb(0, 0, 255)'", args: [] });
  await sleep(SETTLE);
  const file = path.join(out, "00-plain-screen.png");
  execFileSync(photograph[0], [...photograph.slice(1), file], { stdio: "ignore" });
  const screen = decodePng(fs.readFileSync(file)), view = await wd("POST", `${s}/execute/sync`, { script: "return innerWidth", args: [] });
  const width = view * Number(process.env.SCREEN_SCALE ?? screen.width / view);
  for (let y = Math.round(screen.height * 0.75); y < screen.height * 0.95; y += 4)
    for (let x = Math.round(width * 0.15); x < width * 0.85; x += 4) if (!near(screen.at(x, y), [0, 0, 255])) return true;
  return false;
}

async function check(step, phase) {
  const now = await look();
  if (!now.bar) { console.log("no bar in the page", JSON.stringify(now)); return undefined; }
  if (rows.length === 0) console.log("view", JSON.stringify(now.view), now.ua);
  const name = `${String(step).padStart(2, "0")}-${phase}`;
  const { x, y, w, h } = now.bar, inset = h;
  let inPage;
  // Not next to a photograph of the screen: asking the driver for a picture makes the browser draw, which can change what is seen.
  if (photograph.length === 0) {
    const png = Buffer.from(await wd("GET", `${s}/screenshot`), "base64");
    fs.writeFileSync(path.join(out, `${name}-page.png`), png);
    const page = decodePng(png), scale = page.width / now.view.w;
    inPage = seen(page, (x + inset) * scale, (x + w - inset) * scale, (y - h) * scale, (y + 2 * h) * scale, h * scale, now.colors);
  }
  let onScreen;
  if (photograph.length > 0) {
    const file = path.join(out, `${name}-screen.png`);
    execFileSync(photograph[0], [...photograph.slice(1), file], { stdio: "ignore" });
    const screen = decodePng(fs.readFileSync(file)), k = Number(process.env.SCREEN_SCALE ?? screen.width / now.view.w);
    // Safari's own bars move the page down by an amount that it doesn't tell, so look in all of the lower part.
    onScreen = seen(screen, (x + inset) * k, (x + w - inset) * k, screen.height * 0.5, screen.height - 1, h * k, now.colors);
  }
  const row = { step, phase, module: now.module?.replace(/^\/module\//, "").split("/")[0], percent: now.percent, inDom: now.shown, inView: y + h <= now.view.h, inPage, onScreen, done: now.done };
  if (now.dialog && !now.done) throw new Error(`at activity ${step}, a popup covers the player (the time is up, or it asks to sign in)`);
  rows.push(row);
  console.log(JSON.stringify(row));
  return row;
}

try {
  if (process.env.WINDOW) {
    const [width, height] = process.env.WINDOW.split("x").map(Number);
    await wd("POST", `${s}/window/rect`, { width, height });
  }
  if (photograph.length > 0 && (await isCovered())) {
    await wd("DELETE", s).catch(() => {});
    notReady("something covers the page, see 00-plain-screen.png");
  }
  await wd("POST", `${s}/url`, { url });
  for (let i = 0; i < 40; i++) { await sleep(500); const now = await look(); if (now.bar && now.module) break; }
  for (let step = 1; step <= MAX_STEPS; step++) {
    await sleep(SETTLE);
    const before = await check(step, "opened");
    if (before === undefined || before.done) break;
    if (await startActivity()) {
      await sleep(SETTLE);
      const after = await check(step, "started");
      if (after === undefined || after.done) break;
    }
    const hasMoved = await clickOn('[data-testid="player.forward"]', async () => {
      const now = await look();
      return now.done || now.percent !== before.percent;
    });
    if (!hasMoved) {
      console.log("the forward arrow did nothing");
      break;
    }
  }
} finally {
  await wd("DELETE", s).catch(() => {});
}
fs.writeFileSync(path.join(out, "result.json"), JSON.stringify(rows, null, 2));
// At the end of the JIG a popup covers the player and dims the bar on purpose.
const checked = rows.filter((row) => !row.done);
const missing = checked.filter((row) => !row.inDom || !row.inView || (row.onScreen ?? row.inPage) < VISIBLE);
const hasFinished = rows.at(-1)?.done === true;
if (missing.length > 0) console.log(`MISSING at ${missing.map((row) => `${row.step} (${row.module}, ${row.phase})`).join(", ")}`);
else console.log(`visible in all ${checked.length} checks`);
if (!hasFinished) console.log("the JIG was not played to its end");
process.exitCode = missing.length > 0 || checked.length === 0 || !hasFinished ? 1 : 0;
