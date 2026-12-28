import { flush } from "solid-js";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { init } from "../../../lib/init";
import { documentFonts } from "../../../lib/themes";
import { applyThemeRootVars } from "../../../ui/styles/theme-vars";
import { byTestId, slideWith, stubPictures } from "./base/testing";
import { legacyPlay, startLegacyPlay } from "./index";

vi.mock("../../../lib/init");
vi.mock("../../../lib/audio");
vi.mock(import("../../../lib/themes"), async (original) => ({ ...(await original()), documentFonts: vi.fn() }));

// jsdom takes seconds for the first write of the themes' properties, so it is done outside the tests' time limit.
beforeAll(() => applyThemeRootVars(), 60_000);
beforeEach(() => {
  document.body.innerHTML = '<div id="root"></div>';
  vi.mocked(init).mockResolvedValue(undefined);
  vi.stubGlobal("ResizeObserver", class { observe = vi.fn(); disconnect = vi.fn(); });
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 1920, 1080));
  const loaded = () => Promise.resolve();
  vi.mocked(documentFonts).mockReturnValue({ loadFonts: loaded, loadFontsFirst: loaded, loadAllFonts: loaded });
});
afterEach(() => {
  document.body.innerHTML = "";
});

it("the debug URL shows the slide of the game's index behind the play button, on the 4:3 stage", async () => {
  vi.spyOn(window, "postMessage").mockImplementation(() => undefined);
  stubPictures();
  const request = vi.fn((url: string) => Promise.resolve(new Response(JSON.stringify(url.endsWith("game.json") ? { data: { structure: { slides: [{ filePath: "a/b" }] } } } : slideWith()))));
  vi.stubGlobal("fetch", request);
  window.history.replaceState(null, "", "/module/legacy/play/jig/debug?game_id=kl");
  window.dispatchEvent(new PopStateEvent("popstate"));
  await startLegacyPlay();
  await vi.waitFor(() => {
    flush();
    expect(byTestId("legacy.fullImage", HTMLImageElement)[0]?.src).toMatch(/\/kl\/media\/slides\/a-b\/full\.png$/);
  });
  expect(request.mock.calls.map(([url]) => url.replace(/^.*\/games\//, ""))).toEqual(["kl/json/game.json", "kl/json/slides/a-b.json"]);
  await vi.waitFor(() => {
    flush();
    expect(byTestId("player.start", HTMLElement)).toHaveLength(1);
  });
  expect(byTestId("player.modulePage", HTMLElement)[0]?.dataset["legacy"]).toBe("");
});

it("has no theme, mode or steps of its own to give the shell", () => {
  expect(legacyPlay.kind).toBe("Legacy");
  expect(legacyPlay.body.isLegacy).toBe(true);
});
