// The player as a student and the JIG player have it.
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { SayItContent } from "../../../../contract/index";
import * as iframe from "../../../../lib/iframe";
import { createMutable } from "../../../../lib/mutable";
import { get, mount, stubBrowser, unmountAll } from "../../../../ui/overlay/testing";
import type { ModulePlayPhase } from "../../../shell/play/entry/state";
import { sayItBody } from "../body";
import type { Base } from "./base";
import { sayItPlay } from "./index";
import { contentOf, fakeWorld, hears, itemOf, recorder, RECORDING, type Sounds } from "./testing";

vi.mock("../../../../lib/iframe", async (original) => ({ ...(await original<typeof iframe>()), postToJigPlayer: vi.fn() }));
vi.mock("../../../systems/audio-input/recorder", async () => {
  const { recorder: fake } = await import("./testing");
  return { createAudioRecorder: () => fake };
});

const ID = "00000000-0000-4000-8000-0000000000a0";
const find = (id: string): HTMLElement | null => document.querySelector(`[data-testid="sayIt.${id}"]`);
const by = (id: string): HTMLElement => get(`[data-testid="sayIt.${id}"]`, HTMLElement);
const page = (): string => document.body.textContent;
const sent = (): unknown[] => vi.mocked(iframe.postToJigPlayer).mock.calls.map(([message]) => message);
const points = (): unknown[] => sent().filter((message) => typeof message === "object" && message !== null && ("AddPoints" in message || "SetMaxPoints" in message));
const lastReport = (): unknown => sent().findLast((message) => typeof message === "object" && message !== null && "AddCodeSessionInfo" in message);

let sounds: Sounds;
beforeEach(() => {
  stubBrowser();
  vi.useFakeTimers();
  sounds = fakeWorld();
});
afterEach(() => {
  unmountAll();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  for (const mock of [...Object.values(recorder), hears]) mock.mockReset();
  vi.mocked(iframe.postToJigPlayer).mockClear();
});

const wait = async (ms: number): Promise<void> => {
  await vi.advanceTimersByTimeAsync(ms);
  flush();
};
const press = async (id: string): Promise<void> => {
  by(id).click();
  flush();
  await wait(0);
};

async function play(change: Partial<SayItContent> = {}) {
  const raw = { ...sayItBody.newWithModeAndTheme(null, "Blank"), content: contentOf(change) };
  const playPhase = createMutable<ModulePlayPhase>("PreStart");
  const base: Base = await sayItPlay.initFromRaw({ assetId: { jigId: ID }, moduleId: ID, stableModuleId: ID, asset: {} as never, raw, source: "Load", themeId: "Blank", playPhase });
  const { View } = sayItPlay;
  mount(() => <View base={base} />);
  const start = (): void => {
    playPhase.set("Playing");
    flush();
  };
  return { base, playPhase, start };
}

/** Presses a button that records, speaks for a second, and waits for the score. */
async function speak(heard: string | undefined, button = "say"): Promise<void> {
  hears.mockReturnValue(heard);
  await press(button);
  await wait(1000);
  await press("stop");
  await wait(1000);
}

/** The editor's message names every field, and None is undefined. */
function message(change: Record<string, unknown> = {}) {
  const none = { text: undefined, audio: undefined, always_show: false };
  return { content: { ...contentOf(), instructions: none, passed: none, not_yet: none, ...change } };
}

it("reads what the editor's preview sends, and refuses what it does not know", () => {
  const items = [itemOf("שלום", { id: ID, audio: RECORDING }), { ...itemOf("כן", { id: ID }), audio: undefined }];
  const read = sayItPlay.decodeRaw(message({ items, play_settings: { tries: 2, pass_mark: undefined, counts_in_score: false } }));
  if (!read.ok) throw new Error(read.error);
  expect(read.value.content).toMatchObject({ items: [items[0], { ...items[1], audio: null }], instructions: { text: null, audio: null }, play_settings: { tries: 2, pass_mark: null, counts_in_score: false } });
  for (const change of [{ items: [{}] }, { items: [], unit: "Songs" }, { items: [], pronunciation: "French" }, { items: [], play_settings: {} }]) expect(sayItPlay.decodeRaw(message(change)).ok).toBe(false);
});

it("plays through the words, and tells the JIG player of the points and the teacher of each word", async () => {
  const { playPhase, start } = await play();
  expect([document.querySelector("h1")?.textContent, page().includes("Shalom"), page().includes("1 / 3"), sent()]).toEqual(["שלום", true, true, []]);
  start();
  // From the start on, for a teacher to see who opened it.
  expect(lastReport()).toMatchObject({ AddCodeSessionInfo: { SayIt: { stable_module_id: ID, counts_in_score: true, items: [{ text: "שלום", best_score: undefined, tries: 0, skipped: false }, {}, {}] } } });
  expect(points()).toEqual([]);
  await speak("שלום");
  expect([by("score").textContent, by("score").dataset["passed"], by("feedback").textContent, by("again").textContent]).toEqual(["100out of 100", "true", "Great job! Keep going.", "Try again· 2 tries left"]);
  expect(document.activeElement).toBe(by("next"));
  expect(points()).toEqual([{ SetMaxPoints: 6 }, { AddPoints: 2 }]);
  await press("next");
  // This one has no recording to hear.
  expect([document.querySelector("h1")?.textContent, find("hear"), page().includes("2 / 3")]).toEqual(["good morning", null, true]);
  await speak("no");
  expect([by("score").dataset["passed"], by("feedback").textContent, find("play.teacher"), points().length]).toEqual(["false", "Not yet! Try once more.", null, 2]);
  await speak("good morning", "again");
  expect(points().slice(2)).toEqual([{ AddPoints: 2 }]);
  await press("next");
  await speak("תודה");
  expect(by("next").textContent).toBe("Finish");
  await press("next");
  expect([by("end").textContent, document.activeElement === by("done"), playPhase.get()]).toEqual(["Kol hakavod!You said all 3 words100your scoreAdded to your scoreDone", true, "Playing"]);
  expect(lastReport()).toMatchObject({ AddCodeSessionInfo: { SayIt: { items: [{ best_score: 100, tries: 1 }, { best_score: 100, tries: 2 }, { best_score: 100, tries: 1 }] } } });
  await press("done");
  expect(playPhase.get()).toEqual({ Ending: "Next" });
});

