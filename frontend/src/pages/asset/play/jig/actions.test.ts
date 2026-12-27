import { flush } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fixtures, type JigToModulePlayerMessage, type ModuleToJigPlayerMessage, type WasmModuleAssist } from "../../../../contract/index";
import {
  disposePlayer,
  loadData,
  navigateBackOrHandle,
  navigateForwardOrHandle,
  navigateFromKeyboardEvent,
  navigateToIndex,
  offerAssist,
  onModuleMessage,
  playAssistAudio,
  questionsToReviewOf,
  reloadModule,
  replayJig,
  resetVideoPlayback,
  setModuleAssist,
  showAssist,
  skipsIndex,
  toggleBackgroundAudio,
  togglePaused,
} from "./actions";
import type { JigPlayerState } from "./state";
import { openModuleHasScoring, totalMaxPoints } from "./view";
import { createHarness, loadedPlayer, makeJig, moduleId, settle, signIn, stableId, type Harness } from "./testing";

let harness: Harness;
beforeEach(async () => {
  localStorage.clear();
  await signIn(null);
  harness = createHarness();
});
afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = "";
});

/** Gives the player a frame and records what it is sent. */
function withFrame(state: JigPlayerState): JigToModulePlayerMessage[] {
  const sent: JigToModulePlayerMessage[] = [];
  const iframe = document.createElement("iframe");
  document.body.appendChild(iframe);
  iframe.src = "https://example.org/module/memory/play/x?video_playback_session=old";
  vi.spyOn(iframe.contentWindow as Window, "postMessage").mockImplementation((message: unknown) => {
    sent.push((message as { data: JigToModulePlayerMessage }).data);
  });
  state.iframe = iframe;
  return sent;
}

const START = (handler: "Player" | "Module" = "Player", timer?: number, module = 0): ModuleToJigPlayerMessage => ({
  Start: [{ navigation_handler: handler, timer }, stableId(module)],
});
const assist = (parts: Partial<WasmModuleAssist>): WasmModuleAssist => ({ text: undefined, audio: undefined, always_show: false, ...parts });
const AUDIO = { id: "00000000-0000-4000-8000-0000000000c1", lib: "User" } as const;
const key = (name: string) => ({ is_osx: false, shift: false, alt: false, ctrl_cmd: false, key: name }) as never;

describe("Custom Activities", () => {
  it("say their most points once, whatever the visits, until the JIG is played again", () => {
    const state = loadedPlayer(harness, makeJig(["Cover", "HtmlPackage", "Memory"]));
    state.maxPoints.set(6);
    navigateToIndex(state, 1);
    flush();
    expect(openModuleHasScoring(state)).toBe(false);
    onModuleMessage(state, { SetMaxPoints: 4 });
    onModuleMessage(state, { SetMaxPoints: 5 });
    onModuleMessage(state, { SetMaxPoints: 1 });
    flush();
    expect([totalMaxPoints(state), openModuleHasScoring(state)]).toEqual([11, true]);
    navigateToIndex(state, 0);
    flush();
    expect([totalMaxPoints(state), openModuleHasScoring(state)]).toEqual([11, false]);
    replayJig(state);
    flush();
    expect(totalMaxPoints(state)).toBe(6);
  });

  it("and wheels show points only when their game has some", () => {
    const state = loadedPlayer(harness, makeJig(["Cover", "AlefBetWheel", "Memory"]));
    navigateToIndex(state, 1);
    flush();
    expect(openModuleHasScoring(state)).toBe(false);
    onModuleMessage(state, { SetMaxPoints: 4 });
    flush();
    expect([totalMaxPoints(state), openModuleHasScoring(state)]).toEqual([state.maxPoints.get() + 4, true]);
  });

  it("can take the steps later than at their start", () => {
    const state = loadedPlayer(harness, makeJig(["Cover", "HtmlPackage", "Memory"]));
    const sent = withFrame(state);
    onModuleMessage(state, START());
    onModuleMessage(state, { SetNavigationHandler: "Module" });
    navigateForwardOrHandle(state);
    expect([sent, state.activeModule.get()]).toEqual([["Next"], 0]);
    onModuleMessage(state, { SetNavigationHandler: "Player" });
    navigateForwardOrHandle(state);
    expect(state.activeModule.get()).toBe(1);
  });

  it("find what another one kept, until the JIG is played again", () => {
    const state = loadedPlayer(harness, makeJig(["Cover", "HtmlPackage", "HtmlPackage"]));
    const sent = withFrame(state);
    onModuleMessage(state, { SetKey: { request: "a", key: "hasKey", value: "true" } });
    navigateToIndex(state, 2);
    onModuleMessage(state, { GetKey: { request: "b", key: "hasKey" } });
    replayJig(state);
    onModuleMessage(state, { GetKey: { request: "c", key: "hasKey" } });
    onModuleMessage(state, { SetKey: { request: "d", key: "", value: "1" } });
    expect(sent).toEqual([
      { KeyAnswer: { request: "a", value: undefined, error: undefined } },
      { KeyAnswer: { request: "b", value: "true", error: undefined } },
      { KeyAnswer: { request: "c", value: undefined, error: undefined } },
      { KeyAnswer: { request: "d", value: undefined, error: expect.stringContaining("1 to 200") as never } },
    ]);
  });
});

