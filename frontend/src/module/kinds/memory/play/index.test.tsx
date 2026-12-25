import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { audioMixer } from "../../../../lib/audio";
import { init } from "../../../../lib/init";
import { createMutable } from "../../../../lib/mutable";
import { documentFonts } from "../../../../lib/themes";
import { applyThemeRootVars } from "../../../../ui/styles/theme-vars";
import { PageBody } from "../../../shell/play/entry/entry";
import type { InitPhase } from "../../../shell/play/entry/state";
import type { RawData } from "../body";
import type { Base } from "./base/state";
import { game, JIG } from "./base/testing";
import { memoryPlay, startMemoryPlay } from "./index";

vi.mock("../../../../lib/init");
vi.mock("../../../../lib/audio");
// A server build traps: a crash leaves the page in use.
vi.mock(import("../../../../lib/env"), async (original) => ({ ...(await original()), PANIC_MODE: "trap" as const }));
vi.mock(import("../../../../lib/themes"), async (original) => ({ ...(await original()), documentFonts: vi.fn() }));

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

it("the debug URL plays the fixture without a request, from the play button to PreStart, and outlives a second URL", async () => {
  const sent: unknown[] = [];
  vi.spyOn(window, "postMessage").mockImplementation((message: { data: unknown }) => {
    sent.push(message.data);
  });
  const request = vi.fn();
  vi.stubGlobal("fetch", request);
  const nil = "00000000-0000-0000-0000-000000000000";
  window.history.replaceState(null, "", `/module/memory/play/jig/${nil}/${nil}`);
  window.dispatchEvent(new PopStateEvent("popstate"));
  await startMemoryPlay();
  await new Promise((resolve) => setTimeout(resolve, 0));
  flush();
  flush();
  expect(request).not.toHaveBeenCalled();
  const cards = [...document.querySelectorAll('[data-testid="memory.card"] [data-testid="cards.cardText"]')];
  expect(cards.map((card) => card.textContent)).toEqual(["hello", "world", "hello", "world", "hello", "world"]);
  document.querySelector<HTMLElement>('[data-testid="player.start"]')?.click();
  flush();
  expect(document.querySelector('[data-testid="player.start"]')).toBeNull();
  // Data given directly: no JIG player to tell.
  expect(sent).toEqual([{ ModuleAssist: undefined }]);

  // A second player URL, here one with a hash, crashes and leaves the running game.
  const reported: unknown[] = [];
  const onWindowError = (event: ErrorEvent): void => {
    reported.push(event.error);
    event.preventDefault();
  };
  window.addEventListener("error", onWindowError);
  const running = document.querySelector('[data-testid="memory.card"]');
  window.history.replaceState(null, "", "#x");
  window.dispatchEvent(new PopStateEvent("popstate"));
  await new Promise((resolve) => setTimeout(resolve, 0));
  flush();
  window.removeEventListener("error", onWindowError);
  expect(reported).toHaveLength(1);
  expect(running).not.toBeNull();
  expect(document.querySelector('[data-testid="memory.card"]')).toBe(running);
});

const START = { Start: [{ navigation_handler: "Player", timer: undefined }, JIG] };
const FEEDBACK = { ModuleAssist: [{ text: "Bravo", audio: undefined, always_show: false }, "Feedback"] };

it.each([
  ["locked", false, [{}, { ModuleAssist: undefined }, "Next"], [{}, FEEDBACK]],
  ["unlocked", true, [{}, { ModuleAssist: undefined }, "Next"], [{}, FEEDBACK, START]],
])("a game without cards ends at mount with %s audio: Next without a Start, or its feedback before any Start", (_name, unlocked, plain, withFeedback) => {
  vi.mocked(audioMixer.contextAvailable).mockReturnValue(unlocked);
  for (const [feedback, expected] of [[null, plain], ["Bravo", withFeedback]] as const) {
    const sent: unknown[] = [];
    vi.spyOn(window, "postMessage").mockImplementation((message: { data: unknown }) => {
      sent.push(message.data);
    });
    const base = game({ settings: { pairs_to_display: 0 }, feedback: { text: feedback, audio: null } });
    const phase = createMutable<InitPhase<RawData, Base>>({ kind: "Ready", ready: { base, jigPlayer: true } });
    const dispose = render(() => <PageBody state={{ kind: memoryPlay, opts: { assetId: { jigId: JIG }, moduleId: JIG }, phase }} />, document.body);
    flush();
    flush();
    expect(sent).toEqual(expected);
    dispose();
  }
});
