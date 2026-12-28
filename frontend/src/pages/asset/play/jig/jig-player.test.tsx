import { flush } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fixtures, type JigPlayerOptions, type JigResponse } from "../../../../contract/index";
import { setLimits } from "../../../../lib/limits";
import { shoreshWheelBodyExt } from "../../../../lib/module-body/shoresh-wheel";
import { OverlayContainer } from "../../../../ui/overlay-container/overlay-container";
import { JigPlayer } from "./jig-player";
import { click, component, createHarness, find, JIG_ID, makeJig, makeModule, moduleId, mount, OPTIONS, settle, signIn, stableId, type Harness } from "./testing";

const mock = vi.hoisted(() => ({ inFrame: vi.fn(() => false) }));
vi.mock("./in-frame", () => ({ isInFrame: mock.inFrame }));

vi.mock("../../../../lib/firebase", () => ({ listenForScreenshotUpdates: () => () => undefined }));

let harness: Harness;
let dispose: (() => void) | undefined;
// jsdom has none.
class NoResizeObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}
beforeEach(async () => {
  vi.stubGlobal("ResizeObserver", NoResizeObserver);
  localStorage.clear();
  setLimits({});
  await signIn(null);
  harness = createHarness();
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  vi.useRealTimers();
  // Nothing crashed: a crash replaces the page with this.
  const hasCrashed = document.querySelector("panic-message") !== null;
  document.body.innerHTML = "";
  expect(hasCrashed).toBe(false);
});

const after = async (): Promise<void> => {
  await settle();
  flush();
  await settle();
  flush();
};

async function open(jig: JigResponse | null, options: Partial<JigPlayerOptions> = {}): Promise<HTMLElement> {
  const page = mount(() => (
    <>
      <JigPlayer jigId={JIG_ID} moduleId={null} options={{ ...OPTIONS, is_student: true, ...options }} env={harness.env} />
      <OverlayContainer />
    </>
  ));
  dispose = page.dispose;
  await after();
  if (jig !== null) {
    await harness.answer("category.Get", { categories: [] });
    await harness.answer("meta.Get", { resource_types: [], age_ranges: [] });
    const metadata = harness.requests.filter(({ key }) => key === "meta.Get");
    for (const request of metadata) request.answer({ ok: true, value: { resource_types: [], age_ranges: [] } });
    await settle();
    await harness.answer("jig.GetJigPlaylists", { playlists: [] });
    await harness.answer("jig.GetLive", jig);
    await after();
  }
  return page.container;
}

const frameOf = (page: HTMLElement): HTMLIFrameElement => find(page, "iframe") as HTMLIFrameElement;

/** A message as the open module's frame posts it. */
async function post(data: unknown, source: Window | null = document.querySelector<HTMLIFrameElement>('iframe[data-slot="iframe"]')?.contentWindow ?? null): Promise<void> {
  window.dispatchEvent(new MessageEvent("message", { data: { data }, source }));
  await after();
}
const START = { Start: [{ navigation_handler: "Player", timer: undefined }, stableId(0)] };
const press = async (key: string): Promise<void> => {
  window.dispatchEvent(new KeyboardEvent("keyup", { key }));
  await after();
};
const moduleOf = (page: HTMLElement): string | undefined => new URL(frameOf(page).src).pathname.split("/").at(-1);