describe("navigation", () => {
  it("moves by one module, resets the timer, the end and the pause, and ends after the last", () => {
    const state = loadedPlayer(harness, makeJig(["Cover", "Memory"]));
    onModuleMessage(state, { ResetTimer: 5 });
    togglePaused(state);
    navigateForwardOrHandle(state);
    expect([state.activeModule.get(), state.timer.get(), state.paused.get(), state.done.get()]).toEqual([1, null, false, false]);
    navigateForwardOrHandle(state);
    expect(state.done.get()).toBe(true);
    expect(state.activeModule.get()).toBe(1);
    expect(harness.env.finishedJig).toHaveBeenCalledOnce();
    navigateBackOrHandle(state);
    expect([state.activeModule.get(), state.done.get()]).toEqual([0, false]);
    navigateBackOrHandle(state);
    expect(state.activeModule.get()).toBe(0);
  });

  it("is the module's while the module handles it; the module's own message moves the player", () => {
    const state = loadedPlayer(harness, makeJig(["Cover", "Memory"]));
    const sent = withFrame(state);
    onModuleMessage(state, START("Module"));
    navigateForwardOrHandle(state);
    navigateBackOrHandle(state);
    expect(sent).toEqual(["Next", "Previous"]);
    expect(state.activeModule.get()).toBe(0);
    onModuleMessage(state, "Next");
    expect([state.activeModule.get(), state.navigationHandler.get()]).toEqual([1, null]);
    onModuleMessage(state, "Previous");
    expect(state.activeModule.get()).toBe(0);
  });

  it("does nothing before the JIG has loaded", () => {
    const state = loadedPlayer(harness, makeJig(["Cover", "Memory"]));
    state.jig.set(null);
    navigateForwardOrHandle(state);
    navigateFromKeyboardEvent(state, key("ArrowRight"));
    expect([state.activeModule.get(), state.done.get()]).toEqual([0, false]);
  });

  it("jumps to an index or an id only when the JIG has it", () => {
    const state = loadedPlayer(harness, makeJig(["Cover", "Memory", "Poster"]));
    onModuleMessage(state, { JumpToId: moduleId(2) });
    expect(state.activeModule.get()).toBe(2);
    onModuleMessage(state, { JumpToId: moduleId(9) });
    expect(state.activeModule.get()).toBe(2);
    onModuleMessage(state, { JumpToIndex: 40 });
    expect(state.activeModule.get()).toBe(2);
    onModuleMessage(state, { JumpToIndex: 1 });
    expect(state.activeModule.get()).toBe(1);
  });

  it("follows the shown direction with the arrow keys, also when it is the URL's", () => {
    const state = loadedPlayer(harness, makeJig(["Cover", "Memory"]), { direction: "RightToLeft" });
    onModuleMessage(state, { KeyEvent: key("ArrowLeft") });
    expect(state.activeModule.get()).toBe(1);
    onModuleMessage(state, { KeyEvent: key("ArrowUp") });
    expect(state.activeModule.get()).toBe(1);
    onModuleMessage(state, { KeyEvent: key("ArrowRight") });
    expect(state.activeModule.get()).toBe(0);
  });
});

