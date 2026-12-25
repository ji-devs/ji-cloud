import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { AssetId } from "../../../../contract/index";
import { audioMixer } from "../../../../lib/audio";
import { UnwrapJiError, PanicError } from "../../../../lib/crash";
import { memoryBodyExt } from "../../../../lib/module-body/memory";
import { ASSET, fakeApi, liteModule, MODULE, RAW, setUrl, settle, STABLE, testKind, type KindOptions } from "../testing";
import { createGenericState, setPlayPhase, startPlayback, type StateOpts } from "./state";

vi.mock("../../../../lib/audio");

const crashes = vi.hoisted((): unknown[] => []);
// The loader hands a task's crash to handleCrash; the crash itself is what the cases check.
vi.mock("../../../../lib/crash", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../../lib/crash")>()),
  handleCrash: (error: unknown): void => {
    crashes.push(error);
  },
}));

beforeEach(() => {
  crashes.length = 0;
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  setUrl("");
});
afterEach(() => {
  document.body.innerHTML = "";
});

const JIG = { jigData: { modules: [liteModule("00000000-0000-4000-8000-0000000000b9"), liteModule()], audioEffects: { feedbackPositive: [], feedbackNegative: [] } } };
const BODY = memoryBodyExt.asBody(RAW);

async function load(opts: Partial<StateOpts<typeof RAW>> = {}, kindOptions: KindOptions = {}) {
  const kind = testKind(kindOptions);
  const state = createGenericState({ assetId: { jigId: ASSET }, moduleId: MODULE, ...opts }, kind);
  await settle();
  return { state, kind, args: kind.bases[0]?.args };
}

function crashMessage(): string {
  expect(crashes).toHaveLength(1);
  const [error] = crashes;
  if (!(error instanceof PanicError || error instanceof UnwrapJiError)) throw error;
  return error.message;
}

it("loads the live JIG, then its module, and waits in Init", async () => {
  const requests = fakeApi({ asset: JIG, body: BODY });
  const { state, args } = await load();
  expect(requests).toEqual([`/v1/jig/${ASSET}/live`, `/v1/jig/module/live/${MODULE}`]);
  expect(vi.mocked(audioMixer.setFromJig)).toHaveBeenCalledTimes(1);
  expect(state.phase.get()).toMatchObject({ kind: "Ready", ready: { jigPlayer: true } });
  expect(args).toMatchObject({ stableModuleId: STABLE, source: "Load", themeId: "Chalkboard", raw: RAW });
  expect(args?.playPhase.get()).toBe("Init");
});

it.each([
  ["?draft_or_live=draft", "draft"],
  ["?draft_or_live=live", "live"],
  ["?draft=true", "draft"],
  ["?draft_or_live=live&draft=true", "draft"],
  ["?draft=false", "live"],
])("%s loads the %s asset and module", async (search, version) => {
  setUrl(search);
  const requests = fakeApi({ asset: JIG, body: BODY });
  await load();
  expect(requests).toEqual([`/v1/jig/${ASSET}/${version}`, `/v1/jig/module/${version}/${MODULE}`]);
});

it("crashes on another draft_or_live", () => {
  setUrl("?draft_or_live=drfat");
  expect(() => createGenericState({ assetId: { jigId: ASSET }, moduleId: MODULE }, testKind())).toThrow();
});

it.each<[string, AssetId, object]>([
  ["resource", { resourceId: ASSET }, { resourceData: { cover: liteModule() } }],
  ["playlist", { playlistId: ASSET }, { playlistData: { cover: liteModule() } }],
  ["course", { courseId: ASSET }, { courseData: { cover: liteModule() } }],
])("plays the cover of a %s and leaves the mixer alone", async (type, assetId, asset) => {
  const requests = fakeApi({ asset, body: BODY });
  const { state } = await load({ assetId });
  expect(requests).toEqual([`/v1/${type}/${ASSET}/live`, `/v1/${type}/module/live/${MODULE}`]);
  expect(state.phase.get().kind).toBe("Ready");
  expect(vi.mocked(audioMixer.setFromJig)).not.toHaveBeenCalled();
});