describe("the module's frame", () => {
  it("is made anew for every module, and for the same one again", async () => {
    const page = await open(makeJig(["Cover", "Memory"]));
    const first = frameOf(page);
    expect(moduleOf(page)).toBe(moduleId(0));
    expect([first.getAttribute("allow"), first.dataset["slot"]]).toEqual(["autoplay; fullscreen; microphone", "iframe"]);
    await click(find(page, '[data-testid="player.forward"]'));
    await after();
    const second = frameOf(page);
    expect(second).not.toBe(first);
    expect(moduleOf(page)).toBe(moduleId(1));
    expect(page.querySelectorAll("iframe")).toHaveLength(1);
    await post({ JumpToIndex: 1 });
    expect(frameOf(page)).not.toBe(second);
    expect(moduleOf(page)).toBe(moduleId(1));
  });

  it("gives way to a message for an incomplete module", async () => {
    const page = await open(makeJig([], { modules: [makeModule("Memory", 0, false), makeModule("Memory", 1)] }));
    expect(page.querySelector("iframe")).toBeNull();
    expect(find(page, component("MainEmpty")).textContent).toContain("Oops! Looks like you have some empty content in your deck!");
    await click(find(page, '[data-testid="player.forward"]'));
    await after();
    expect(page.querySelector(component("MainEmpty"))).toBeNull();
    expect(moduleOf(page)).toBe(moduleId(1));
  });

  it("is the only window whose messages count", async () => {
    const page = await open(makeJig(["Memory"], { audioBackground: "funForKids" }));
    await post(START);
    harness.sounds.length = 0;
    const session = new URL(frameOf(page).src).searchParams.get("video_playback_session");
    const playing = { VideoPlaybackChanged: { session, video: "v", playing: true } };
    const module = frameOf(page);
    for (const other of [window, null]) {
      await post(playing, other);
      await post({ JumpToIndex: 0 }, other);
    }
    expect(harness.sounds).toEqual([]);
    expect(frameOf(page)).toBe(module);
    await post(playing);
    expect(harness.sounds).toEqual(["0 pause"]);
  });
});

describe("an open module the JIG does not have", () => {
  const settings = (scoring: boolean) => ({ defaultPlayerSettings: { direction: "ltr", scoring, dragAssist: false } }) as const;

  it("leaves an empty frame, with and without scoring", async () => {
    for (const scoring of [false, true]) {
      harness = createHarness();
      expect(frameOf(await open(makeJig([], settings(scoring)))).getAttribute("src")).toBe("");
      dispose?.();
      dispose = undefined;
    }
  });
});

it("goes on loading after it is removed", async () => {
  await open(null);
  dispose?.();
  dispose = undefined;
  await harness.answer("category.Get", { categories: [] });
  expect(harness.names().filter((name) => name === "withAuth meta.Get")).toHaveLength(1);
});

describe("the controls", () => {
  it("take a key also when the element it is pressed in stops it", async () => {
    const page = await open(makeJig(["Cover", "Memory", "Poster"]));
    page.addEventListener("keyup", (event) => event.stopPropagation());
    page.dispatchEvent(new KeyboardEvent("keyup", { key: "ArrowRight", bubbles: true }));
    await after();
    expect(moduleOf(page)).toBe(moduleId(1));
  });

  it("move by one module with an arrow key", async () => {
    const page = await open(makeJig(["Cover", "Memory", "Poster", "Video"]));
    await press("ArrowRight");
    expect(moduleOf(page)).toBe(moduleId(1));
    await press("ArrowRight");
    expect(moduleOf(page)).toBe(moduleId(2));
    await press("ArrowLeft");
    expect(moduleOf(page)).toBe(moduleId(1));
  });

  it("hide the back button on the first module", async () => {
    const page = await open(makeJig(["Cover", "Memory"]));
    const back = find(page, `${component("JigPlayMoveButton")}[data-kind="back"]`);
    expect(back.style.display).toBe("none");
    await post("Next");
    expect(back.style.display).toBe("");
    const bar = find(page, `${component("JigPlayProgressBar")} > div`);
    expect(bar.style.width).toBe("50%");
    await post("Next");
    expect(bar.style.width).toBe("100%");
  });

  it("pause: the backdrop shows and the button changes", async () => {
    const page = await open(makeJig(["Memory"]));
    const landing = find(page, component("JigPlayLanding"));
    const button = find(page, `${component("JigPlayPlayPause")} button`);
    expect(find(button, component("ImgUi")).dataset["path"]).toBe("entry/jig/play/pause.svg");
    await click(button);
    expect(landing.hasAttribute("data-paused")).toBe(true);
    expect(find(button, component("ImgUi")).dataset["path"]).toBe("entry/jig/play/play.svg");
  });

  it("mirror for a right-to-left JIG and show the music button only with music", async () => {
    const page = await open(makeJig(["Memory"], { audioBackground: "funForKids", defaultPlayerSettings: { direction: "rtl", scoring: false, dragAssist: false } }));
    expect(find(page, component("JigPlayLanding")).hasAttribute("data-rtl")).toBe(true);
    const music = find(page, component("JigPlayBackgroundMusic"));
    expect(music.hasAttribute("data-playing")).toBe(true);
    await click(find(music, "button"));
    expect(music.hasAttribute("data-playing")).toBe(false);
    expect(page.querySelector(component("JigPlayPointsIndicator"))).toBeNull();
  });

  it("show the points hidden for a module without a score", async () => {
    const page = await open(makeJig(["Cover", "CardQuiz"]));
    const indicator = (): HTMLElement => find(page, component("JigPlayPointsIndicator"));
    expect(indicator().hasAttribute("data-hidden")).toBe(true);
    await post({ AddPoints: 2 });
    expect(indicator().textContent).toBe("200");
    await post("Next");
    expect(indicator().hasAttribute("data-hidden")).toBe(false);
    // A new indicator with points on it pops.
    expect(indicator().hasAttribute("data-pop")).toBe(true);
  });
});