describe("a play with a code", () => {
  it("sends the session and the name at the end, outside the loader, and ignores a failure", async () => {
    const state = loadedPlayer(harness, makeJig(["CardQuiz"]), { play_token: "token", players_name: "Dana", is_student: true });
    onModuleMessage(state, START());
    onModuleMessage(state, START());
    onModuleMessage(state, { AddCodeSessionInfo: { CardQuiz: { stable_module_id: stableId(0), rounds: [{ card_index: 0, failed_tries: 1 }] } } });
    onModuleMessage(state, "Next");
    state.loader.cancel();
    await settle();
    const request = harness.requests.find((candidate) => candidate.key === "jig.codes.instance.Complete");
    expect(request).toMatchObject({
      auth: "withAuth",
      data: {
        token: "token",
        playersName: "Dana",
        session: { visited: [stableId(0)], modules: [{ CardQuiz: { stable_module_id: stableId(0), rounds: [{ card_index: 0, failed_tries: 1 }] } }] },
      },
    });
    await harness.fail("jig.codes.instance.Complete");
    expect(state.done.get()).toBe(true);
  });

  it("sends nothing without a token", async () => {
    const state = loadedPlayer(harness, makeJig(["CardQuiz"]));
    onModuleMessage(state, "Next");
    await settle();
    expect(harness.requests).toEqual([]);
  });
});

describe("the first start of a module", () => {
  it("counts the play once: the public count, then the user's", async () => {
    await signIn(fixtures.userProfile);
    const state = loadedPlayer(harness, makeJig(["Memory"]), { quota: true, is_student: false });
    onModuleMessage(state, START());
    onModuleMessage(state, START());
    await settle();
    expect(harness.names()).toEqual(["noAuth jig.Play"]);
    await harness.fail("jig.Play");
    expect(harness.names()).toEqual(["noAuth jig.Play", "withAuth jig.UserPlay"]);
    expect(JSON.parse(localStorage.getItem("PLAYED_TODAY_FREE") ?? "")).toMatchObject({ count: 1 });
    expect(state.started.get()).toBe(true);
  });

  it("counts only the public play for a person without an account, and none of a draft", async () => {
    onModuleMessage(loadedPlayer(harness, makeJig(["Memory"]), { quota: true, is_student: false }), START());
    await settle();
    await harness.answer("jig.Play", null);
    expect(harness.names()).toEqual(["noAuth jig.Play"]);
    expect(localStorage.getItem("PLAYED_WITHOUT_LOGIN_COUNT")).toBe("1");

    harness = createHarness();
    onModuleMessage(loadedPlayer(harness, makeJig(["Memory"]), { draft_or_live: "Draft" }), START());
    await settle();
    expect(harness.requests).toEqual([]);
    expect(localStorage.getItem("PLAYED_WITHOUT_LOGIN_COUNT")).toBe("1");
  });

  it("starts the background music once, or unlocks the audio without a sound", () => {
    const state = loadedPlayer(harness, makeJig(["Memory"], { audioBackground: "funForKids" }));
    onModuleMessage(state, START());
    expect(harness.sounds).toEqual(["0 start fun-for-kids.mp3 loop", "0 play", "0 play"]);
    onModuleMessage(state, START());
    expect(harness.sounds.slice(3)).toEqual(["0 play"]);

    harness = createHarness();
    onModuleMessage(loadedPlayer(harness, makeJig(["Memory"])), START());
    expect(harness.env.mixer.initSilently).toHaveBeenCalledOnce();
  });

  it("starts the timer the module asks for", () => {
    vi.useFakeTimers();
    const state = loadedPlayer(harness, makeJig(["Memory"]));
    const sent = withFrame(state);
    onModuleMessage(state, START("Player", 2));
    expect(state.timer.get()?.time.get()).toBe(2);
    vi.advanceTimersByTime(2000);
    expect(sent).toEqual(["TimerDone"]);
  });
});

