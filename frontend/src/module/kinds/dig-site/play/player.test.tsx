// The player as a student and the JIG player have it, on the flat board: the tests' browser has no 3D graphics.
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { DigSiteContent } from "../../../../contract/index";
import * as iframe from "../../../../lib/iframe";
import { createMutable } from "../../../../lib/mutable";
import { byText, click, get, mount, stubBrowser, unmountAll } from "../../../../ui/overlay/testing";
import type { ModulePlayPhase } from "../../../shell/play/entry/state";
import { digSiteBody } from "../body";
import type { Base } from "./base";
import { digSitePlay } from "./index";
import { artifact, contentOf, fakeRecordings, isBare, isHiding, RECORDING, squareWith } from "./testing";

vi.mock("../../../../lib/iframe", async (original) => ({ ...(await original<typeof iframe>()), postToJigPlayer: vi.fn() }));
vi.mock("./scene/scene", () => ({ createScene: () => Promise.reject(new Error("no 3D here")) }));

const ID = "00000000-0000-4000-8000-0000000000a0";
const by = (id: string): HTMLElement => get(`[data-testid="digSite.${id}"]`, HTMLElement);
const sent = (): unknown[] => vi.mocked(iframe.postToJigPlayer).mock.calls.map(([message]) => message);
const lastReport = (): unknown => sent().findLast((message) => typeof message === "object" && message !== null && "AddCodeSessionInfo" in message);

beforeEach(() => {
  stubBrowser();
  vi.useFakeTimers();
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});
afterEach(() => {
  unmountAll();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.mocked(iframe.postToJigPlayer).mockClear();
});

async function play(change: Partial<DigSiteContent> = {}) {
  const raw = { ...digSiteBody.newWithModeAndTheme(null, "Blank"), content: contentOf(change) };
  const playPhase = createMutable<ModulePlayPhase>("PreStart");
  const base: Base = await digSitePlay.initFromRaw({ assetId: { jigId: ID }, moduleId: ID, stableModuleId: ID, asset: {} as never, raw, source: "Load", themeId: "Blank", playPhase });
  const { View } = digSitePlay;
  mount(() => <View base={base} />);
  await vi.waitFor(() => expect(base.game.isReady.get()).toBe(true));
  flush();
  return { base, playPhase };
}

/** Digs up an artifact with the keyboard, up to its card. */
function uncover({ game }: Base): void {
  const { index } = squareWith(game.round.get(), isHiding);
  const press = (): void => click(get(`[data-square="${index}"]`, HTMLElement));
  click(by("shovel"));
  press();
  press();
  click(by("brush"));
  for (let count = 0; count < 20 && game.round.get().squares[index]?.look.get().state === "found"; count += 1) press();
  vi.advanceTimersByTime(1000);
  flush();
}

/** The editor's message names every field, and None is undefined. */
function message(change: Record<string, unknown> = {}) {
  const sentContent = contentOf();
  return { content: { ...sentContent, instructions: { text: undefined, audio: undefined, always_show: false }, ...change } };
}

it("reads what the editor's preview sends, and refuses what it does not know", () => {
  const artifacts = [artifact("lamp", { audio: RECORDING })];
  const read = digSitePlay.decodeRaw(message({ artifacts: [{ ...artifacts[0], image: undefined }] }));
  if (!read.ok) throw new Error(read.error);
  expect(read.value.content).toMatchObject({ artifacts, starter: "SecondTemple", instructions: { text: null, audio: null }, play_settings: contentOf().play_settings });
  for (const change of [{ starter: "Rome" }, { play_settings: {} }, { artifacts: [{}] }, { period: { ...contentOf().period, landscape: "Moon" } }]) expect(digSitePlay.decodeRaw(message(change)).ok).toBe(false);
});

