import { flush } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import { createMutable } from "../../../../lib/mutable";
import { get, mount, unmountAll } from "../../../../ui/overlay/testing";
import type { InitSource, ModulePlayPhase } from "../../../shell/play/entry/state";
import { htmlPackageBody } from "../body";
import { htmlPackagePlay } from "./index";
import { createBase } from "./base/state";
import { HtmlPackageView } from "./base/view";

vi.mock("../../../../lib/audio/mixer");
let isScreenshot = false;
vi.mock("../../../../lib/screenshot", () => ({ isScreenshotUrl: () => isScreenshot }));

const ID = "00000000-0000-4000-8000-00000000006a";
const PACKAGES = "https://europe-west1-ji-cloud-developer-sandbox.cloudfunctions.net/html-package/";

afterEach(() => {
  unmountAll();
  isScreenshot = false;
  for (const meta of document.head.querySelectorAll("meta")) meta.remove();
});

function open(source: InitSource, phase: ModulePlayPhase = "PreStart") {
  const raw = htmlPackageBody.newWithModeAndTheme(null, "Chalkboard");
  if (raw.content !== null) raw.content.package = { id: ID, name: "maze" };
  const playPhase = createMutable<ModulePlayPhase>(phase);
  const base = createBase({ assetId: { jigId: ID }, moduleId: ID, stableModuleId: ID, asset: {} as never, raw, source, themeId: "Chalkboard", playPhase });
  mount(() => <HtmlPackageView base={base} />);
  return playPhase;
}
const frames = () => [...document.querySelectorAll("iframe")];

it("waits for the instructions, and then stays", () => {
  const playPhase = open("Load");
  expect(frames()).toEqual([]);
  playPhase.set("Playing");
  flush();
  const [frame] = frames();
  playPhase.set({ Ending: null });
  flush();
  expect(frames()).toEqual([frame]);
});

it("starts at once in the editor's preview", () => {
  open("IframeData");
  expect(frames().map((frame) => frame.getAttribute("src"))).toEqual([`${PACKAGES}${ID}/index.html`]);
});

it("fills the stage at once when its picture is made", () => {
  isScreenshot = true;
  open("Load");
  expect(get("iframe", HTMLIFrameElement).className).toContain("pictured");
});

it("gives the package no origin and no way out of its frame", () => {
  open("IframeData");
  const frame = get("iframe", HTMLIFrameElement);
  expect([frame.getAttribute("sandbox"), frame.getAttribute("allow")]).toEqual(["allow-scripts", "autoplay; fullscreen"]);
  const metas = [...document.head.querySelectorAll('meta[http-equiv="Content-Security-Policy"]')];
  expect(metas.map((meta) => meta.getAttribute("content"))).toEqual([`frame-src ${PACKAGES}`]);
});

const say = (data: unknown, source: Window | null): void => void window.dispatchEvent(new MessageEvent("message", { data, source }));

it("hears the package's own window only", () => {
  const playPhase = open("IframeData", "Playing");
  const { contentWindow } = get("iframe", HTMLIFrameElement);
  const next = { type: "jiMessage", id: "1", message: "Next" };
  say(next, window);
  say(next, null);
  expect(playPhase.get()).toBe("Playing");
  say(next, contentWindow);
  expect(playPhase.get()).toEqual({ Ending: "Next" });
});

it("marks when the package can be seen, for the screenshot service", () => {
  open("IframeData", "Playing");
  const { contentWindow } = get("iframe", HTMLIFrameElement);
  const marks = [["Loading", undefined], ["Loading", 20], ["Ready", undefined]].map(([message, data]) => {
    say({ type: "jiMessage", message, data }, contentWindow);
    flush();
    return get("[data-testid='htmlPackage.stage']", HTMLElement).dataset["readiness"];
  });
  expect(marks).toEqual(["loading", "20", "ready"]);
});

it("tells the package what the JIG player says, and what it missed while it loaded", () => {
  open("IframeData", "Playing");
  const frame = get("iframe", HTMLIFrameElement).contentWindow;
  if (frame === null) throw new Error("no frame");
  const told = vi.spyOn(frame, "postMessage").mockImplementation(() => undefined);
  say({ data: "Pause" }, null);
  say({ data: "Dance" }, window.parent);
  expect(told).not.toHaveBeenCalled();
  say({ data: "Pause" }, window.parent);
  get("iframe", HTMLIFrameElement).dispatchEvent(new Event("load"));
  const pause = [{ type: "jiMessage", message: "Pause" }, "*"];
  expect(told.mock.calls).toEqual([pause, pause]);
});

it("reads what an editor's preview sends", () => {
  const assist = { text: "Go", audio: null, always_show: false };
  const content = { editor_state: { step: "Three", steps_completed: ["One"] }, theme: "Chalkboard", instructions: assist, package: { id: ID, name: "maze" }, upload: null };
  expect(htmlPackagePlay.decodeRaw({ content })).toEqual({ ok: true, value: { content } });
  expect(htmlPackagePlay.decodeRaw({ content: { ...content, package: undefined, upload: undefined } })).toEqual({ ok: true, value: { content: { ...content, package: null } } });
  expect(htmlPackagePlay.decodeRaw({ content: { ...content, package: { id: "../../x", name: "maze" } } }).ok).toBe(false);
});
