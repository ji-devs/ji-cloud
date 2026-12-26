import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { wireFixtures } from "../../contract/index";
import { audioIframeMessenger, audioMixer, BROADCAST_REQUEST_DELAY_MS, enableIframeAudio, resetAudioMixer, type AudioHandle } from "./mixer";
import { encodeFromTop } from "./mixer-iframe";
import { AUDIO_POOL_SIZE, EMPTY_AUDIO_URL } from "./mixer-top";
import { audioPathNegative, audioPathPositive, audioPathUrl } from "./path";

const golden = wireFixtures.audioMixerMessages;

/** An audio element that only records. */
class FakeAudio extends EventTarget {
  static all: FakeAudio[] = [];
  static nextPlay: () => Promise<void> = () => Promise.resolve();
  src = "";
  loop = false;
  crossOrigin: string | null = null;
  ended = false;
  error: object | null = null;
  readonly log: string[] = [];
  constructor() {
    super();
    FakeAudio.all.push(this);
  }
  load(): void {
    this.log.push("load");
  }
  play(): Promise<void> {
    this.log.push("play");
    return FakeAudio.nextPlay();
  }
  pause(): void {
    this.log.push("pause");
  }
  end(): void {
    this.ended = true;
    this.dispatchEvent(new Event("ended"));
  }
  fail(): void {
    this.error = {};
    this.dispatchEvent(new Event("error"));
  }
}

let contexts = 0;
// A mixer's window listeners live as long as its page: the tests remove what each mixer added.
let listeners: Array<[string, EventListener]> = [];

beforeEach(() => {
  vi.useFakeTimers();
  FakeAudio.all = [];
  FakeAudio.nextPlay = () => Promise.resolve();
  contexts = 0;
  listeners = [];
  vi.stubGlobal("Audio", FakeAudio);
  vi.stubGlobal(
    "AudioContext",
    class {
      readonly destination = {};
      constructor() {
        contexts += 1;
      }
      createMediaElementSource(): { connect: () => void } {
        return { connect: () => undefined };
      }
    },
  );
  const add = window.addEventListener.bind(window);
  vi.spyOn(window, "addEventListener").mockImplementation(((type: string, listener: EventListener) => {
    listeners.push([type, listener]);
    add(type, listener);
  }) as typeof window.addEventListener);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  resetAudioMixer();
});

afterEach(() => {
  for (const [type, listener] of listeners) window.removeEventListener(type, listener);
  vi.useRealTimers();
  document.body.innerHTML = "";
});

const url = (name: string): string => `https://media.example/${name}.mp3`;
const play = (name: string, isLoop = false): AudioHandle => audioMixer.play(audioPathUrl(url(name)), isLoop);
const elementOf = (name: string): FakeAudio => {
  const element = FakeAudio.all.find(({ src }) => src === url(name));
  if (element === undefined) throw new Error(`${name} is on no element`);
  return element;
};