describe("the buttons at the bottom right", () => {
  it("unfold from the menu button", async () => {
    const page = await open(makeJig(["Memory"]));
    const landing = find(page, component("JigPlayLanding"));
    const menu = find(landing, `${component("FaButton")}:has([data-icon="fa-solid fa-ellipsis-vertical"])`);
    await click(menu);
    expect(landing.hasAttribute("data-menuopen")).toBe(true);
    await click(menu);
    expect(landing.hasAttribute("data-menuopen")).toBe(false);
  });

  it("switch full screen, where the browser has it, and follow its state", async () => {
    expect((await open(makeJig(["Memory"]))).querySelector(component("JigPlayFullScreen"))).toBeNull();
    dispose?.();
    harness = createHarness();
    const request = vi.fn(async () => undefined);
    const exit = vi.fn(async () => undefined);
    const define = (target: object, name: string, value: unknown): void => void Object.defineProperty(target, name, { value, configurable: true });
    define(document, "fullscreenEnabled", true);
    define(document, "exitFullscreen", exit);
    define(document.body, "requestFullscreen", request);
    try {
      const button = find(await open(makeJig(["Memory"])), component("JigPlayFullScreen"));
      const icon = (): string | undefined => find(button, component("FaIcon")).dataset["icon"];
      await click(button);
      expect(request).toHaveBeenCalledOnce();
      // The button waits for the browser.
      expect(icon()).toBe("fa-regular fa-arrows-maximize");
      define(document, "fullscreenElement", document.body);
      document.dispatchEvent(new Event("fullscreenchange", { bubbles: true }));
      await after();
      expect(icon()).toBe("fa-regular fa-arrows-minimize");
      await click(button);
      expect(exit).toHaveBeenCalledOnce();
    } finally {
      for (const name of ["fullscreenEnabled", "exitFullscreen", "fullscreenElement"]) Reflect.deleteProperty(document, name);
      Reflect.deleteProperty(document.body, "requestFullscreen");
    }
  });
});