it.each<[string, object | null, object | null, string]>([
  ["a failed asset", null, BODY, "error loading jig!"],
  ["a failed module", JIG, null, "error loading module!"],
  ["a module that is not in its JIG", { ...JIG, jigData: { ...JIG.jigData, modules: [] } }, BODY, "module not found in its jig"],
])("crashes on %s", async (_name, asset, body, message) => {
  fakeApi({ asset, body });
  const { state } = await load();
  expect(crashMessage()).toBe(message);
  expect(state.phase.get().kind).toBe("Loading");
});

it("crashes on a module that is not the cover of its resource", async () => {
  fakeApi({ asset: { resourceData: { cover: liteModule("00000000-0000-4000-8000-0000000000b9") } }, body: BODY });
  await load({ assetId: { resourceId: ASSET } });
  expect(crashMessage()).toContain("assertion `left == right` failed");
});

it("plays forced data with the stand-in JIG without a request", async () => {
  const requests = fakeApi({ asset: null });
  const { state, args } = await load({ forceRaw: RAW, skipLoadJig: true });
  expect(requests).toEqual([]);
  expect(state.phase.get()).toMatchObject({ kind: "Ready", ready: { jigPlayer: false } });
  expect(args).toMatchObject({ source: "ForceRaw", stableModuleId: MODULE, raw: RAW });
  expect(args?.raw).not.toBe(RAW);
});

it("a kind with a preload starts in Preload", async () => {
  const { args } = await load({ forceRaw: RAW, skipLoadJig: true }, { body: { hasPreload: true } });
  expect(args?.playPhase.get()).toBe("Preload");
});

it("data without a theme plays with Blank and a warning", async () => {
  const { args } = await load({ forceRaw: { content: null }, skipLoadJig: true });
  expect(args?.themeId).toBe("Blank");
  expect(console.warn).toHaveBeenCalledWith("this shouldn't happen! playing a module with no theme id...");
});

it("in a preview frame it waits for the data and then starts by itself", async () => {
  setUrl("?iframe_data=true");
  const requests = fakeApi({ asset: JIG });
  const { state, kind } = await load({ forceRaw: RAW });
  expect(requests).toEqual([`/v1/jig/${ASSET}/live`]);
  const waiting = state.phase.get();
  if (waiting.kind !== "WaitingIframeRaw") throw new Error(waiting.kind);
  waiting.onRaw(RAW);
  // A second message before the first is taken replaces it.
  waiting.onRaw(RAW);
  await settle();
  expect(state.phase.get()).toMatchObject({ kind: "Ready", ready: { jigPlayer: false } });
  expect(kind.bases).toHaveLength(1);
  expect(kind.bases[0]?.args.source).toBe("IframeData");
  expect(kind.bases[0]?.log).toEqual(['play in "PreStart"']);
});

it("forceRawEvenInIframe does not wait", async () => {
  setUrl("?iframe_data=true");
  fakeApi({ asset: JIG });
  const { args } = await load({ forceRaw: RAW, forceRawEvenInIframe: true });
  expect(args?.source).toBe("ForceRaw");
});

it("preview data for the stand-in JIG crashes on the module lookup", async () => {
  setUrl("?iframe_data=true");
  const { state } = await load({ skipLoadJig: true });
  const waiting = state.phase.get();
  if (waiting.kind !== "WaitingIframeRaw") throw new Error(waiting.kind);
  waiting.onRaw(RAW);
  await settle();
  expect(crashes).toHaveLength(1);
  expect(state.phase.get().kind).toBe("WaitingIframeRaw");
});

it("start_playback sets PreStart before the kind plays; an equal ending does not notify", async () => {
  const { kind } = await load({ forceRaw: RAW, skipLoadJig: true });
  const base = kind.bases[0];
  if (base === undefined) throw new Error("no base");
  startPlayback(base);
  expect(base.log).toEqual(['play in "PreStart"']);
  setPlayPhase(base.playPhase, { Ending: "Next" });
  const ending = base.playPhase.get();
  setPlayPhase(base.playPhase, { Ending: "Next" });
  expect(base.playPhase.get()).toBe(ending);
  setPlayPhase(base.playPhase, { Ending: null });
  expect(base.playPhase.get()).toEqual({ Ending: null });
});
