import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { click, get, hasComponent, unmountAll } from "../../../../../../../ui/overlay/testing";
import { AUDIO, ellipse, question } from "../../../../play/base/testing";
import { selectTrace } from "../../../../../../systems/traces/edit/actions";
import type { TracesEditState } from "../../../../../../systems/traces/edit/state";
import { byId, clickId, clickTab, openSidebar } from "../testing";
import { stubSidebar } from "../../testing";

vi.mock("../../../../../../../lib/audio/mixer");

beforeEach(stubSidebar);
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

function open() {
  const test = openSidebar("Three", {
    questions: [question(), question({ title: "Red", correct_audio: AUDIO, traces: [ellipse({ audio: AUDIO }), ellipse({ kind: "Wrong" })] })],
  });
  clickId("questionToggle", 1);
  clickTab("Answer");
  clickId("advancedFeedback");
  const traces = (): TracesEditState => {
    const phase = test.base.phase.get();
    if (phase.kind !== "Trace") throw new Error("no areas are traced");
    return phase.traces;
  };
  const select = (index: number): void => {
    selectTrace(traces(), index);
    flush();
  };
  return { ...test, traces, select };
}
const hint = (): string | undefined => byId("feedbackHint")[0]?.textContent;
const options = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-component="InputSelectOption"] > span')];
function applyTo(index: number): void {
  const option = options()[index];
  if (option === undefined) throw new Error("no option");
  click(option);
}
const chosen = (): string => get('[data-testid="findAnswer.applyTo"] label', HTMLElement).textContent;
const hasAudio = (): boolean => hasComponent("AudioInput");
/** The audio the input has: a Delete button is there only for one that is saved. */
const deleteAudio = (): void => {
  const button = [...document.querySelectorAll<HTMLElement>('[data-component="AudioInput"] [data-component="ButtonRect"]')].find(({ textContent }) => textContent.includes("Delete"));
  if (button === undefined) throw new Error("no audio to delete");
  click(button);
};

it("stands in place of the questions, which come back when it closes", () => {
  const { base, sidebar, traces } = open();
  const display = (): string => get('[data-testid="findAnswer.questions"]', HTMLElement).style.display;
  expect([byId("advancedModal").length, display(), byId("addQuestion").length]).toEqual([1, "none", 0]);
  expect(byId("advancedModal")[0]?.textContent).toContain("Question: Red");
  clickTab("Incorrect");
  expect([sidebar.tabKind.get(), traces().drawKind]).toEqual(["incorrect", "Wrong"]);
  click(get('[data-component="ModuleSidebarAdvancedModal"] [data-slot="close"]', HTMLElement));
  expect([byId("advancedModal").length, display(), byId("addQuestion").length, traces().drawKind, base.currentQuestion.get()]).toEqual([0, "", 1, "Correct", 1]);
});

it("has a feedback for all answers of each kind, saved with the question", () => {
  const { last } = open();
  expect([hint(), chosen()]).toEqual(['Feedback for ALL correct answers. Example: "Well done! You found red."', expect.stringContaining("All correct")]);
  deleteAudio();
  expect(last()?.questions[1]?.correct_audio).toBeNull();
  clickTab("Incorrect");
  expect([hint(), chosen()]).toEqual(['Feedback for ALL incorrect answers. Example: "Try again! Where\'s red?"', expect.stringContaining("All incorrect")]);
});

it("has one for a selected area of the tab's kind, saved with the area", () => {
  const { last, select } = open();
  applyTo(1);
  expect([hint(), hasAudio()]).toEqual(['Feedback for specific correct answers. Example: "This is a red balloon."', false]);
  expect(document.body.textContent).toContain("Select a trace to add feedback");
  select(1);
  expect(hasAudio()).toBe(false);
  select(0);
  expect(hasAudio()).toBe(true);
  deleteAudio();
  expect(last()?.questions[1]).toMatchObject({ correct_audio: AUDIO, traces: [{ audio: null }, { kind: "Wrong" }] });
  clickTab("Incorrect");
  applyTo(1);
  expect(document.body.textContent).toContain("Trace an incorrect area to add specific feedback");
  select(0);
  expect(hasAudio()).toBe(false);
  select(1);
  expect(hasAudio()).toBe(true);
});

it("starts again with all the answers for a click on the open tab", () => {
  open();
  applyTo(1);
  clickTab("Correct");
  expect(hint()).toContain("Feedback for ALL correct answers.");
});