describe("the assist", () => {
  const instructions = (text: string | undefined, always_show = false) => ({ ModuleAssist: [{ text, audio: undefined, always_show }, "Instructions"] });

  it("opens once the module has started and closes with OK", async () => {
    const page = await open(makeJig(["Memory"]));
    await post(instructions("Match the cards"));
    expect(page.querySelector(component("OverlayTooltipInfo"))).toBeNull();
    await post(START);
    const popup = find(page, component("OverlayTooltipInfo"));
    expect(popup.textContent).toContain("Match the cards");
    expect(popup.textContent).not.toContain("Repeat");
    expect(find(page, component("JigPlayLanding")).hasAttribute("data-paused")).toBe(true);
    await click(find(popup, `${component("ButtonRect")} button`));
    expect(page.querySelector(component("OverlayTooltipInfo"))).toBeNull();
    expect(find(page, component("JigPlayLanding")).hasAttribute("data-paused")).toBe(false);
    await click(find(page, `[data-slot="module-assist"] ${component("ButtonIcon")}`));
    expect(page.querySelector(component("OverlayTooltipInfo"))).not.toBeNull();
  });

  it("stays closed when a timer starts later", async () => {
    const page = await open(makeJig(["HtmlPackage"]));
    await post(START);
    await post(instructions("Count the apples", true));
    await click(find(page, `${component("OverlayTooltipInfo")} ${component("ButtonRect")} button`));
    await post({ ResetTimer: 60 });
    expect(page.querySelector(component("JigPlayTimerIndicator"))).not.toBeNull();
    expect(page.querySelector(component("OverlayTooltipInfo"))).toBeNull();
    expect(find(page, component("JigPlayLanding")).hasAttribute("data-paused")).toBe(false);
  });

  it("repeats its sound, and has no popup when it is only a sound", async () => {
    const audio = { id: "00000000-0000-4000-8000-0000000000c1", lib: "User" };
    const page = await open(makeJig(["Memory"]));
    await post(START);
    await post({ ModuleAssist: [{ text: "Match", audio, always_show: false }, "Instructions"] });
    const buttons = [...find(page, component("OverlayTooltipInfo")).querySelectorAll(component("ButtonRect"))];
    expect(buttons.map((button) => button.textContent)).toEqual(["Repeat", "OK"]);
    await click(find(buttons[0] as Element, "button"));
    expect(harness.sounds).toEqual(["0 start assist", "1 start assist", "0 drop"]);
    await post({ ModuleAssist: [{ text: undefined, audio, always_show: false }, "InActivity"] });
    expect(page.querySelector(component("OverlayTooltipInfo"))).toBeNull();
    expect(page.querySelector(component("OverlayTooltipNoop"))).not.toBeNull();
    window.dispatchEvent(new MouseEvent("mousedown"));
    await after();
    expect(page.querySelector(component("OverlayTooltipNoop"))).toBeNull();
    expect(find(page, component("JigPlayLanding")).hasAttribute("data-paused")).toBe(false);
  });

  it("keeps the hover look of a button while the pointer goes over what is in it", async () => {
    const page = await open(makeJig(["Memory"]));
    await post(instructions("Match the cards"));
    await post(START);
    const button = find(page, `${component("OverlayTooltipInfo")} ${component("ButtonRect")}`);
    const icon = find(button, component("ImgUi"));
    const send = async (target: Element, type: string): Promise<string | undefined> => {
      target.dispatchEvent(new Event(type));
      await after();
      return icon.dataset["path"];
    };
    expect(await send(button, "pointerenter")).toBe("jig/play/icon-thumbsup-hover.svg");
    // What is inside the button component is not seen.
    expect(await send(find(button, "button"), "pointerleave")).toBe("jig/play/icon-thumbsup-hover.svg");
    expect(await send(find(icon, "img"), "pointerleave")).toBe("jig/play/icon-thumbsup-hover.svg");
    expect(await send(icon, "pointerleave")).toBe("jig/play/icon-thumbsup-hover.svg");
    expect(await send(button, "pointerleave")).toBe("jig/play/icon-thumbsup.svg");
  });

  it("goes with the module", async () => {
    const page = await open(makeJig(["Memory", "Cover"]));
    await post(instructions("Match the cards"));
    await post("Next");
    expect(page.querySelector('[data-slot="module-assist"]')).toBeNull();
    await post({ Start: [{ navigation_handler: "Player", timer: undefined }, stableId(1)] });
    expect(page.querySelector(component("OverlayTooltipInfo"))).toBeNull();
  });
});

