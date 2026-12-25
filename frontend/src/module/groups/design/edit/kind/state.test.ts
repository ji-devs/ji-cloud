import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ASSET, fakeApi, JIG_ID, MODULE, RAW, settle, testKind, type Raw } from "../../../../shell/edit/testing";
import { createState, type EditDebug } from "./state";

beforeEach(() => void vi.spyOn(window, "postMessage").mockImplementation(() => undefined));
afterEach(() => vi.unstubAllGlobals());

function debug(settings: Partial<ReturnType<EditDebug<Raw>["settings"]>> = {}) {
  const calls: string[] = [];
  const init = vi.fn(() => void calls.push("init"));
  return {
    calls,
    init,
    settings: () => {
      calls.push("settings");
      return { data: undefined, skipSave: false, skipLoadJig: false, ...settings };
    },
  };
}

it("starts the debug fixture for the module before it reads it, and never scrolls the stage", () => {
  fakeApi();
  const fixture = debug();
  const { opts } = createState(testKind(), fixture, JIG_ID, MODULE);
  expect(fixture.init).toHaveBeenCalledExactlyOnceWith(JIG_ID, MODULE);
  expect(fixture.calls).toEqual(["init", "settings"]);
  expect(opts).toEqual({ assetId: { jigId: ASSET }, moduleId: MODULE, isMainScrollable: false, forceRaw: undefined, skipSaveForDebug: false, skipLoadJig: false });
});

it("takes the fixture's data and switches instead of a request", async () => {
  const requests = fakeApi();
  const kind = testKind();
  const { opts } = createState(kind, debug({ data: RAW, skipSave: true, skipLoadJig: true }), JIG_ID, MODULE);
  await settle();
  expect(opts).toMatchObject({ forceRaw: RAW, skipSaveForDebug: true, skipLoadJig: true });
  expect(requests).toEqual([]);
  expect(kind.bases[0]?.args.source).toBe("ForceRaw");
});