describe("the pool of the window that plays", () => {
  it("pins the constants", () => {
    expect(AUDIO_POOL_SIZE).toBe(10);
    expect(BROADCAST_REQUEST_DELAY_MS).toBe(0);
    expect(EMPTY_AUDIO_URL).toMatch(/^data:audio\/mpeg;base64,\/\/uQxAAA/);
  });

  it("initSilently makes one context and ten silent, loaded elements, once", () => {
    audioMixer.initSilently();
    audioMixer.initSilently();
    expect(contexts).toBe(1);
    expect(FakeAudio.all).toHaveLength(10);
    for (const element of FakeAudio.all) {
      expect(element.src).toBe(EMPTY_AUDIO_URL);
      expect(element.crossOrigin).toBe("anonymous");
      expect(element.log).toEqual(["load"]);
    }
  });

  it("a mixer that nobody unlocked reports no context; an unlock tells at once", () => {
    expect(audioMixer.contextAvailable()).toBe(false);
    vi.advanceTimersByTime(BROADCAST_REQUEST_DELAY_MS);
    expect(audioMixer.contextAvailable()).toBe(false);

    resetAudioMixer();
    audioMixer.initSilently();
    expect(audioMixer.contextAvailable()).toBe(true);
  });

  it("play, pause, play again and drop work on the handle's own element", () => {
    const handle = play("a", true);
    const element = elementOf("a");
    expect(element.loop).toBe(true);
    handle.pause();
    handle.play();
    expect(element.log).toEqual(["load", "play", "pause", "play"]);
    handle.drop();
    expect(element.src).toBe(EMPTY_AUDIO_URL);
    handle.play();
    handle.pause();
    handle.drop();
    expect(element.log).toEqual(["load", "play", "pause", "play"]);
  });

  it("a dropped handle gives its element back; the eleventh sound at once gets an element of its own", () => {
    const handles = Array.from({ length: 10 }, (_, i) => play(String(i)));
    handles[3]?.drop();
    play("again");
    expect(FakeAudio.all).toHaveLength(10);
    play("eleventh");
    expect(FakeAudio.all).toHaveLength(11);
    expect(elementOf("eleventh").log.at(-1)).toBe("play");
  });

  it("a oneshot frees its element when it ends, and then runs the callback once", () => {
    const onEnded = vi.fn();
    audioMixer.playOneshotOnEnded(audioPathUrl(url("a")), onEnded);
    const element = elementOf("a");
    element.end();
    expect(element.src).toBe(EMPTY_AUDIO_URL);
    element.end();
    expect(onEnded).toHaveBeenCalledTimes(1);
  });

  it("an ended event of an element that did not end counts for nothing", () => {
    const onEnded = vi.fn();
    audioMixer.playOnEnded(audioPathUrl(url("a")), false, onEnded);
    elementOf("a").dispatchEvent(new Event("ended"));
    expect(onEnded).not.toHaveBeenCalled();
    elementOf("a").end();
    expect(onEnded).toHaveBeenCalledTimes(1);
  });

  it("a dropped handle never runs its ended callback", () => {
    const onEnded = vi.fn();
    const handle = audioMixer.playOnEnded(audioPathUrl(url("a")), false, onEnded);
    const element = elementOf("a");
    handle.drop();
    element.end();
    expect(onEnded).not.toHaveBeenCalled();
  });

  it("a sound that fails to load ends nothing, except where that was asked for", async () => {
    const onEnded = vi.fn();
    audioMixer.playOnEnded(audioPathUrl(url("a")), false, onEnded);
    elementOf("a").fail();
    expect(onEnded).not.toHaveBeenCalled();

    const { ended } = audioMixer.playUntilEnded(audioPathUrl(url("b")));
    elementOf("b").fail();
    await expect(ended).resolves.toBe("ended");
  });

  it("playUntilEnded: a refused play ends it, an aborted one does not, a drop is told apart", async () => {
    FakeAudio.nextPlay = () => Promise.reject(new DOMException("no", "NotAllowedError"));
    await expect(audioMixer.playUntilEnded(audioPathUrl(url("a"))).ended).resolves.toBe("ended");

    FakeAudio.nextPlay = () => Promise.reject(new DOMException("paused", "AbortError"));
    const settled = vi.fn();
    const { handle, ended } = audioMixer.playUntilEnded(audioPathUrl(url("b")));
    void ended.then(settled);
    await vi.advanceTimersByTimeAsync(0);
    expect(settled).not.toHaveBeenCalled();
    handle.drop();
    await expect(ended).resolves.toBe("dropped");
  });

  it("pauseAllExcept and playAllExcept leave the excepted handles alone; playAll leaves an ended sound", () => {
    const a = play("a");
    play("b");
    play("c");
    elementOf("c").ended = true;
    audioMixer.pauseAllExcept([a]);
    expect([elementOf("a"), elementOf("b"), elementOf("c")].map(({ log }) => log.at(-1))).toEqual(["play", "pause", "pause"]);
    audioMixer.playAllExcept([a]);
    expect(elementOf("a").log).toEqual(["load", "play"]);
    expect(elementOf("b").log).toEqual(["load", "play", "pause", "play"]);
    expect(elementOf("c").log).toEqual(["load", "play", "pause"]);
    audioMixer.pauseAll();
    expect(elementOf("a").log.at(-1)).toBe("pause");
    audioMixer.playAll();
    expect(elementOf("a").log.at(-1)).toBe("play");
  });
});

