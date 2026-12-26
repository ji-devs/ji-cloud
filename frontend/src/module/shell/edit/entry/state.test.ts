import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { audioMixer } from "../../../../lib/audio";
import { unwrapJi } from "../../../../lib/crash";
import { callScreenshotService } from "../../../../lib/screenshot";
import { error } from "../../../../ui/toasts/toasts";
import { ASSET, EMPTY, fakeApi, JIG_ID, MODULE, RAW, settle, testKind, type KindOptions, type Raw } from "../testing";
import { currentStep, createEditState } from "./state";
import { createStateOpts, type StateOpts } from "./strategy";

vi.mock("../../../../lib/audio/mixer");
vi.mock("../../../../lib/screenshot");
vi.mock("../../../../ui/toasts/toasts");

let posted: unknown[] = [];
const crashes = vi.hoisted((): unknown[] => []);
// The loader hands a task's crash to handleCrash; the crash itself is what the cases check.
vi.mock("../../../../lib/crash", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../../lib/crash")>()),
  handleCrash: (crash: unknown): void => {
    crashes.push(crash);
  },
}));

beforeEach(() => {
  posted = [];
  crashes.length = 0;
  vi.mocked(callScreenshotService).mockResolvedValue(true);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(window, "postMessage").mockImplementation((message: { data: unknown }) => {
    posted.push(message.data);
  });
});
afterEach(() => {
  vi.clearAllMocks();
});

async function load(raw: Raw | null, opts: Partial<StateOpts<Raw>> = {}, options: KindOptions = {}) {
  const requests = fakeApi(raw);
  const kind = testKind(options);
  const state = createEditState(kind, { ...createStateOpts<Raw>(JIG_ID, MODULE), ...opts });
  await settle();
  return { requests, kind, state, history: unwrapJi(state.history), saves: () => requests.filter((request) => request.method === "PATCH") };
}

const COMPLETE: KindOptions = { body: { isComplete: () => true } };
const INCOMPLETE: KindOptions = { body: { isComplete: () => false } };

it("loads the draft JIG, then the draft module, then opens the editor at the saved step", async () => {
  const { requests, kind, state } = await load(RAW);
  expect(requests.map((request) => request.path)).toEqual([`/v1/jig/${ASSET}/draft`, `/v1/jig/module/draft/${MODULE}`]);
  expect(vi.mocked(audioMixer.setFromJig)).toHaveBeenCalledTimes(1);
  flush();
  expect(currentStep(state)).toBe("One");
  expect(kind.bases[0]?.args).toMatchObject({ source: "Load", raw: RAW, moduleKind: "Memory" });
  expect(kind.bases[0]?.args.themeId.get()).toBe("Chalkboard");
  expect(posted).toEqual([]);
});

it("says so when the module cannot be loaded", async () => {
  const requests = fakeApi(null);
  const state = createEditState(testKind(), createStateOpts<Raw>(JIG_ID, MODULE));
  await settle();
  expect(requests).toHaveLength(2);
  expect(crashes).toEqual([]);
  expect(state.phase.get().kind).toBe("Failed");
});

it("a module without content opens the choose page; a mode saves the new content with the JIG's theme and opens the editor", async () => {
  const { state, kind, saves } = await load(EMPTY);
  const phase = state.phase.get();
  if (phase.kind !== "Choose") throw new Error(phase.kind);
  expect(saves()).toEqual([]);
  phase.choose.onModeChange("Riddles");
  await settle();
  expect(state.phase.get().kind).toBe("Base");
  expect(kind.bases[0]?.args).toMatchObject({ source: "ChooseMode", raw: { content: { base: { mode: "Riddles", theme: "Jigzi" } } } });
  expect(saves()).toHaveLength(1);
});

it("sends the whole body with the asset id, then reports completion, then asks for the screenshot", async () => {
  const { history, saves } = await load(RAW, {}, COMPLETE);
  history.push(RAW);
  await settle();
  expect(saves()).toMatchObject([{ path: `/v1/module/draft/${MODULE}`, body: { jigId: ASSET, isComplete: true, body: { memoryGame: RAW } } }]);
  expect(posted).toEqual([]);
  saves()[0]?.answer();
  await settle();
  expect(posted).toEqual([{ Complete: [MODULE, true] }]);
  expect(callScreenshotService).toHaveBeenCalledExactlyOnceWith(JIG_ID, MODULE, "Memory", "draft", expect.any(AbortSignal));
});