describe("the timer", () => {
  beforeEach(() => void vi.useFakeTimers());

  it("stops and goes on with the module's messages and the pause button", () => {
    const state = loadedPlayer(harness, makeJig(["Memory"]));
    onModuleMessage(state, { ResetTimer: 9 });
    const time = () => state.timer.get()?.time.get();
    onModuleMessage(state, "PauseTimer");
    vi.advanceTimersByTime(2000);
    expect(time()).toBe(9);
    onModuleMessage(state, "UnpauseTimer");
    vi.advanceTimersByTime(1000);
    expect(time()).toBe(8);
    togglePaused(state);
    vi.advanceTimersByTime(1000);
    expect(time()).toBe(8);
  });

  it("ends when another module opens, which hears nothing of it", () => {
    const state = loadedPlayer(harness, makeJig(["Memory", "Cover"]));
    const sent = withFrame(state);
    onModuleMessage(state, { ResetTimer: 1 });
    navigateToIndex(state, 1);
    expect(state.timer.get()).toBeNull();
    vi.advanceTimersByTime(2000);
    expect(sent).toEqual([]);
  });
});

describe("the background music", () => {
  function playing(): JigPlayerState {
    const state = loadedPlayer(harness, makeJig(["Memory"], { audioBackground: "funForKids" }));
    onModuleMessage(state, START());
    resetVideoPlayback(state);
    harness.sounds.length = 0;
    return state;
  }
  const video = (state: JigPlayerState, name: string, isPlaying: boolean, session = state.videoSession): void =>
    onModuleMessage(state, { VideoPlaybackChanged: { session, video: name, playing: isPlaying } });

  it("waits while a video of this frame plays", () => {
    const state = playing();
    video(state, "a", true, "another session");
    expect(harness.sounds).toEqual([]);
    video(state, "a", true);
    video(state, "a", true);
    video(state, "b", true);
    video(state, "a", false);
    expect(harness.sounds).toEqual(["0 pause", "0 pause", "0 pause"]);
    video(state, "b", false);
    expect(harness.sounds.at(-1)).toBe("0 play");
  });

  it("follows its button, and stops with the videos while the player is paused", () => {
    const state = playing();
    const sent = withFrame(state);
    togglePaused(state);
    expect(harness.env.mixer.pauseAllExcept).toHaveBeenLastCalledWith([state.bgAudio]);
    togglePaused(state);
    expect(harness.env.mixer.playAllExcept).toHaveBeenLastCalledWith([state.bgAudio]);
    expect(harness.sounds).toEqual(["0 pause", "0 play"]);
    expect(sent).toEqual(["Pause", "Play"]);
    toggleBackgroundAudio(state);
    toggleBackgroundAudio(state);
    expect(harness.sounds.slice(2)).toEqual(["0 pause", "0 play"]);
  });
});