describe("feedback sounds of the JIG", () => {
  const setFeedback = (feedbackPositive: "keys"[], feedbackNegative: "bang"[]): void =>
    audioMixer.setFromJig({ audioEffects: { feedbackPositive, feedbackNegative } });

  it("plays one of the JIG's own", () => {
    setFeedback(["keys"], ["bang"]);
    audioMixer.playOneshot(audioPathPositive(audioMixer.getRandomPositive()));
    audioMixer.playOneshot(audioPathNegative(audioMixer.getRandomNegative()));
    expect(FakeAudio.all.map(({ src }) => src).filter((src) => src !== EMPTY_AUDIO_URL).sort()).toEqual([
      "http://localhost:4102/audio/module/feedback-negative/bang.mp3",
      "http://localhost:4102/audio/module/feedback-positive/keys.mp3",
    ]);
  });

  it("a JIG without any uses the defaults", () => {
    setFeedback([], []);
    for (let i = 0; i < 20; i += 1) {
      expect(["voiceYippee", "xylophone"]).toContain(audioMixer.getRandomPositive());
      expect(["boing", "buzz", "jumpWrong"]).toContain(audioMixer.getRandomNegative());
    }
  });
});

describe("the frames whose audio this window plays", () => {
  function frame(): { iframe: HTMLIFrameElement; source: Window; received: unknown[]; send(data: unknown): void } {
    const iframe = document.createElement("iframe");
    document.body.append(iframe);
    const source = iframe.contentWindow;
    if (source === null) throw new Error("no frame window");
    const received: unknown[] = [];
    vi.spyOn(source, "postMessage").mockImplementation(((message: unknown) => {
      received.push(message);
    }) as typeof source.postMessage);
    return { iframe, source, received, send: (data) => void window.dispatchEvent(new MessageEvent("message", { data, source })) };
  }
  const playMessage = (id: string, name: string) => ({
    data: { Play: { ...golden.audioToTop.play.data.Play, handle_id: id, url: url(name) } },
  });

  it("plays a frame's sound and tells every frame when it ended", () => {
    const [first, second] = [frame(), frame()];
    audioIframeMessenger(first.iframe);
    audioIframeMessenger(second.iframe);
    first.send(playMessage("0.25", "a"));
    elementOf("a").end();
    expect(first.received).toEqual([golden.audioFromTop["done-playing"]]);
    expect(second.received).toEqual([golden.audioFromTop["done-playing"]]);
  });

  it("follows the frame's pause, play and drop", () => {
    const { iframe, send } = frame();
    audioIframeMessenger(iframe);
    send(playMessage("0.25", "a"));
    const element = elementOf("a");
    send(golden.audioToTop["pause-handle-called"]);
    send(golden.audioToTop["play-handle-called"]);
    send(golden.audioToTop["pause-all-one"]);
    send(golden.audioToTop["pause-all-empty"]);
    send(golden.audioToTop["play-all-empty"]);
    expect(element.log).toEqual(["load", "play", "pause", "play", "pause", "play"]);
    send(golden.audioToTop["handle-dropped"]);
    expect(element.src).toBe(EMPTY_AUDIO_URL);
  });

  it("answers the frames' question about the unlock", () => {
    const { iframe, send, received } = frame();
    audioIframeMessenger(iframe);
    send(golden.audioToTop["broadcast-context-available"]);
    send(golden.audioToTop["init-silently"]);
    send(golden.audioToTop["broadcast-context-available"]);
    expect(received).toEqual([golden.audioFromTop["context-available-false"], golden.audioFromTop["context-available-true"], golden.audioFromTop["context-available-true"]]);
  });

  it("a removed frame's sounds stop, the others go on", () => {
    const [first, second] = [frame(), frame()];
    const removeFirst = audioIframeMessenger(first.iframe);
    audioIframeMessenger(second.iframe);
    first.send(playMessage("0.1", "a"));
    first.send(playMessage("0.2", "b"));
    second.send(playMessage("0.3", "c"));
    const [a, b, c] = [elementOf("a"), elementOf("b"), elementOf("c")];
    removeFirst();
    expect([a.src, b.src, c.src]).toEqual([EMPTY_AUDIO_URL, EMPTY_AUDIO_URL, url("c")]);
    // The place the last frame moved into still belongs to it.
    second.send(playMessage("0.4", "d"));
    expect(elementOf("d").log.at(-1)).toBe("play");
  });

  it("a sound of a frame that nobody registered does not play", () => {
    frame().send(playMessage("0.2", "a"));
    expect(FakeAudio.all.some((element) => element.src === url("a"))).toBe(false);
  });

  it("a frame that nobody registered, such as a stranger's code, cannot pause or unlock the sound", () => {
    const registered = frame();
    audioIframeMessenger(registered.iframe);
    registered.send(playMessage("0.25", "a"));
    const stranger = frame();
    stranger.send(golden.audioToTop["pause-all-empty"]);
    stranger.send(golden.audioToTop["pause-handle-called"]);
    stranger.send(golden.audioToTop["init-silently"]);
    expect(elementOf("a").log).toEqual(["load", "play"]);
    expect(registered.received).toEqual([]);
  });

  it("ignores noise and this window's own messages", () => {
    audioMixer.contextAvailable();
    window.dispatchEvent(new MessageEvent("message", { data: playMessage("0.25", "a"), source: window }));
    window.dispatchEvent(new MessageEvent("message", { data: playMessage("0.25", "a") }));
    frame().send({ data: "Nothing" });
    expect(FakeAudio.all).toEqual([]);
  });
});

