import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { audioMixer } from "../../../../lib/audio";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import { documentFonts } from "../../../../lib/themes";
import { MODULE, RAW, setUrl, STABLE, testKind, type KindOptions, type Mode, type Raw, type Step, type TestBase } from "../testing";
import { PageBody } from "./entry";
import { ENDING_FINISHED_MS } from "./ending/state";
import { setPlayPhase, startPlayback, type GenericState, type InitPhase, type PlayBase } from "./state";

vi.mock("../../../../lib/audio");
vi.mock(import("../../../../lib/themes"), async (original) => ({ ...(await original()), documentFonts: vi.fn() }));

let dispose: (() => void) | undefined;
let sent: unknown[] = [];
let soundIsReady: Mutable<boolean>;

beforeEach(() => {
  setUrl("");
  sent = [];
  vi.stubGlobal("ResizeObserver", class { observe = vi.fn(); disconnect = vi.fn(); });
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 1920, 1080));
  const loaded = () => Promise.resolve();
  vi.mocked(documentFonts).mockReturnValue({ loadFonts: loaded, loadFontsFirst: loaded, loadAllFonts: loaded });
  // The player is this window: the module is opened on its own.
  vi.spyOn(window, "postMessage").mockImplementation((message: { data: unknown }) => {
    sent.push(message.data);
  });
  vi.spyOn(console, "info").mockImplementation(() => undefined);
  soundIsReady = createMutable(false);
  vi.mocked(audioMixer.contextAvailable).mockImplementation(() => soundIsReady.get());
  vi.mocked(audioMixer.contextAvailableSignal).mockImplementation(() => soundIsReady.signal());
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
  vi.useRealTimers();
});

const TEXT = { text: "Find the pairs", audio: null };

function readyState(options: KindOptions, jigPlayer: boolean, skipPlay: boolean): { state: GenericState<Raw, Mode, Step, TestBase>; base: TestBase } {
  const kind = testKind(options);
  const base = kind.initFromRaw({
    assetId: { jigId: MODULE },
    moduleId: MODULE,
    stableModuleId: STABLE,
    asset: { jig: { id: MODULE } } as never,
    raw: RAW,
    source: "Load",
    themeId: "Blank",
    playPhase: createMutable<PlayBase["playPhase"] extends { get(): infer P } ? P : never>(options.body?.hasPreload === true ? "Preload" : "Init"),
  }) as TestBase;
  const phase = createMutable<InitPhase<Raw, TestBase>>({ kind: "Ready", ready: { base, jigPlayer } });
  return { state: { kind, opts: { assetId: { jigId: MODULE }, moduleId: MODULE, skipPlay }, phase }, base };
}

function mountState(state: GenericState<Raw, Mode, Step, TestBase>): void {
  dispose = render(() => <PageBody state={state} />, document.body);
  flush();
  flush();
}

function mount(options: KindOptions = {}, { jigPlayer = true, skipPlay = false } = {}): TestBase {
  const { state, base } = readyState(options, jigPlayer, skipPlay);
  mountState(state);
  return base;
}

function receive(data: unknown): void {
  window.dispatchEvent(new MessageEvent("message", { data }));
  flush();
}

const playButton = (): HTMLElement | null => document.querySelector('[data-component="ModulePlayButton"]');
const START = { Start: [{ navigation_handler: "Player", timer: undefined }, STABLE] };

it("posts ready, and Start with the instructions after the click", () => {
  const base = mount({ assist: TEXT, config: { navigation_handler: "Player", timer: 3 } });
  expect(sent).toEqual([{}]);
  playButton()?.click();
  flush();
  expect(base.log).toEqual(['play in "PreStart"']);
  expect(sent.slice(1)).toEqual([
    { Start: [{ navigation_handler: "Player", timer: 3 }, STABLE] },
    { ModuleAssist: [{ text: "Find the pairs", audio: undefined, always_show: false }, "Instructions"] },
  ]);
  expect(base.playPhase.get()).toBe("PreStart");
  expect(playButton()).toBeNull();
});

it("starts by itself with unlocked audio, in the same message order", () => {
  soundIsReady.set(true);
  const base = mount();
  expect(sent).toEqual([{}, START]);
  // No instructions: the play begins at once.
  expect(base.playPhase.get()).toBe("Playing");
});

it("starts when the sound is unlocked while the button shows", () => {
  const base = mount();
  expect(base.playPhase.get()).toBe("Init");
  soundIsReady.set(true);
  flush();
  expect(base.playPhase.get()).toBe("Playing");
});

it.each([true, false])("skipPlay starts without the button, whose icons are never asked for: %s", (skipPlay) => {
  const sources: string[] = [];
  const source = vi.spyOn(HTMLImageElement.prototype, "setAttribute").mockImplementation(function setAttribute(this: Element, name, value) {
    if (name === "src") sources.push(value);
    Element.prototype.setAttribute.call(this, name, value);
  });
  expect(mount({}, { skipPlay }).playPhase.get()).toBe(skipPlay ? "Playing" : "Init");
  source.mockRestore();
  expect(sources.filter((url) => url.includes("_common/play/play"))).toHaveLength(skipPlay ? 0 : 2);
});