describe("the assist", () => {
  it("pauses the player while it is shown and tells the module when it is hidden", () => {
    const state = loadedPlayer(harness, makeJig(["Memory"]));
    const sent = withFrame(state);
    setModuleAssist(state, [assist({ text: "Match", audio: AUDIO }), "Instructions"]);
    showAssist(state, true);
    expect([state.moduleAssistVisible.get(), state.paused.get()]).toEqual([true, true]);
    expect(harness.sounds).toEqual(["0 start assist"]);
    playAssistAudio(state);
    expect(harness.sounds.slice(1)).toEqual(["1 start assist", "0 drop"]);
    // With a text the end of the sound hides nothing.
    harness.end(1);
    expect(state.moduleAssistVisible.get()).toBe(true);
    expect(sent).toEqual([]);
    showAssist(state, false);
    expect([state.moduleAssistVisible.get(), state.paused.get()]).toEqual([false, false]);
    expect(sent).toEqual([{ ModuleAssistDone: "Instructions" }]);
    expect(state.moduleAssist.get()).not.toBeNull();
    expect(harness.sounds.at(-1)).toBe("1 drop");
  });

  it("is none without a text and a sound", () => {
    const state = loadedPlayer(harness, makeJig(["Memory"]));
    onModuleMessage(state, { ModuleAssist: [assist({ always_show: true }), "Instructions"] });
    expect(state.moduleAssist.get()).toBeNull();
    onModuleMessage(state, { ModuleAssist: [assist({ text: "" }), "Instructions"] });
    expect(state.moduleAssist.get()?.text).toBe("");
    onModuleMessage(state, { ModuleAssist: undefined });
    expect(state.moduleAssist.get()).toBeNull();
  });

  it("waits, like the module and its timer, while the player was paused before the module started", () => {
    const state = loadedPlayer(harness, makeJig(["Memory"]));
    const sent = withFrame(state);
    togglePaused(state);
    onModuleMessage(state, START("Player", 5));
    expect(sent).toEqual(["Pause", "Pause"]);
    expect(state.timer.get()?.paused).toBe(true);
    setModuleAssist(state, [assist({ audio: AUDIO }), "InActivity"]);
    offerAssist(state);
    expect(state.moduleAssistVisible.get()).toBe(false);
    togglePaused(state);
    expect(state.moduleAssistVisible.get()).toBe(true);
    state.timer.get()?.stop();
  });

  it("holds a timer that starts while it is open, until it is closed", () => {
    const state = loadedPlayer(harness, makeJig(["HtmlPackage"]));
    onModuleMessage(state, START("Player", undefined));
    setModuleAssist(state, [assist({ text: "Well done!", always_show: true }), "Feedback"]);
    offerAssist(state);
    onModuleMessage(state, { ResetTimer: 20 });
    expect(state.timer.get()?.paused).toBe(true);
    showAssist(state, false);
    expect(state.timer.get()?.paused).toBe(false);
    togglePaused(state);
    onModuleMessage(state, { ResetTimer: 20 });
    expect(state.timer.get()?.paused).toBe(true);
    state.timer.get()?.stop();
  });

  it("lets the JIG go on when the module takes it away, unless the player is paused", () => {
    const state = loadedPlayer(harness, makeJig(["HtmlPackage"]));
    onModuleMessage(state, START("Player", 5));
    const feedback = (): void => {
      onModuleMessage(state, { ModuleAssist: [assist({ text: "Well done!", always_show: true }), "Feedback"] });
      offerAssist(state);
    };
    feedback();
    expect([state.paused.get(), state.timer.get()?.paused]).toEqual([true, true]);
    onModuleMessage(state, { ModuleAssist: undefined });
    expect([state.moduleAssistVisible.get(), state.paused.get(), state.timer.get()?.paused]).toEqual([false, false, false]);
    togglePaused(state);
    onModuleMessage(state, { ModuleAssist: undefined });
    expect(state.paused.get()).toBe(true);
    state.timer.get()?.stop();
  });

  it("shown with its button while it waited, it closes once", () => {
    const state = loadedPlayer(harness, makeJig(["Memory"]));
    const sent = withFrame(state);
    togglePaused(state);
    onModuleMessage(state, START("Player", undefined));
    setModuleAssist(state, [assist({ audio: AUDIO }), "Instructions"]);
    offerAssist(state);
    showAssist(state, true);
    showAssist(state, false);
    expect(state.moduleAssistVisible.get()).toBe(false);
    expect(state.paused.get()).toBe(false);
    expect(sent.filter((message) => typeof message === "object")).toEqual([{ ModuleAssistDone: "Instructions" }]);
  });

  it("opened while the player was paused with the pause button, it leaves the pause", () => {
    const state = loadedPlayer(harness, makeJig(["Memory"]));
    const sent = withFrame(state);
    setModuleAssist(state, [assist({ audio: AUDIO }), "Instructions"]);
    togglePaused(state);
    showAssist(state, true);
    harness.end(0);
    expect(state.moduleAssistVisible.get()).toBe(false);
    expect(state.paused.get()).toBe(true);
    expect(sent).toEqual(["Pause", { ModuleAssistDone: "Instructions" }]);
    togglePaused(state);
    expect([state.paused.get(), sent.at(-1)]).toEqual([false, "Play"]);
  });

  it("hides with the end of its sound when it has no text", () => {
    const state = loadedPlayer(harness, makeJig(["Memory"]));
    const sent = withFrame(state);
    setModuleAssist(state, [assist({ audio: AUDIO }), "InActivity"]);
    showAssist(state, true);
    harness.end(0);
    expect(state.moduleAssistVisible.get()).toBe(false);
    expect(state.paused.get()).toBe(false);
    expect(sent).toEqual([{ ModuleAssistDone: "InActivity" }]);
  });

  it("keeps instructions with the default text open after the sound", () => {
    const state = loadedPlayer(harness, makeJig(["Memory"]));
    const sent = withFrame(state);
    setModuleAssist(state, [assist({ audio: AUDIO, always_show: true }), "Instructions"]);
    showAssist(state, true);
    harness.end(0);
    expect(state.moduleAssistVisible.get()).toBe(true);
    expect(sent).toEqual([]);
  });

  it("goes for good once feedback was shown", () => {
    const state = loadedPlayer(harness, makeJig(["Memory"]));
    const sent = withFrame(state);
    setModuleAssist(state, [assist({ text: "Well done" }), "Feedback"]);
    showAssist(state, true);
    showAssist(state, false);
    expect(state.moduleAssist.get()).toBeNull();
    expect(sent).toEqual([{ ModuleAssistDone: "Feedback" }]);

    setModuleAssist(state, [assist({ audio: AUDIO }), "Feedback"]);
    showAssist(state, true);
    harness.end(0);
    expect(state.moduleAssist.get()).toBeNull();
    expect(sent).toHaveLength(2);
  });
});