describe("a module player's window (iframe_audio)", () => {
  // The local build makes an exception for a player opened on its own, and jsdom's window.top cannot be replaced:
  // these run the sandbox build's mixer.
  type MixerModule = typeof import("./mixer");
  let sandbox: MixerModule;
  let sent: unknown[];
  beforeEach(async () => {
    vi.resetModules();
    vi.doMock("../env", async (original) => ({ ...(await original<typeof import("../env")>()), REMOTE_TARGET: "sandbox" }));
    sandbox = await import("./mixer");
    sent = [];
    vi.stubGlobal("parent", { postMessage: (message: unknown, target: unknown) => sent.push([message, target]) });
    sandbox.enableIframeAudio();
  });
  afterEach(() => {
    vi.doUnmock("../env");
    vi.resetModules();
  });
  const fromParent = (data: unknown): void => void window.dispatchEvent(new MessageEvent("message", { data }));

  it("makes no element and sends every call to the parent in the old shape", () => {
    const handle = sandbox.audioMixer.play(audioPathUrl(url("a")), false);
    handle.pause();
    handle.play();
    sandbox.audioMixer.pauseAllExcept([handle]);
    sandbox.audioMixer.playAll();
    sandbox.audioMixer.initSilently();
    handle.drop();
    vi.advanceTimersByTime(BROADCAST_REQUEST_DELAY_MS);
    expect(sent).toStrictEqual(
      [
        { data: { Play: { url: url("a"), auto_play: true, is_loop: false, settle_on_error: false, handle_id: handle.id } } },
        { data: { PauseHandleCalled: handle.id } },
        { data: { PlayHandleCalled: handle.id } },
        { data: { PauseAll: { except: [handle.id] } } },
        golden.audioToTop["play-all-empty"],
        golden.audioToTop["init-silently"],
        { data: { HandleDropped: handle.id } },
        golden.audioToTop["broadcast-context-available"],
      ].map((message) => [message, "*"]),
    );
    expect(FakeAudio.all).toEqual([]);
  });

  it("runs the ended callback when the parent says so, and hears about the unlock", () => {
    const onEnded = vi.fn();
    const handle = sandbox.audioMixer.playOnEnded(audioPathUrl(url("a")), false, onEnded);
    fromParent({ data: { DonePlaying: handle.id } });
    fromParent({ data: { DonePlaying: handle.id } });
    expect(onEnded).toHaveBeenCalledTimes(1);
    fromParent(golden.audioFromTop["context-available-true"]);
    expect(sandbox.audioMixer.contextAvailable()).toBe(true);
    fromParent(golden.audioFromTop["context-available-false"]);
    expect(sandbox.audioMixer.contextAvailable()).toBe(false);
  });

  it("passes the parent's answers on to the frames inside it", () => {
    const iframe = document.createElement("iframe");
    document.body.append(iframe);
    const received: unknown[] = [];
    vi.spyOn(iframe.contentWindow as Window, "postMessage").mockImplementation(((message: unknown) => received.push(message)) as never);
    sandbox.audioIframeMessenger(iframe);
    fromParent(golden.audioFromTop["done-playing"]);
    fromParent(golden.audioFromTop["context-available-true"]);
    expect(received).toEqual([golden.audioFromTop["done-playing"], golden.audioFromTop["context-available-true"]]);
  });
});

it("a local module player opened on its own plays by itself", () => {
  enableIframeAudio();
  play("a");
  expect(elementOf("a").log).toEqual(["load", "play"]);
});

describe("messages to a frame", () => {
  it.each(Object.entries(golden.audioFromTop))("%s is the golden", (_name, message) => {
    expect(encodeFromTop(message.data)).toStrictEqual(message);
  });
});
