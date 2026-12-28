import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ModuleToJigPlayerMessage } from "../../../../../contract/index";
import { createMutable } from "../../../../../lib/mutable";
import { TIME_UP, type ModulePlayPhase } from "../../../../shell/play/entry/state";
import { createRelay, type Readiness } from "./relay";

const posted: ModuleToJigPlayerMessage[] = [];
vi.mock("../../../../../lib/iframe", async (original) => ({
  ...(await original<object>()),
  postToJigPlayer: (message: ModuleToJigPlayerMessage) => void posted.push(message),
}));

beforeEach(() => void posted.splice(0));
afterEach(() => void vi.useRealTimers());

function open(hasJigPlayer = true) {
  const told: Record<string, unknown>[] = [];
  const readiness: Readiness[] = [];
  const playPhase = createMutable<ModulePlayPhase>("Playing");
  const relay = createRelay({ playPhase, hasJigPlayer, onReadiness: (now) => void readiness.push(now), tell: (message) => void told.push({ ...message }) });
  let id = 0;
  /** Sends a message, and gives the answer without what every answer has. */
  const say = (message: unknown, data?: unknown): Record<string, unknown> | undefined => {
    id += 1;
    relay.onPackageMessage({ type: "jiMessage", id, message, data });
    const answer = told.find((one) => one["id"] === id);
    if (answer === undefined) return undefined;
    const { type, id: _id, ...rest } = answer;
    expect(type).toBe("jiMessage");
    return rest;
  };
  return { relay, playPhase, told, readiness, say };
}
const OK = { ok: true };

it("hears when the activity can be seen, which the JIG player isn't told", () => {
  const { say, readiness } = open();
  expect([say("Loading"), say("Loading", 20), say("Ready")]).toEqual([OK, OK, OK]);
  expect(say("Loading", 0)?.["error"]).toContain("from 1 to 3600");
  expect(readiness).toEqual([{ loading: undefined }, { loading: 20 }, "Ready"]);
  expect(posted).toEqual([]);
});

it("ignores what isn't a jiMessage, and answers only a message with an id", () => {
  const { relay, told, playPhase } = open();
  for (const value of [undefined, null, "finished", { message: "Next" }, { type: "other", id: 1, message: "Next" }]) relay.onPackageMessage(value);
  expect([told, playPhase.get()]).toEqual([[], "Playing"]);
  relay.onPackageMessage({ type: "jiMessage", message: "PauseTimer" });
  expect([told, posted]).toEqual([[], ["PauseTimer"]]);
});

it("says what is wrong with a message, and passes nothing on", () => {
  const { say } = open();
  for (const [message, data, error] of [
    ["Dance", undefined, "unknown variant `Dance`, expected one of Next, "],
    ["toString", undefined, "unknown variant"],
    ["AddPoints", "2", "expected u32"],
    ["AddPoints", undefined, "expected u32"],
    ["PauseTimer", 4, "expected unit"],
    [{ AddPoints: 1 }, undefined, "expected enum jiMessage"],
    [7, undefined, "expected enum jiMessage"],
    ["ResetTimer", 0, "from 1 to 3600"],
    ["SetMaxPoints", 5000, "from 1 to 100"],
    ["ModuleAssist", { text: " ", type: "Feedback" }, "1 to 1000"],
    ["ModuleAssist", { text: "Hi", type: "Shout" }, "unknown variant"],
    ["Start", undefined, "unknown variant"],
    ["AddCodeSessionInfo", undefined, "unknown variant"],
  ] as const) {
    const answer = say(message, data);
    expect(answer?.["ok"]).toBe(false);
    expect(answer?.["error"]).toContain(error);
  }
  expect(posted).toEqual([]);
});

it("passes on what a package can ask for", () => {
  const { say } = open();
  for (const [message, data] of [
    ["Previous"],
    ["JumpToIndex", 3],
    ["ResetTimer", 60],
    ["PauseTimer"],
    ["UnpauseTimer"],
    ["ModuleAssist", { text: "Well done!", type: "Feedback" }],
    ["ModuleAssist", null],
    ["KeyEvent", { key: "ArrowRight" }],
    ["KeyEvent", { key: "a" }],
  ]) {
    expect(say(message, data)).toEqual(OK);
  }
  expect(posted).toEqual([
    "Previous",
    { JumpToIndex: 3 },
    { ResetTimer: 60 },
    "PauseTimer",
    "UnpauseTimer",
    { ModuleAssist: [{ text: "Well done!", audio: undefined, always_show: true }, "Feedback"] },
    { ModuleAssist: undefined },
    { KeyEvent: expect.objectContaining({ key: "ArrowRight" }) as never },
  ]);
});