describe("the removal of the player", () => {
  const playing = (timer?: number): JigPlayerState => {
    const state = loadedPlayer(harness, makeJig(["Memory"], { audioBackground: "funForKids" }));
    onModuleMessage(state, START("Player", timer));
    setModuleAssist(state, [assist({ text: "Match", audio: AUDIO }), "Instructions"]);
    playAssistAudio(state);
    harness.sounds.length = 0;
    return state;
  };

  it("stops the sounds", () => {
    const state = playing();
    harness.end(1);
    disposePlayer(state);
    expect(harness.sounds).toEqual(["1 drop", "0 drop"]);
  });

  it("stops the timer", () => {
    vi.useFakeTimers();
    disposePlayer(playing(5));
    expect(vi.getTimerCount()).toBe(0);
  });

  it("stops the sounds", () => {
    disposePlayer(playing());
    expect(harness.sounds).toEqual(["1 drop", "0 drop"]);
  });
});

describe("replay", () => {
  it("starts over from the first module without counting a play", async () => {
    const state = loadedPlayer(harness, makeJig(["CardQuiz", "Memory"]));
    onModuleMessage(state, START("Module"));
    onModuleMessage(state, { AddPoints: 2 });
    onModuleMessage(state, { AddPoints: 1 });
    expect(state.points.get()).toBe(3);
    await settle();
    navigateToIndex(state, 1);
    onModuleMessage(state, "Next");
    replayJig(state);
    expect([state.points.get(), state.activeModule.get(), state.done.get(), state.navigationHandler.get()]).toEqual([0, 0, false, null]);
    expect(state.session).toEqual({ modules: [], visited: [] });
    onModuleMessage(state, START());
    await settle();
    expect(harness.names()).toEqual(["noAuth jig.Play"]);
  });

  it("of one activity counts its points only once, and joins what Tracing reports of its visits", () => {
    const state = loadedPlayer(harness, makeJig(["Tracing", "CardQuiz"]));
    const report = (...scores: (number | undefined)[]): ModuleToJigPlayerMessage => ({
      AddCodeSessionInfo: { Tracing: { stable_module_id: stableId(0), items: scores.map((best_score, i) => ({ item_id: `i${i}`, best_score, tries: best_score === undefined ? 0 : 1 })) } },
    });
    onModuleMessage(state, START("Module"));
    onModuleMessage(state, { AddPoints: 2 });
    onModuleMessage(state, report(100, undefined));
    onModuleMessage(state, START("Module"));
    onModuleMessage(state, { AddPoints: 1 });
    onModuleMessage(state, report(60, undefined));
    expect(state.points.get()).toBe(2);
    onModuleMessage(state, { AddPoints: 1 });
    onModuleMessage(state, report(60, 50));
    expect(state.points.get()).toBe(3);
    expect(state.session.modules).toEqual([
      { Tracing: { stable_module_id: stableId(0), items: [{ item_id: "i0", best_score: 100, tries: 2 }, { item_id: "i1", best_score: 50, tries: 1 }] } },
    ]);
  });

  it("of one module reloads its frame with a new video session and keeps the points", () => {
    const state = loadedPlayer(harness, makeJig(["Memory"]));
    onModuleMessage(state, { ResetTimer: 5 });
    onModuleMessage(state, { AddPoints: 2 });
    reloadModule(state);
    expect(state.timer.get()).not.toBeNull();
    withFrame(state);
    reloadModule(state);
    expect(new URL(state.iframe?.src ?? "").searchParams.get("video_playback_session")).toBe(state.videoSession);
    expect([state.timer.get(), state.points.get()]).toEqual([null, 2]);
  });
});

