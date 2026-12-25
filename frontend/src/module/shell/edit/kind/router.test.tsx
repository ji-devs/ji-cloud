import { flush } from "solid-js";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { init } from "../../../../lib/init";
import { documentFonts } from "../../../../lib/themes";
import { applyThemeRootVars } from "../../../../ui/styles/theme-vars";
import { createEditState } from "../entry/state";
import { createStateOpts } from "../entry/strategy";
import { ASSET, JIG_ID, MODULE, settle, testKind, type Raw } from "../testing";
import { startEditor } from "./start";

vi.mock("../../../../lib/init");
vi.mock(import("../../../../lib/themes"), async (original) => ({ ...(await original()), documentFonts: vi.fn() }));

// jsdom takes seconds for the first write of the themes' properties, so it is done outside the tests' time limit.
beforeAll(() => applyThemeRootVars(), 60_000);
beforeEach(() => {
  document.body.innerHTML = '<div id="root"></div>';
  vi.stubGlobal("fetch", () => new Promise(() => undefined));
  vi.mocked(init).mockResolvedValue(undefined);
  const loaded = () => Promise.resolve();
  vi.mocked(documentFonts).mockReturnValue({ loadFonts: loaded, loadFontsFirst: loaded, loadAllFonts: loaded });
});
afterEach(() => {
  document.body.innerHTML = "";
});

const createState = vi.fn((assetId, moduleId) => createEditState(testKind(), createStateOpts<Raw>(assetId, moduleId)));

it.each([
  [`/module/memory/edit/jig/${ASSET}/${MODULE}`, 1],
  [`/module/matching/edit/jig/${ASSET}/${MODULE}`, 0],
  [`/module/memory/play/jig/${ASSET}/${MODULE}`, 0],
])("%s makes %i editors", async (path, editors) => {
  createState.mockClear();
  window.history.replaceState(null, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
  const order: string[] = [];
  vi.mocked(init).mockImplementation(() => Promise.resolve(void order.push("init")));
  await startEditor({ kind: "Memory", createState }, () => order.push("before"));
  await settle();
  flush();
  expect(order).toEqual(["before", "init"]);
  expect(createState.mock.calls).toEqual(editors === 1 ? [[JIG_ID, MODULE]] : []);
  expect(document.querySelectorAll('[data-component="ModulePageGridPlain"]')).toHaveLength(editors);
});
