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

const ID = "00000000-0000-4000-8000-00000000006a";
const PACKAGES = "https://europe-west1-ji-cloud-developer-sandbox.cloudfunctions.net/html-package/";

afterEach(() => {
  unmountAll();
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

it("gives the package no origin and no way out of its frame", () => {
  open("IframeData");
  const frame = get("iframe", HTMLIFrameElement);
  expect([frame.getAttribute("sandbox"), frame.getAttribute("allow")]).toEqual(["allow-scripts", "autoplay; fullscreen"]);
  const metas = [...document.head.querySelectorAll('meta[http-equiv="Content-Security-Policy"]')];
  expect(metas.map((meta) => meta.getAttribute("content"))).toEqual([`frame-src ${PACKAGES}`]);
});

it("moves on when the package says it is finished, and hears nothing else", () => {
  const playPhase = open("IframeData", "Playing");
  const { contentWindow } = get("iframe", HTMLIFrameElement);
  const say = (data: unknown, source: Window | null): void => void window.dispatchEvent(new MessageEvent("message", { data, source }));
  say("finished", window);
  say({ kind: "finished" }, contentWindow);
  expect(playPhase.get()).toBe("Playing");
  say("finished", contentWindow);
  expect(playPhase.get()).toEqual({ Ending: "Next" });
});

it("tells the package when the student pauses and goes on, and nothing else", () => {
  open("IframeData", "Playing");
  const frame = get("iframe", HTMLIFrameElement).contentWindow;
  if (frame === null) throw new Error("no frame");
  const told = vi.spyOn(frame, "postMessage").mockImplementation(() => undefined);
  const say = (data: unknown, source: Window | null): void => void window.dispatchEvent(new MessageEvent("message", { data, source }));
  for (const message of ["Pause", "Play", "TimerDone"]) say({ data: message }, window.parent);
  say({ data: "Pause" }, null);
  expect(told.mock.calls).toEqual([["pause", "*"], ["play", "*"]]);
  const load = (): void => void get("iframe", HTMLIFrameElement).dispatchEvent(new Event("load"));
  load();
  expect(told).toHaveBeenCalledTimes(2);
  say({ data: "Pause" }, window.parent);
  load();
  expect(told.mock.calls.slice(2)).toEqual([["pause", "*"], ["pause", "*"]]);
});

it("reads what an editor's preview sends", () => {
  const assist = { text: "Go", audio: null, always_show: false };
  const content = { editor_state: { step: "Three", steps_completed: ["One"] }, theme: "Chalkboard", instructions: assist, package: { id: ID, name: "maze" }, upload: null };
  expect(htmlPackagePlay.decodeRaw({ content })).toEqual({ ok: true, value: { content } });
  expect(htmlPackagePlay.decodeRaw({ content: { ...content, package: undefined, upload: undefined } })).toEqual({ ok: true, value: { content: { ...content, package: null } } });
  expect(htmlPackagePlay.decodeRaw({ content: { ...content, package: { id: "../../x", name: "maze" } } }).ok).toBe(false);
});