describe("an Assess & Review play", () => {
  const questions = Array.from({ length: 4 }, (_, i) => ({ id: `00000000-0000-4000-8000-0000000000d${i}`, question: `Q${i}`, answer: `A${i}`, fits: ["CardQuiz"], source_ref: null }));
  const deal = (index: number, count: number) => ({ stable_module_id: stableId(index), question_ids: questions.slice(0, count).map(({ id }) => id) });

  function dealtPlayer(): JigPlayerState {
    const state = loadedPlayer(harness, makeJig(["Cover", "Matching", "CardQuiz", "WordPuzzles", "Memory"]));
    state.assessReview = {
      data: {
        ...fixtures.questionBankResponse,
        settings: { reshuffle_every_play: true, topic: "" },
        bank: { ...fixtures.questionBankResponse.bank, questions: questions as never },
        activities: [
          { stable_module_id: stableId(1), kind: "Matching", questions_per_play: 4 },
          { stable_module_id: stableId(2), kind: "CardQuiz", questions_per_play: 4 },
        ],
      },
      seed: 1,
      deal: [deal(1, 0), deal(2, 4)],
    };
    return state;
  }

  it("passes over the activities without questions, both ways", () => {
    const state = dealtPlayer();
    expect([0, 1, 2, 3].map((at) => skipsIndex(state, at))).toEqual([false, true, false, false]);
    navigateForwardOrHandle(state);
    expect(state.activeModule.get()).toBe(2);
    navigateBackOrHandle(state);
    expect(state.activeModule.get()).toBe(0);
    // A jump to one goes to the next that is played.
    onModuleMessage(state, { JumpToIndex: 1 });
    expect(state.activeModule.get()).toBe(2);
  });

  it("gets a new deal and its points with a replay", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    const state = dealtPlayer();
    replayJig(state);
    expect(state.assessReviewVersion.get()).toBe(1);
    expect(state.session.deal?.map((entry) => entry.question_ids.length)).toEqual([0, 4]);
    expect(state.session.seed).toBe(state.assessReview?.seed);
    expect(state.maxPoints.get()).toBe(8);
  });

  it("lists the missed questions with their answers; another JIG has no list", () => {
    const state = dealtPlayer();
    const round = (at: number, failed_tries: number) => ({ card_index: at, failed_tries, question_id: questions[at]?.id as string });
    onModuleMessage(state, { AddCodeSessionInfo: { CardQuiz: { stable_module_id: stableId(2), rounds: [round(0, 0), round(1, 2)] } } });
    expect(questionsToReviewOf(state)).toEqual([{ question: "Q1", answer: "A1" }]);
    expect(questionsToReviewOf(loadedPlayer(harness, makeJig(["Memory"])))).toBeUndefined();
  });
});