it("a module whose saved data cannot be drawn crashes, shows nothing and posts nothing", () => {
  const { state } = readyState({}, true, false);
  const checkRender = () => {
    throw new Error("not yet implemented");
  };
  mountState({ ...state, kind: { ...state.kind, checkRender } });
  expect(document.querySelectorAll("panic-message")).toHaveLength(1);
  expect(document.querySelector("[data-slot=main]")).toBeNull();
  expect(sent).toEqual([]);
});

it("shows no module and posts nothing before the stage has a size", () => {
  // Neither side has a size yet: the first measurement is no size at all.
  let measure: (() => void) | undefined;
  vi.stubGlobal("ResizeObserver", class { observe = vi.fn(); disconnect = vi.fn(); constructor(resized: () => void) { measure = resized; } });
  const rect = vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 0, 0));
  mount();
  expect([document.querySelector("[data-slot=main]"), sent]).toEqual([null, []]);
  rect.mockReturnValue(new DOMRect(0, 0, 1920, 1080));
  measure?.();
  flush();
  flush();
  expect(document.querySelector("[data-slot=main]")).not.toBeNull();
  expect(sent).toEqual([{}]);
});

it("without a JIG player it posts no ready message and no Start, and plays", () => {
  const base = mount({}, { jigPlayer: false });
  playButton()?.click();
  flush();
  expect(sent).toEqual([]);
  expect(base.playPhase.get()).toBe("Playing");
});

it("ModuleAssistDone starts the play once; later it is the kind's; navigation and the pause are the kind's", () => {
  const base = mount({ assist: TEXT }, { skipPlay: true });
  base.log.length = 0;
  receive({ data: { ModuleAssistDone: "Instructions" } });
  expect(base.playPhase.get()).toBe("Playing");
  expect(base.log).toEqual([]);
  receive({ data: { ModuleAssistDone: "Feedback" } });
  receive({ data: "Next" });
  receive({ data: "Previous" });
  receive({ data: "Pause" });
  receive({ data: "Play" });
  expect(base.log).toEqual(["assist ended Feedback", 'navigate "Next"', 'navigate "Previous"', "pause true", "pause false"]);
  receive({ other: true });
  expect(console.info).toHaveBeenLastCalledWith("hmmm got other iframe message...");
});

it("posts feedback when the kind sets it", () => {
  const base = mount();
  base.feedback.set({ text: "Bravo", audio: null });
  flush();
  expect(sent.at(-1)).toEqual({ ModuleAssist: [{ text: "Bravo", audio: undefined, always_show: false }, "Feedback"] });
});

it("each ending posts Next only when it is Next, and nothing follows its 3000 ms", () => {
  vi.useFakeTimers();
  const base = mount({}, { skipPlay: true });
  sent = [];
  for (const kind of ["Positive", "Negative"] as const) {
    setPlayPhase(base.playPhase, { Ending: kind });
    flush();
  }
  expect(sent).toEqual([]);
  setPlayPhase(base.playPhase, { Ending: "Next" });
  flush();
  expect(sent).toEqual(["Next"]);
  expect(ENDING_FINISHED_MS).toBe(3000);
  vi.advanceTimersByTime(ENDING_FINISHED_MS * 2);
  flush();
  expect(sent).toEqual(["Next"]);
});

it("the end of the time ends the play, and nothing moves on by itself after it", () => {
  const base = mount({}, { skipPlay: true });
  sent = [];
  receive({ data: "TimerDone" });
  setPlayPhase(base.playPhase, { Ending: "Next" });
  base.feedback.set({ text: "Bravo", audio: null });
  flush();
  expect([base.playPhase.get(), sent]).toEqual([{ Ending: null }, []]);
});

it("without a JIG player the feedback is over at once", () => {
  const base = mount({}, { jigPlayer: false, skipPlay: true });
  base.log.length = 0;
  base.feedback.set({ text: "Bravo", audio: null });
  flush();
  expect([base.log, sent]).toEqual([["assist ended Feedback"], []]);
});

it.each([[false, "try again"], [true, null]] as const)("an activity that cannot be loaded, on a screenshot page: %s", (isScreenshot, button) => {
  setUrl(isScreenshot ? "?screenshot=true" : "");
  const { state } = readyState({}, true, false);
  state.phase.set({ kind: "Failed" });
  mountState(state);
  expect(document.querySelector("button")?.textContent.toLowerCase().trim() ?? null).toBe(button);
  expect(document.querySelector("panic-message") !== null).toBe(isScreenshot);
});

