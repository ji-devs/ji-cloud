import { flush } from "solid-js";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { init } from "../../../../lib/init";
import { documentFonts } from "../../../../lib/themes";
import { applyThemeRootVars } from "../../../../ui/styles/theme-vars";
import { startFindAnswerPlay } from "./index";

vi.mock("../../../../lib/init");
vi.mock("../../../../lib/audio");
vi.mock(import("../../../../lib/themes"), async (original) => ({ ...(await original()), documentFonts: vi.fn() }));

const NIL = "00000000-0000-0000-0000-000000000000";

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

it("the debug URL shows the fixture behind the play button, without a request", async () => {
  vi.spyOn(window, "postMessage").mockImplementation(() => undefined);
  const request = vi.fn();
  vi.stubGlobal("fetch", request);
  window.history.replaceState(null, "", `/module/find-answer/play/jig/${NIL}/${NIL}`);
  window.dispatchEvent(new PopStateEvent("popstate"));
  await startFindAnswerPlay();
  await new Promise((resolve) => setTimeout(resolve, 0));
  flush();
  expect(request).not.toHaveBeenCalled();
  expect(document.querySelector('[data-testid="player.start"]')).not.toBeNull();
  expect(document.querySelectorAll(`[data-testid="board.sticker"]`)).toHaveLength(1);
});