it("an incomplete module gets no screenshot; the first of the failed saves tells the author, and none reports", async () => {
  const { history, saves } = await load(RAW, {}, INCOMPLETE);
  history.push(RAW);
  await settle();
  saves()[0]?.answer(500);
  await settle();
  history.push(RAW);
  await settle();
  saves()[1]?.answer(500);
  await settle();
  expect(posted).toEqual([]);
  expect(error).toHaveBeenCalledTimes(1);
  history.push(RAW);
  await settle();
  saves()[2]?.answer();
  await settle();
  expect(posted).toEqual([{ Complete: [MODULE, false] }]);
  expect(callScreenshotService).not.toHaveBeenCalled();
});

it("saves at once: only the last push of a tick is sent, and a later one aborts the running save with its message", async () => {
  const { history, saves } = await load(RAW, {}, COMPLETE);
  history.pushModify((raw) => kindTheme(raw, "Comix"));
  history.pushModify((raw) => kindTheme(raw, "Denim"));
  // No debounce: sent without any timer.
  for (let i = 0; i < 30; i++) await Promise.resolve();
  expect(saves()).toMatchObject([{ body: { body: { memoryGame: { content: { base: { theme: "Denim" } } } } } }]);
  history.pushModify((raw) => kindTheme(raw, "Sport"));
  await settle();
  expect(saves()).toHaveLength(2);
  expect(saves()[0]?.signal?.aborted).toBe(true);
  saves()[0]?.answer();
  await settle();
  expect(posted).toEqual([]);
  saves()[1]?.answer();
  await settle();
  expect(posted).toEqual([{ Complete: [MODULE, true] }]);
  expect(callScreenshotService).toHaveBeenCalledTimes(1);
});

it("a newer screenshot aborts the running one, a new save alone does not", async () => {
  vi.mocked(callScreenshotService).mockReturnValue(new Promise(() => undefined));
  const { history, saves } = await load(RAW, {}, COMPLETE);
  const signal = (at: number) => vi.mocked(callScreenshotService).mock.calls[at]?.[4];
  history.push(RAW);
  await settle();
  saves()[0]?.answer();
  await settle();
  history.push(RAW);
  await settle();
  expect(signal(0)?.aborted).toBe(false);
  saves()[1]?.answer();
  await settle();
  expect([signal(0)?.aborted, signal(1)?.aborted]).toEqual([true, false]);
});

function kindTheme(raw: Raw, theme: "Comix" | "Denim" | "Sport"): void {
  if (raw.content !== null) raw.content.base.theme = theme;
}

it("undo saves the old value and makes a new editor from it", async () => {
  const { history, saves, kind, state } = await load(RAW, {}, COMPLETE);
  history.pushModify((raw) => kindTheme(raw, "Comix"));
  history.undo();
  await settle();
  expect(saves()).toMatchObject([{ body: { body: { memoryGame: RAW } } }]);
  expect(kind.bases).toHaveLength(2);
  expect(kind.bases[1]?.args).toMatchObject({ source: "History", raw: RAW });
  expect(state.phase.get().kind).toBe("Base");
});

it("undo past the choice of a mode saves the empty body and shows the choose page", async () => {
  const { history, saves, state } = await load(EMPTY);
  const phase = state.phase.get();
  if (phase.kind !== "Choose") throw new Error(phase.kind);
  phase.choose.onModeChange("Riddles");
  await settle();
  history.undo();
  await settle();
  expect(state.phase.get().kind).toBe("Choose");
  expect(saves().at(-1)).toMatchObject({ body: { isComplete: false, body: { memoryGame: { content: null } } } });
});

it("debug options: given data without a module request, a stand-in JIG, and no saves", async () => {
  const { requests, kind, history } = await load(null, { forceRaw: RAW, skipLoadJig: true, skipSaveForDebug: true });
  expect(kind.bases[0]?.args).toMatchObject({ source: "ForceRaw", raw: RAW });
  history.push(RAW);
  await settle();
  expect(requests).toEqual([]);
});