describe("the end of a play", () => {
  it("shows the score and starts over with replay", async () => {
    const page = await open(makeJig(["CardQuiz"]));
    await post({ AddPoints: 5 });
    await post("Next");
    const popup = find(page, '[data-testid="player.done"]');
    expect(find(popup, "h2").textContent).toBe("500 (50%)");
    expect([...popup.querySelectorAll(component("JigPlayDoneAction"))].map((action) => action.textContent.trim())).toEqual(["Replay", "Exit"]);
    await click(find(popup, `${component("JigPlayDoneAction")} button`));
    await after();
    expect(page.querySelector('[data-testid="player.done"]')).toBeNull();
    expect(find(page, component("JigPlayPointsIndicator")).textContent).toBe("0");
  });

  it("lets a teacher share", async () => {
    const page = await open(makeJig(["Memory"]), { is_student: false });
    await post("Next");
    const popup = find(page, '[data-testid="player.done"]');
    expect([...popup.querySelectorAll(component("JigPlayDoneAction"))].map((action) => action.textContent.trim())).toEqual(["Replay", "Share", "Exit"]);
  });
});

describe("the end of the time", () => {
  async function runOut(scoring: boolean): Promise<HTMLElement> {
    const page = await open(makeJig(["Cover", "Memory"], { defaultPlayerSettings: { direction: "ltr", scoring, dragAssist: false } }));
    vi.useFakeTimers();
    await post({ ResetTimer: 1 });
    expect(find(page, component("JigPlayTimerIndicator")).textContent).toBe("0:01");
    vi.advanceTimersByTime(1000);
    await after();
    expect(find(page, component("JigPlayTimeUpPopup")).textContent).toContain("Time’s up!");
    return page;
  }

  it("goes on to the next module when points count", async () => {
    const page = await runOut(true);
    const popup = find(page, component("JigPlayTimeUpPopup"));
    expect(find(popup, component("JigPlayDoneAction")).textContent.trim()).toBe("Continue");
    await click(find(popup, "button"));
    await after();
    expect(moduleOf(page)).toBe(moduleId(1));
    expect(page.querySelector(component("JigPlayTimeUpPopup"))).toBeNull();
    expect(page.querySelector(component("JigPlayTimerIndicator"))).toBeNull();
  });

  it("starts the module again when they do not", async () => {
    const page = await runOut(false);
    const { src } = frameOf(page);
    const popup = find(page, component("JigPlayTimeUpPopup"));
    expect(find(popup, component("JigPlayDoneAction")).textContent.trim()).toBe("Replay");
    await click(find(popup, "button"));
    await after();
    expect(moduleOf(page)).toBe(moduleId(0));
    expect(frameOf(page).src).not.toBe(src);
    expect(page.querySelector(component("JigPlayTimeUpPopup"))).toBeNull();
  });
});

it("asks a person without an account to sign up, without a close button outside a frame", async () => {
  localStorage.setItem("PLAYED_WITHOUT_LOGIN_COUNT", "2");
  const page = await open(makeJig(["Memory"]), { is_student: false, quota: true });
  const popup = find(page, component("HomeLoginBeforePlay"));
  expect([...popup.querySelectorAll("a")].map((link) => [link.getAttribute("href"), link.textContent])).toEqual([
    ["/user/register", "Sign up"],
    [`/user/login?redirect=${encodeURIComponent(window.location.pathname)}`, "Log in"],
  ]);
  expect(popup.querySelector('[data-slot="close"]')).toBeNull();
});

it("tracks the play once the JIG is there", async () => {
  await open(makeJig(["Memory"]));
  expect(harness.env.trackEvent).toHaveBeenCalledWith("Jig Play", { IsStudent: "Yes", "Jig ID": JIG_ID, "Jig Name": "Aleph Bet" });
});

