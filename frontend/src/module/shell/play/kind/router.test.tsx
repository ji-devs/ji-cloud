import { flush } from "solid-js";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { enableIframeAudio } from "../../../../lib/audio";
import { init } from "../../../../lib/init";
import { applyThemeRootVars } from "../../../../ui/styles/theme-vars";
import { ASSET, MODULE, setUrl, settle, testKind } from "../testing";
import { startPlayer } from "./start";
import { createSkipPlayOpts } from "./state-drag-drop-matching";

vi.mock("../../../../lib/audio");
vi.mock("../../../../lib/init");

// jsdom takes seconds for the first write of the themes' properties, so it is done outside the tests' time limit.
beforeAll(() => applyThemeRootVars(), 60_000);
beforeEach(() => {
  document.body.innerHTML = '<div id="root"></div>';
  vi.spyOn(window, "postMessage").mockImplementation(() => undefined);
});
afterEach(() => {
  document.body.innerHTML = "";
});

it("renders after init, blocks the context menu and gives the kind the ids of the URL", async () => {
  setUrl("");
  vi.stubGlobal("fetch", () => new Promise(() => undefined));
  const createOpts = vi.fn((assetId, moduleId) => ({ assetId, moduleId }));
  let finishInit: () => void = () => undefined;
  vi.mocked(init).mockReturnValue(new Promise((resolve) => (finishInit = resolve)));
  const start = startPlayer({ ...testKind(), createOpts });
  await settle();
  expect(enableIframeAudio).toHaveBeenCalledTimes(1);
  expect(createOpts).not.toHaveBeenCalled();
  expect(document.getElementById("root")?.childElementCount).toBe(0);
  finishInit();
  await start;
  flush();
  expect(createOpts).toHaveBeenCalledExactlyOnceWith({ jigId: ASSET }, MODULE);
  expect(document.querySelector('[data-component="OverlayContainer"]')).not.toBeNull();
  const event = new MouseEvent("contextmenu", { cancelable: true });
  window.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(true);
});

it("what a kind prepares comes after init, and the page waits for it", async () => {
  setUrl("");
  vi.stubGlobal("fetch", () => new Promise(() => undefined));
  const createOpts = vi.fn((assetId, moduleId) => ({ assetId, moduleId }));
  let finishInit: () => void = () => undefined;
  let finishPrepare: () => void = () => undefined;
  vi.mocked(init).mockReturnValue(new Promise((resolve) => (finishInit = resolve)));
  const prepare = vi.fn(() => new Promise<void>((resolve) => (finishPrepare = resolve)));
  const start = startPlayer({ ...testKind(), createOpts }, prepare);
  await settle();
  expect(prepare).not.toHaveBeenCalled();
  finishInit();
  await settle();
  expect(prepare).toHaveBeenCalledTimes(1);
  expect(createOpts).not.toHaveBeenCalled();
  finishPrepare();
  await start;
  flush();
  expect(createOpts).toHaveBeenCalledTimes(1);
});

it.each([`/module/matching/play/jig/${ASSET}/${MODULE}`, `/module/memory/edit/jig/${ASSET}/${MODULE}`])("%s shows nothing", async (path) => {
  setUrl("", path);
  vi.mocked(init).mockResolvedValue(undefined);
  await startPlayer(testKind());
  flush();
  expect(document.getElementById("root")?.childElementCount).toBe(0);
});

it("says that an address that cannot be read is no page", async () => {
  setUrl("", `/module/memory/play/jig/damaged/${MODULE}`);
  vi.mocked(init).mockResolvedValue(undefined);
  await startPlayer(testKind());
  flush();
  expect(document.querySelector("h1")?.textContent).toBe("We can’t find this page");
});

it("the debug settings of Drag & Drop and Matching also start the play without the button", () => {
  const jigId = { jigId: ASSET };
  expect(createSkipPlayOpts(jigId, MODULE, { skipLoadJig: true, skipPlay: true, data: 1 })).toEqual({ assetId: jigId, moduleId: MODULE, forceRaw: 1, skipLoadJig: true, skipPlay: true });
  expect(createSkipPlayOpts(jigId, MODULE, { skipLoadJig: false, skipPlay: false })).toMatchObject({ forceRaw: undefined, skipPlay: false });
});
