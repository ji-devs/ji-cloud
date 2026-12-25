import { flush } from "solid-js";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { init } from "../../../../lib/init";
import { documentFonts } from "../../../../lib/themes";
import { applyThemeRootVars } from "../../../../ui/styles/theme-vars";
import { startDragDropPlay } from "./index";

vi.mock("../../../../lib/init");
vi.mock("../../../../lib/audio");
// A server build traps: a crash leaves the page in use.
vi.mock(import("../../../../lib/env"), async (original) => ({ ...(await original()), PANIC_MODE: "trap" as const }));
vi.mock(import("../../../../lib/themes"), async (original) => ({ ...(await original()), documentFonts: vi.fn() }));
vi.mock("../../../systems/stickers/stickers-raw", () => import("../testing"));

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

it("the debug URL shows the fixture without a request and without the play button, can be played, and outlives a second URL", async () => {
  vi.spyOn(window, "postMessage").mockImplementation(() => undefined);
  const request = vi.fn();
  vi.stubGlobal("fetch", request);
  window.history.replaceState(null, "", `/module/drag-drop/play/jig/${NIL}/${NIL}`);
  window.dispatchEvent(new PopStateEvent("popstate"));
  await startDragDropPlay();
  await new Promise((resolve) => setTimeout(resolve, 600));
  flush();
  expect(request).not.toHaveBeenCalled();
  expect(document.querySelector('[data-testid="player.start"]')).toBeNull();
  const shown = [...document.querySelectorAll<HTMLElement>('[data-testid="fakeSticker"]')];
  expect(shown.map(({ textContent, style }) => [textContent, style.cursor])).toEqual([["Hello World this is a long line of text", ""], ["picture", "pointer"]]);

  // A second player URL, here one with a hash, crashes and leaves the running game.
  const reported: unknown[] = [];
  const onWindowError = (event: ErrorEvent): void => {
    reported.push(event.error);
    event.preventDefault();
  };
  window.addEventListener("error", onWindowError);
  await new Promise((resolve) => setTimeout(resolve, 0));
  flush();
  const running = document.querySelector('[data-testid="fakeSticker"]');
  window.history.replaceState(null, "", "#x");
  window.dispatchEvent(new PopStateEvent("popstate"));
  await new Promise((resolve) => setTimeout(resolve, 0));
  flush();
  window.removeEventListener("error", onWindowError);
  expect(reported).toHaveLength(1);
  expect(running).not.toBeNull();
  expect(document.querySelector('[data-testid="fakeSticker"]')).toBe(running);
});