it("counts points only up to the most it was told", () => {
  const { say } = open();
  expect(say("AddPoints", 2)?.["error"]).toBe("Send SetMaxPoints first");
  expect(say("SetMaxPoints", 4)).toEqual(OK);
  expect(say("AddPoints", 3)).toEqual(OK);
  expect(say("AddPoints", 2)?.["ok"]).toBe(false);
  expect(say("AddPoints", 1)).toEqual(OK);
  expect(say("SetMaxPoints", 3)?.["ok"]).toBe(false);
  expect(posted).toEqual([{ SetMaxPoints: 4 }, { AddPoints: 3 }, { AddPoints: 1 }]);
});

it("moves on once, and leaves the choice to the student after the time is up", () => {
  const { say, playPhase, relay } = open();
  expect(say("Next")).toEqual(OK);
  expect(playPhase.get()).toEqual({ Ending: "Next" });
  playPhase.set(TIME_UP);
  const refused = [["Next"], ["Previous"], ["JumpToIndex", 1], ["ResetTimer", 10], ["SetNavigationHandler", "Module"], ["ModuleAssist", { text: "Time's up!", type: "Feedback" }]];
  for (const [message, data] of refused) expect(say(message as string, data)?.["ok"]).toBe(false);
  expect([playPhase.get(), posted, relay.navigationHandler()]).toEqual([TIME_UP, [], "Player"]);
});

it("takes the steps of the buttons when it asks to", () => {
  const { say, relay, told } = open();
  expect(relay.navigationHandler()).toBe("Player");
  expect(say("SetNavigationHandler", "Module")).toEqual(OK);
  expect([relay.navigationHandler(), posted]).toEqual(["Module", [{ SetNavigationHandler: "Module" }]]);
  relay.onPlayerMessage("Next");
  relay.onPlayerMessage({ ModuleAssistDone: "Feedback" });
  expect(told.slice(1)).toEqual([
    { type: "jiMessage", message: "Next" },
    { type: "jiMessage", message: "ModuleAssistDone", data: "Feedback" },
  ]);
});

it("tells of a pause again once the page has loaded", () => {
  const { relay, told } = open();
  relay.onPackageLoad();
  relay.onPlayerMessage("Pause");
  relay.onPackageLoad();
  relay.onPlayerMessage("Play");
  relay.onPackageLoad();
  expect(told.map(({ message }) => message)).toEqual(["Pause", "Pause", "Play"]);
});

it("keeps values in the JIG player", async () => {
  const { say, relay, told } = open();
  const answerLast = (parts: { value?: string; error?: string }): Promise<void> => {
    const message = posted.at(-1);
    if (typeof message !== "object" || !("SetKey" in message || "GetKey" in message)) throw new Error("nothing asked");
    const { request } = "SetKey" in message ? message.SetKey : message.GetKey;
    relay.onPlayerMessage({ KeyAnswer: { request, value: parts.value, error: parts.error } });
    return Promise.resolve();
  };
  say("SetKey", { key: "bag", value: { keys: [1] } });
  expect(posted.at(-1)).toEqual({ SetKey: { request: expect.any(String) as never, key: "bag", value: '{"keys":[1]}' } });
  await answerLast({});
  say("SetKey", { key: "bag", value: null });
  expect(posted.at(-1)).toMatchObject({ SetKey: { value: undefined } });
  await answerLast({ error: "too large" });
  say("GetKey", { key: "bag" });
  await answerLast({ value: '{"keys":[1]}' });
  say("GetKey", { key: "none" });
  await answerLast({});
  expect(told).toEqual([
    { type: "jiMessage", id: 1, ok: true },
    { type: "jiMessage", id: 2, ok: false, error: "too large" },
    { type: "jiMessage", id: 3, ok: true, data: { keys: [1] } },
    { type: "jiMessage", id: 4, ok: true, data: null },
  ]);
  const loop: Record<string, unknown> = {};
  loop["loop"] = loop;
  expect(say("SetKey", { key: "bag", value: loop })?.["ok"]).toBe(false);
});

it("doesn't wait for ever for a JIG player that doesn't know the message", async () => {
  vi.useFakeTimers();
  const { say, told } = open();
  say("GetKey", { key: "bag" });
  await vi.advanceTimersByTimeAsync(3000);
  expect(told).toEqual([{ type: "jiMessage", id: 1, ok: false, error: "The player didn't answer" }]);
});

it("gives the same answers without a JIG player", async () => {
  const { say, told } = open(false);
  expect(say("GetKey", { key: "bag" })).toEqual({ ok: true, data: null });
  expect(say("SetKey", { key: "bag", value: false })).toEqual(OK);
  expect(say("GetKey", { key: "bag" })).toEqual({ ok: true, data: false });
  expect(say("SetMaxPoints", 2)).toEqual(OK);
  expect(say("ModuleAssist", { text: "Look", type: "Instructions" })).toEqual(OK);
  await Promise.resolve();
  expect(told.at(-1)).toEqual({ type: "jiMessage", message: "ModuleAssistDone", data: "Instructions" });
  expect(posted).toEqual([]);
});
