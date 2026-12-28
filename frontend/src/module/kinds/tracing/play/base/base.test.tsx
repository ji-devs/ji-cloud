import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { audioMixer } from "../../../../../lib/audio";
import { byText, click, get, mount, stubBrowser, unmountAll } from "../../../../../ui/overlay/testing";
import { boardSvg, drawLine, pointerEvent, stubBoard, texts } from "../../components/testing";
import { TracingView } from "./base";
import type { Base } from "./state";
import { activity, AUDIO, captureMessages, lineItem, type ActivityOptions } from "./testing";

vi.mock("../../../../../lib/audio/mixer");

const LINE = [[500, 180], [500, 780]] as const;
/** Off track on Medium, and back: 100% order, less inside. */
const DETOUR = [[500, 180], [500, 480], [900, 480], [500, 480], [500, 780]] as const;
let messages: unknown[];
beforeEach(() => {
  vi.useFakeTimers();
  stubBrowser();
  stubBoard();
  messages = captureMessages();
  vi.mocked(audioMixer.playOneshot).mockReset();
});
afterEach(() => {
  unmountAll();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function play(options: ActivityOptions = {}): Base {
  const base = activity(options);
  mount(() => <TracingView base={base} />);
  return base;
}
function pass(ms: number): void {
  vi.advanceTimersByTime(ms);
  flush();
}
const text = (component: string): string | undefined => document.querySelector(`[data-component="${component}"]`)?.textContent;
const bubbles = (): (string | null)[] => [...boardSvg().querySelectorAll('[role="status"]')].map((bubble) => bubble.textContent);
const rings = (): number => boardSvg().querySelectorAll('circle[stroke="#f5ba2b"]').length;
const inkLines = (): number => boardSvg().querySelectorAll(':scope > g > path[stroke="#2565d5"]').length;
const buttons = (): string[] => [...document.querySelectorAll('[data-component="TracingScoreCard"] button')].map((button) => button.textContent.trim());

it("a line on the track scores 100, unlocks the cursors and goes on to the next item", () => {
  const base = play();
  expect([text("TracingBanner"), text("TracingStrokeCounter"), bubbles(), rings()]).toEqual(["Trace the letter A", "Stroke 1 of 1", ["Start here"], 1]);
  expect(texts(get('[data-component="TracingStrokeCounter"] [role="status"]', HTMLElement))).toEqual(["Stroke", " ", "1", " ", "of", " ", "1"]);
  expect(boardSvg().getAttribute("aria-label")).toBe("Tracing board, A");
  drawLine(LINE);
  const card = get('[role="dialog"]', HTMLElement);
  expect(card.getAttribute("aria-label")).toBe("Great job!");
  for (const part of ["100%★★★", "Stayed inside the lines100%", "✓Whole letter traced", "Saved as your best score", "New cursors unlocked!"]) expect(card.textContent).toContain(part);
  expect([...card.querySelectorAll("span")].map(texts).filter((nodes) => nodes.at(-1) === "%")).toEqual([["100", "%"], ["100", "%"], ["100", "%"]]);
  expect(buttons()).toEqual(["Try again with a new cursor", "Next letter"]);
  expect(document.activeElement).toBe(document.body);
  pass(50);
  expect(document.activeElement?.textContent).toBe("Next letter");
  expect(document.querySelectorAll('[role="radio"][aria-disabled="true"]')).toHaveLength(0);
  click(byText("Next letter"));
  expect([text("TracingBanner"), document.querySelector('[role="dialog"]')]).toEqual(["Trace the letter BB", null]);
  drawLine(LINE);
  expect(buttons()).toEqual(["Try again with a new cursor", "Done"]);
  click(byText("Done"));
  expect(base.playPhase.get()).toEqual({ Ending: "Next" });
});

it("a try that does not pass offers another one, which shows the best score", () => {
  play({ settings: { passing_score: 99 } });
  drawLine(DETOUR);
  expect(get('[role="dialog"]', HTMLElement).getAttribute("aria-label")).toBe("Nice try!");
  expect(buttons()).toEqual(["Next letter", "Try again"]);
  click(byText("Try again"));
  const chip = text("TracingBestChip") ?? "";
  expect(chip).toMatch(/^Best score \d+%Beat it to save a new best$/);
  drawLine(DETOUR);
  expect(get('[role="dialog"]', HTMLElement).textContent).toContain(`Your best is ${/\d+%/.exec(chip)?.[0]}`);
});

it("without tries left the item only shows, and moves on", () => {
  play({ settings: { attempts: { Limited: 1 } } });
  drawLine(LINE);
  expect(buttons()).toEqual(["Next letter"]);
  click(byText("Next letter"));
  drawLine(LINE);
  expect(buttons()).toEqual(["Done"]);
  const base = play({ settings: { attempts: { Limited: 0 } } });
  expect(base.game.get()?.locked).toBe(true);
});

it("off track says Oops until a second after the pointer is back", () => {
  play();
  pointerEvent("pointerdown", [500, 180]);
  expect(bubbles()).toEqual([]);
  pointerEvent("pointermove", [700, 300]);
  expect(bubbles()).toEqual(["Oops, back inside the lines!"]);
  pointerEvent("pointermove", [500, 300]);
  pass(999);
  expect(bubbles()).toHaveLength(1);
  pass(1);
  expect(bubbles()).toEqual([]);
});

it("a rejected stroke fades, then the right start shows; a touch before that cancels it", () => {
  play({ settings: { show_start: false } });
  expect([rings(), bubbles()]).toEqual([0, []]);
  drawLine([[500, 780], [500, 180]]);
  expect([inkLines(), rings()]).toEqual([1, 0]);
  pass(300);
  expect([inkLines(), rings(), bubbles()]).toEqual([0, 1, ["Start here"]]);
  pointerEvent("pointerdown", [500, 780]);
  expect([rings(), bubbles()]).toEqual([0, []]);
  pointerEvent("pointermove", [500, 480]);
  pointerEvent("pointerup", [500, 480]);
  pointerEvent("pointerdown", [500, 180]);
  pass(300);
  expect([rings(), bubbles()]).toEqual([0, []]);
});

it("Start over clears the drawing, and does not count as a try", () => {
  const base = play();
  drawLine([[500, 180], [500, 400]]);
  expect([inkLines(), bubbles()]).toEqual([1, []]);
  click(byText("Start over"));
  expect([inkLines(), bubbles(), base.playReport.items[0]?.tries]).toEqual([0, ["Start here"], 0]);
});

it("without the score card it says Well done and moves on by itself", () => {
  play({ settings: { show_score: false } });
  drawLine(LINE);
  expect(text("TracingBanner")).toBe("Trace the letter A");
  // Longer while there is a "Try again" to press.
  pass(3999);
  expect(text("TracingWellDone")).toBe("Well done!Try again");
  pass(1);
  expect([text("TracingWellDone"), text("TracingBanner")]).toEqual([undefined, "Trace the letter BB"]);
  unmountAll();
  const base = play({ settings: { show_score: false } });
  drawLine(LINE);
  click(byText("Try again"));
  drawLine([[500, 180], [500, 400]]);
  pass(4000);
  expect([base.game.get()?.index, inkLines()]).toEqual([0, 1]);
  unmountAll();
  const once = play({ settings: { show_score: false, attempts: { Limited: 1 } } });
  drawLine(LINE);
  expect(text("TracingWellDone")).toBe("Well done!");
  once.handleNavigation?.("Next");
  flush();
  drawLine([[500, 180], [500, 400]]);
  pass(1500);
  expect([once.game.get()?.index, inkLines()]).toEqual([1, 1]);
});

it("the student can change the color in the middle of a line, unless the activity has no colors", () => {
  play();
  pointerEvent("pointerdown", [500, 180]);
  pointerEvent("pointermove", [500, 300]);
  click(get('[aria-label="Pink"]', HTMLElement));
  pointerEvent("pointermove", [500, 400]);
  const colors = [...boardSvg().querySelectorAll(':scope > g:not([transform]) > path')].map((path) => path.getAttribute("stroke"));
  expect(colors).toEqual(["#2565d5", "#db2777"]);
  unmountAll();
  play({ settings: { student_picks_color: false, unlock_cursors: false } });
  expect([document.querySelector('[aria-label="Pick a pencil color"]'), document.querySelectorAll('[role="radio"]').length]).toEqual([null, 1]);
});

it("plays the item's sound once the activity runs, once for each try", () => {
  const base = play({ content: { items: [lineItem("A", { audio: AUDIO })] }, phase: "PreStart" });
  expect(boardSvg().parentElement?.hasAttribute("data-interactive")).toBe(false);
  expect(audioMixer.playOneshot).not.toHaveBeenCalled();
  base.playPhase.set("Playing");
  flush();
  base.playPhase.set("Playing");
  flush();
  expect(boardSvg().parentElement?.hasAttribute("data-interactive")).toBe(true);
  expect(vi.mocked(audioMixer.playOneshot).mock.calls.map(([path]) => path.url.includes(AUDIO.id))).toEqual([true]);
});

it("names numbers and shapes", () => {
  play({ content: { source: { BuiltIn: { set: "Numbers", case: "Upper" } } } });
  expect(text("TracingBanner")).toBe("Trace the number A");
  unmountAll();
  play({ content: { source: "Upload" } });
  expect(text("TracingBanner")).toBe("Trace the shape");
});

it("an activity without items ends when it starts to run", () => {
  const base = play({ content: { items: [] }, phase: "PreStart" });
  expect(base.playPhase.get()).toBe("PreStart");
  base.playPhase.set("Playing");
  flush();
  expect([base.playPhase.get(), messages]).toEqual([{ Ending: "Next" }, []]);
});