it("plays without what only the information needs, and says so when the JIG cannot be had", async () => {
  const state = loadedPlayer(harness, makeJig(["Memory"]));
  loadData(state);
  await settle();
  for (const key of ["category.Get", "meta.Get", "jig.GetJigPlaylists"] as const) await harness.fail(key);
  expect(state.loadFailed.get()).toBe(false);
  await harness.fail("jig.GetLive");
  expect(state.loadFailed.get()).toBe(true);
  expect(harness.env.viewedJig).not.toHaveBeenCalled();
});

describe("menus", () => {
  const follow = (state: JigPlayerState, module: number, returns = true): void =>
    onModuleMessage(state, { FollowLink: { to: { Module: stableId(module) }, returns } });
  const player = () => loadedPlayer(harness, makeJig(["Cover", "Memory", "Poster", "Matching", "Video"]));

  it("lead back to themselves, with the end of the activity and with the back button", () => {
    const state = player();
    follow(state, 3);
    expect(state.activeModule.get()).toBe(3);
    onModuleMessage(state, "Next");
    expect(state.activeModule.get()).toBe(0);
    follow(state, 1);
    navigateBackOrHandle(state);
    expect(state.activeModule.get()).toBe(0);
    // The menu's own next button goes on in order, and so does what it opens.
    navigateForwardOrHandle(state);
    navigateForwardOrHandle(state);
    expect(state.activeModule.get()).toBe(2);
  });

  it("the last activity leads back too, and does not end the JIG", () => {
    const state = player();
    follow(state, 4);
    onModuleMessage(state, "Next");
    expect(state.activeModule.get()).toBe(0);
    expect(state.done.get()).toBe(false);
  });

  it("carry on in order when the page says so", () => {
    const state = player();
    follow(state, 2, false);
    onModuleMessage(state, "Next");
    expect(state.activeModule.get()).toBe(3);
  });

  it("can open another menu, and each activity returns to the page that opened it", () => {
    const state = player();
    follow(state, 2);
    follow(state, 4);
    onModuleMessage(state, "Next");
    expect(state.activeModule.get()).toBe(2);
    onModuleMessage(state, "Next");
    expect(state.activeModule.get()).toBe(0);
  });

  it("a link back to an open menu returns to it, and doesn't lead away from it again", () => {
    const state = player();
    follow(state, 2);
    follow(state, 0);
    expect(state.menus.get()).toEqual([]);
    navigateForwardOrHandle(state);
    expect(state.activeModule.get()).toBe(1);
  });

  it("are forgotten after a jump from the sidebar and when the JIG is played again", () => {
    const state = player();
    follow(state, 2);
    onModuleMessage(state, { JumpToIndex: 3 });
    onModuleMessage(state, "Next");
    expect(state.activeModule.get()).toBe(4);
    follow(state, 1);
    replayJig(state);
    expect(state.menus.get()).toEqual([]);
  });

  it("can end the JIG, and ignore an activity that is gone and the page itself", () => {
    const state = player();
    follow(state, 9);
    follow(state, 0);
    expect(state.activeModule.get()).toBe(0);
    expect(state.menus.get()).toEqual([]);
    onModuleMessage(state, { FollowLink: { to: "Finish", returns: true } });
    expect(state.done.get()).toBe(true);
  });
});