it("plays a round, and tells the JIG player of its points and the teacher of its finds", async () => {
  const { base, playPhase } = await play();
  expect([by("stage").dataset["screen"], by("stage").dataset["flat"], sent()]).toEqual(["start", "true", []]);
  playPhase.set("Playing");
  flush();
  expect(sent()[0]).toEqual({ SetMaxPoints: 4 });
  click(by("start"));
  expect([by("points").textContent, document.querySelectorAll("[data-square]").length]).toEqual(["0 of 4 points", 4]);

  const { finds, squares } = base.game.round.get();
  const bare = squareWith({ finds, squares }, isBare).index;
  for (let strikes = 0; strikes < 3; strikes += 1) click(get(`[data-square="${bare}"]`, HTMLElement));
  expect(get(`[data-square="${bare}"]`, HTMLElement).getAttribute("aria-label")).toMatch(/^Row \d, square \d: empty$/);

  uncover(base);
  const [name] = finds.filter(({ uncovered }) => uncovered).map((find) => find.artifact.name);
  expect(by("card").textContent).toContain(`About the ${name}`);
  click(by("collect"));
  const found = (find: (typeof finds)[number], isFound: boolean) => ({ artifact_id: find.artifact.id, name: find.artifact.name, uncovered: isFound, collected: isFound, heard_to_end: undefined });
  expect(lastReport()).toEqual({ AddCodeSessionInfo: { DigSite: { stable_module_id: ID, finds: finds.map((find) => found(find, find.artifact.name === name)), empty_squares: 1 } } });

  uncover(base);
  click(by("collect"));
  vi.runAllTimers();
  flush();
  expect(by("end").textContent).toContain("You found all 2!4 points");
  expect(sent().filter((one) => typeof one === "object" && one !== null && "AddPoints" in one)).toEqual([{ AddPoints: 2 }, { AddPoints: 2 }]);
  // Another round is for no points, and does not offer any.
  click(by("again"));
  await vi.waitFor(() => expect(base.game.screen.get().kind).toBe("dig"));
  flush();
  uncover(base);
  expect([by("points").textContent, by("collect").textContent]).toEqual(["0 of 2 found", "Collect"]);
  click(by("collect"));
  uncover(base);
  click(by("collect"));
  vi.runAllTimers();
  flush();
  expect([by("points").textContent, sent().filter((one) => typeof one === "object" && one !== null && "AddPoints" in one).length]).toEqual(["2 of 2 found", 2]);
  click(by("continue"));
  expect(playPhase.get()).toEqual({ Ending: "Next" });
});

it("says what is on the card: the text, the recording alone, or why there is none", async () => {
  const recordings = fakeRecordings({ isSilent: true });
  const settings = { grid_size: 2, artifacts_per_round: 1, listen_to_end: true, show_text: false };
  const { base } = await play({ artifacts: [artifact("lamp", { audio: RECORDING })], play_settings: settings });
  click(by("start"));
  uncover(base);
  expect(byText("Listen to find out about this piece.")).toBeDefined();
  expect([by("card").textContent.includes("About the lamp"), by("collect").getAttribute("aria-disabled")]).toEqual([false, "true"]);
  // No sign of it for a while: it may still be playing, so nothing says that it failed.
  vi.advanceTimersByTime(15_000);
  flush();
  const card = (): readonly unknown[] => [
    ...["About the lamp", "Can’t hear the recording?", "The recording didn’t play", "Hear it again"].map((text) => by("card").textContent.includes(text)),
    by("collect").getAttribute("aria-disabled"),
  ];
  expect(card()).toEqual([true, true, false, true, "false"]);
  recordings.fail();
  flush();
  expect(card()).toEqual([true, false, true, false, "false"]);
});

it("starts with the teacher's instructions, which can be heard again", async () => {
  const recordings = fakeRecordings();
  const { playPhase } = await play({ instructions: { text: "Dig carefully", audio: RECORDING } });
  expect([recordings.started(), byText("Dig carefully").tagName]).toEqual([0, "P"]);
  playPhase.set("Playing");
  flush();
  click(get('[aria-label="Hear the instructions"]', HTMLElement));
  expect(recordings.started()).toBe(2);
});