it("a screenshot page shows the module alone and never starts", () => {
  setUrl("?screenshot=true");
  soundIsReady.set(true);
  const base = mount();
  expect(document.querySelector("article")).not.toBeNull();
  expect(playButton()).toBeNull();
  expect(sent).toEqual([{}]);
  setPlayPhase(base.playPhase, { Ending: "Next" });
  flush();
  expect(sent).toHaveLength(1);
});

it("a preload shows its veil until the kind moves to Init", () => {
  const base = mount({ body: { hasPreload: true } });
  expect(document.querySelector('[data-component="ModulePreload"]')?.textContent).toBe("Please wait...");
  setPlayPhase(base.playPhase, "Init");
  flush();
  expect(document.querySelector('[data-component="ModulePreload"]')).toBeNull();
  expect(playButton()).not.toBeNull();
});

it.each([true, false])("the page has the 4:3 stage of old games only when the kind is legacy: %s", (isLegacy) => {
  mount({ body: { isLegacy } });
  expect(document.querySelector('[data-testid="player.modulePage"]')?.hasAttribute("data-legacy")).toBe(isLegacy);
});

it("the play button has another icon while the pointer is on it", () => {
  mount();
  const shown = (): (string | undefined)[] =>
    [...document.querySelectorAll<HTMLElement>('[data-testid="player.start"] [data-component="ImgUi"]')].filter((icon) => !icon.className.includes("hidden")).map((icon) => icon.dataset["path"]);
  const button = document.querySelector('[data-testid="player.start"]');
  expect(shown()).toEqual(["module/_common/play/play.svg"]);
  button?.dispatchEvent(new MouseEvent("mouseenter"));
  flush();
  expect(shown()).toEqual(["module/_common/play/play-active.svg"]);
  button?.dispatchEvent(new MouseEvent("mouseleave"));
  flush();
  expect(shown()).toEqual(["module/_common/play/play.svg"]);
});

it("forwards arrow keys only", () => {
  mount();
  sent = [];
  for (const key of ["a", "Delete", "ArrowLeft"]) window.dispatchEvent(new KeyboardEvent("keyup", { key, shiftKey: true }));
  expect(sent).toMatchObject([{ KeyEvent: { key: "ArrowLeft", shift: true, alt: false, ctrl_cmd: false } }]);
});

it("keeps the arrow keys when there is no JIG player", () => {
  mount({}, { jigPlayer: false });
  sent = [];
  window.dispatchEvent(new KeyboardEvent("keyup", { key: "ArrowLeft" }));
  expect(sent).toEqual([]);
});

it("an arrow key that the module used stays with it", () => {
  mount();
  sent = [];
  const input = document.body.appendChild(document.createElement("input"));
  input.addEventListener("keydown", (event) => event.preventDefault());
  for (const type of ["keydown", "keyup"]) input.dispatchEvent(new KeyboardEvent(type, { key: "ArrowRight", bubbles: true, cancelable: true }));
  expect(sent).toEqual([]);
  input.dispatchEvent(new KeyboardEvent("keyup", { key: "ArrowRight", bubbles: true }));
  expect(sent).toHaveLength(1);
});

it("forwards an arrow key and starts on a click also when an inner element stops the event", () => {
  const base = mount();
  sent = [];
  const input = document.body.appendChild(document.createElement("input"));
  input.addEventListener("keyup", (event) => event.stopPropagation());
  input.dispatchEvent(new KeyboardEvent("keyup", { key: "ArrowUp", bubbles: true }));
  expect(sent).toMatchObject([{ KeyEvent: { key: "ArrowUp" } }]);

  const button = document.querySelector<HTMLElement>('[data-testid="player.start"]');
  button?.addEventListener("click", (event) => event.stopPropagation());
  button?.click();
  flush();
  expect(base.playPhase.get()).toBe("Playing");
});

it("while loading it shows an empty block; waiting for preview data it posts ready and reads the data", () => {
  const { state, base } = readyState({}, false, false);
  state.phase.set({ kind: "Loading" });
  mountState(state);
  expect(document.querySelector('[data-slot="main"]')?.childElementCount).toBe(0);
  expect(sent).toEqual([]);

  const onRaw = vi.fn();
  state.phase.set({ kind: "WaitingIframeRaw", onRaw });
  flush();
  expect(sent).toEqual([{}]);
  receive({ data: "Play" });
  receive("text");
  expect(onRaw).not.toHaveBeenCalled();
  expect(console.info).toHaveBeenCalledTimes(2);
  receive({ data: { content: 1 } });
  expect(onRaw).toHaveBeenCalledExactlyOnceWith({ content: null });

  state.phase.set({ kind: "Ready", ready: { base, jigPlayer: false } });
  startPlayback(base);
  flush();
  receive({ data: { content: 1 } });
  expect(onRaw).toHaveBeenCalledTimes(1);
  expect(document.querySelector("article")).not.toBeNull();
  expect(playButton()).toBeNull();
});