describe("the sidebar", () => {
  const OTHER_USER = { ...fixtures.userProfile, id: "00000000-0000-4000-8000-0000000000ff" };

  it("is not there for students; it opens, lists the modules and opens one", async () => {
    expect((await open(makeJig(["Cover"]))).querySelector(component("JigPlaySidebar"))).toBeNull();
    dispose?.();
    harness = createHarness();
    const page = await open(makeJig(["Cover", "Memory", "Poster"]), { is_student: false });
    const sidebar = find(page, component("JigPlaySidebar"));
    await click(find(sidebar, '[data-slot="opener"]'));
    expect(sidebar.hasAttribute("data-open")).toBe(true);
    expect(harness.env.trackEvent).toHaveBeenCalledWith("Jig Play Sidebar Jiggling");
    const modules = [...sidebar.querySelectorAll(component("SidebarModule"))];
    expect(modules.map((module) => module.hasAttribute("data-selected"))).toEqual([true, false, false]);
    await post({ ResetTimer: 60 });
    await click(modules[2] as Element);
    await after();
    expect(moduleOf(page)).toBe(moduleId(2));
    // The timer of the module before is gone.
    expect(page.querySelector(component("JigPlayTimerIndicator"))).toBeNull();
    await click(find(sidebar, '[data-slot="close"]'));
    expect(sidebar.hasAttribute("data-open")).toBe(false);
  });

  it("names the game of a wheel, and the wheel itself until that is known", async () => {
    const page = await open(makeJig(["Cover", "ShoreshWheel"]), { is_student: false });
    const name = (): string => page.querySelectorAll(component("SidebarModule"))[1]?.textContent ?? "";
    expect(name()).toContain("Shoresh Wheel");
    await harness.answer("module.GetLive", { module: { body: { shoreshWheel: shoreshWheelBodyExt.newWithModeAndTheme("BuildTheShoresh", "Blank") } } });
    flush();
    expect(name()).toContain("Build the shoresh");
    expect(harness.names().filter((key) => key.includes("module.Get"))).toEqual(["noAuth module.GetLive"]);
  });

  it("likes at once and takes it back when the request fails", async () => {
    await signIn(OTHER_USER);
    const page = await open(makeJig(["Cover"]), { is_student: false });
    const paths = (): (string | undefined)[] =>
      [...page.querySelectorAll<HTMLElement>(`${component("JigPlaySidebarAction")} ${component("ImgUi")}`)].map((image) => image.dataset["path"]?.split("/").at(-1));
    // The like is still being asked for.
    expect(paths()).toEqual(["action-info.svg"]);
    await harness.answer("jig.Liked", { is_liked: false });
    await after();
    expect(paths()).toEqual(["action-like.svg", "action-share.svg", "action-info.svg"]);
    await click(find(page, `${component("JigPlaySidebarAction")} button`));
    expect(paths()[0]).toBe("action-like-active.svg");
    expect(harness.names().at(-1)).toBe("withAuth jig.Like");
    await harness.fail("jig.Like");
    await after();
    expect(paths()[0]).toBe("action-like.svg");
  });

  it("shows the JIG's information and tells the page around it", async () => {
    const posted: unknown[] = [];
    vi.spyOn(window, "postMessage").mockImplementation((message: unknown) => void posted.push((message as { data: unknown }).data));
    mock.inFrame.mockReturnValue(true);
    const page = await open(makeJig(["Cover"]), { is_student: false });
    expect(posted).toEqual([{ CloseButtonShown: true }]);
    const info = [...page.querySelectorAll(component("JigPlaySidebarAction"))].at(-1) as Element;
    await click(info);
    await after();
    expect(posted.at(-1)).toEqual({ CloseButtonShown: false });
    const popup = find(page, component("JigPlaySidebarJigInfo"));
    expect(find(popup, "h3").textContent).toBe("Aleph Bet");
    expect(find(popup, "a").getAttribute("href")).toBe(`/community/members/${fixtures.jigResponse.authorId}`);
    expect(popup.textContent).not.toContain("Teacher resources");
    // A mousedown in the popup reaches neither its target nor the page, where it would close the popup.
    const heading = find(popup, "h3");
    const seen = vi.fn();
    heading.addEventListener("mousedown", seen);
    heading.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, composed: true }));
    await after();
    expect(seen).not.toHaveBeenCalled();
    expect(page.querySelector(component("JigPlaySidebarJigInfo"))).toBe(popup);
    await click(find(popup, component("FaButton")));
    await after();
    expect(page.querySelector(component("JigPlaySidebarJigInfo"))).toBeNull();
    // A mousedown on the page with no popup open changes nothing.
    const { length } = posted;
    window.dispatchEvent(new MouseEvent("mousedown"));
    await after();
    expect(posted.slice(length)).toEqual([]);
    dispose?.();
    dispose = undefined;
    expect(posted.at(-1)).toEqual({ CloseButtonShown: true });
  });
});