it("shows what the microphone hears while it records, and stops the music for it", async () => {
  const { start } = await play();
  const music = vi.spyOn(iframe.VideoPlaybackReporter.prototype, "setPlaying");
  start();
  await press("say");
  expect([document.activeElement === by("stop"), by("time").textContent, music.mock.lastCall]).toEqual([true, "0:00", [true]]);
  await wait(1100);
  expect([by("time").textContent, document.querySelectorAll('[data-color="red"] [data-quiet="false"]').length]).toEqual(["0:01", 11]);
  hears.mockReturnValue("שלום");
  await press("stop");
  expect([by("checking").textContent, music.mock.lastCall]).toEqual(["Checking how you said it…", [false]]);
});

it("plays both recordings to compare, one at a time", async () => {
  URL.createObjectURL = vi.fn(() => "blob:me");
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockReturnValue();
  const { start } = await play();
  start();
  await press("hear");
  expect(sounds.started).toHaveLength(1);
  await speak("שלום");
  await press("play.teacher");
  expect([sounds.started.length, by("play.teacher").getAttribute("aria-label")]).toEqual([2, "Stop"]);
  await press("play.me");
  expect([by("play.teacher").getAttribute("aria-label"), by("play.me").getAttribute("aria-label")]).toEqual(["Hear the teacher", "Stop"]);
  // The student's voice is let go of.
  await press("next");
  expect(URL.revokeObjectURL).toHaveBeenCalledExactlyOnceWith("blob:me");
});

it("says what fits: how close it was, and whether there is a recording to listen to", async () => {
  const { start } = await play();
  start();
  expect(page()).toContain("Listen, then say the word out loud!");
  await speak("שלו");
  expect(by("feedback").textContent).toBe("Great job! Keep going.");
  await speak("שמש", "again");
  expect(by("feedback").textContent).toBe("Not yet! Listen again and try once more.");
  await press("next");
  expect(page()).not.toContain("Listen");
  await speak("good", "say");
  expect(by("feedback").textContent).toBe("Almost! Try once more.");
});

it("goes on kindly after the last try", async () => {
  const { start } = await play({ play_settings: { tries: 1, pass_mark: 70, counts_in_score: true } });
  start();
  await speak("לא");
  expect([by("feedback").textContent, find("again")]).toEqual(["Good try! Let's go on.", null]);
});

it("lets a student without a microphone go on, and then says nothing about points", async () => {
  recorder.start.mockRejectedValue(new DOMException("no", "NotAllowedError"));
  const { start } = await play();
  start();
  for (const last of [false, false, true]) {
    await press("say");
    expect([by("trouble").textContent.startsWith("We can't use the microphone"), document.activeElement === by("again")]).toEqual([true, true]);
    await press("skip");
    expect(find("end") !== null).toBe(last);
  }
  expect([by("end").textContent, points()]).toEqual(["That's all!We couldn't check your words this time, so they don't count.Done", []]);
  expect(lastReport()).toMatchObject({ AddCodeSessionInfo: { SayIt: { items: [{ skipped: true }, { skipped: true }, { skipped: true }] } } });
});

it("says how many of the words were said, and does not count them if the teacher wants that", async () => {
  const { start } = await play({ play_settings: { tries: 3, pass_mark: 70, counts_in_score: false } });
  start();
  await speak("שלום");
  await press("next");
  await speak(undefined);
  await press("skip");
  await speak("תודה");
  // The connection goes away after a score: there is nothing to skip.
  await speak(undefined, "again");
  expect(find("skip")).toBeNull();
  await press("next");
  expect([by("end").textContent, points()]).toEqual(["Kol hakavod!You said 2 of 3 words100your scoreDone", []]);
});

it("says the instructions when it starts, and again on request", async () => {
  const { start, base } = await play({ instructions: { text: "Say it like me", audio: RECORDING } });
  expect(page()).toContain("Say it like me");
  start();
  expect(sounds.started).toHaveLength(1);
  base.handlePause?.(true);
  get('button[aria-label="Hear the instructions"]', HTMLButtonElement).click();
  expect(sounds.started).toHaveLength(2);
});

it("gives the texts on a teacher's background one of their own", async () => {
  await play();
  expect(document.querySelector("[data-plain]")?.getAttribute("data-plain")).toBe("true");
  unmountAll();
  await play({ backgrounds: { layer_1: { Color: { r: 0, g: 0, b: 0, a: 255 } }, layer_2: null } });
  expect(document.querySelector("[data-plain]")?.getAttribute("data-plain")).toBe("false");
});
