import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { api } from "../../../../lib/api";
import { createMutable } from "../../../../lib/mutable";
import { mount, stubBrowser, unmountAll } from "../../../../ui/overlay/testing";
import { createSidebarState } from "../../../groups/design/edit/kind/base/sidebar/state";
import { createHistoryState } from "../../../shell/edit/history/state";
import { JIG_ASSET, JIG_ID, MODULE } from "../../../shell/edit/testing";
import { sayItBody, type RawData, type Step } from "../body";
import { Main } from "./base/main/main";
import { SayItSidebar } from "./base/sidebar/sidebar";
import { changeItem, createBase, select, setPronunciation } from "./base/state";

const AUDIO = { id: "00000000-0000-4000-8000-0000000000a1", lib: "User" } as const;

/** What the API answers to a request for suggestions; the first one only asks whether there are any. */
const suggest = vi.fn<(asked: Record<string, unknown>) => { readonly status: number; readonly sayings?: readonly { text: string; transliteration: string }[] }>();

beforeEach(() => {
  stubBrowser();
  suggest.mockReturnValue({ status: 501 });
  vi.spyOn(api, "withAuthStatus").mockImplementation((async (_name: string, _path: unknown, asked: Record<string, unknown>) => {
    const { status, sayings } = suggest(asked);
    return { status, result: sayings === undefined ? { ok: false, error: {} } : { ok: true, value: { sayings } } };
  }) as never);
});
afterEach(() => {
  unmountAll();
  suggest.mockReset();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const settle = async (): Promise<void> => {
  await new Promise((resolve) => setTimeout(resolve));
  flush();
};

async function open(first: Step = "One") {
  const history = createHistoryState<RawData>(sayItBody.newWithModeAndTheme(null, "Blank"), () => undefined, () => undefined);
  const step = createMutable<Step>(first);
  const base = createBase({
    history,
    step,
    themeId: createMutable("Blank" as const),
    assetId: JIG_ID,
    moduleId: MODULE,
    asset: JIG_ASSET,
    raw: history.getCurrent(),
    source: "Load",
    stepsCompleted: createMutable<ReadonlySet<Step>>(new Set()),
    moduleKind: "SayIt",
  });
  mount(() => (
    <>
      <Main base={base} />
      <SayItSidebar state={createSidebarState(base)} />
    </>
  ));
  await settle();
  const go = (to: Step): void => {
    step.set(to);
    flush();
  };
  const saved = () => {
    const { content } = history.getCurrent();
    if (content === null) throw new Error("no content");
    return content;
  };
  return { base, history, go, saved, texts: () => saved().items.map(({ text }) => text) };
}

const all = (id: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(`[data-testid="sayIt.${id}"]`)];
function one(id: string, at = 0): HTMLElement {
  const element = all(id)[at];
  if (element === undefined) throw new Error(`no ${id}`);
  return element;
}
const click = (element: Element | null | undefined): void => {
  if (!(element instanceof HTMLElement)) throw new Error("nothing to click");
  element.click();
  flush();
};
const button = (name: string): HTMLButtonElement | undefined => [...document.querySelectorAll("button")].find((element) => element.textContent.trim() === name || element.getAttribute("aria-label") === name);
const page = (): string => document.body.textContent;
const field = (at: number): HTMLInputElement => {
  const input = one("row", at).querySelector("input");
  if (input === null) throw new Error("no field");
  return input;
};
function write(input: HTMLElement, text: string, events: readonly string[] = ["input", "change"]): void {
  if (!(input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement)) throw new Error("no field");
  input.value = text;
  for (const event of events) input.dispatchEvent(new Event(event, { bubbles: true }));
  flush();
}
const enter = async (at: number): Promise<void> => {
  field(at).dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  flush();
  await settle();
};

it("starts with one empty row, which is no step to undo, and can't go on before it is written", async () => {
  const { base, history, saved } = await open();
  expect([all("row").length, saved().items.length, history.undoable()]).toEqual([1, 1, false]);
  expect([base.canContinueNext(), base.allowedStepChange("One", "Two"), base.allowedStepChange("Two", "One")]).toEqual([false, false, true]);
  base.allowedStepChange("One", "Four");
  flush();
  expect(one("unfinished").textContent).toBe("Type a word first.");
  write(field(0), "שלום");
  expect([base.canContinueNext(), base.allowedStepChange("One", "Four"), one("unfinished").textContent]).toEqual([true, true, ""]);
});

it("takes a list of words one after the other, with Enter between them", async () => {
  const { base, history, texts } = await open();
  write(field(0), "אמא", ["input"]);
  expect([texts(), history.undoable()]).toEqual([["אמא"], false]);
  write(field(0), "אמא");
  expect(history.undoable()).toBe(true);
  await enter(0);
  expect([all("row").length, document.activeElement === field(1), base.selected.get() === base.items.get()[1]?.id]).toEqual([2, true, true]);
  // Not another empty one under an empty one.
  await enter(1);
  click(one("add"));
  expect(all("row")).toHaveLength(2);
  write(field(1), "x".repeat(200));
  expect(texts()[1]).toHaveLength(150);
  expect(one("longest").textContent).toBe("This is as long as it can be: 150 characters.");
  await enter(0);
  expect(document.activeElement).toBe(field(1));
  // The picture shows the chosen one.
  expect([document.querySelector("h1")?.textContent.length, page().includes("2 / 2")]).toEqual([150, true]);
  // An empty row is in nobody's way.
  await enter(1);
  expect([all("row").length, base.canContinueNext(), base.allowedStepChange("One", "Two")]).toEqual([3, true, true]);
  flush();
  expect([all("row").length, base.selected.get() === base.items.get()[1]?.id]).toEqual([2, true]);
  // One that is only half done is.
  click(one("add"));
  write(one("transliteration"), "Shalom");
  click(one("add"));
  expect([all("row").length, base.canContinueNext(), base.allowedStepChange("One", "Two")]).toEqual([4, false, false]);
  flush();
  expect([all("row").length, one("unfinished").textContent]).toEqual([4, "Finish your words first: 1 of 3 still needs to be typed."]);
});

it("moves and removes words, and always keeps a row", async () => {
  const { base, texts } = await open();
  for (const [at, text] of ["one", "two", "three"].entries()) {
    if (at > 0) click(one("add"));
    write(field(at), text);
  }
  expect(button("Move down")?.disabled).toBe(true);
  click(button("Move up"));
  expect([texts(), one("details").getAttribute("aria-label")]).toEqual([["one", "three", "two"], "Word 2"]);
  click(button("Remove three"));
  expect([texts(), base.items.get().findIndex(({ id }) => id === base.selected.get())]).toEqual([["one", "two"], 1]);
  click(button("Remove two"));
  click(button("Remove one"));
  expect([texts(), all("row").length]).toEqual([[""], 1]);
});

it("keeps what belongs to a word, and says what is missing", async () => {
  const { base, saved } = await open();
  const [item] = base.items.get();
  expect(page()).toContain("Without your recording, students only read it.");
  expect(page()).not.toContain("Check the vowel marks");
  write(field(0), "שָׁלוֹם");
  expect(page()).toContain("Check the vowel marks before you record.");
  write(one("transliteration"), "Shalom");
  changeItem(base, item?.id ?? "", { audio: AUDIO });
  flush();
  expect(saved().items).toEqual([{ id: item?.id, text: "שָׁלוֹם", transliteration: "Shalom", audio: AUDIO }]);
  expect(page()).not.toContain("Without your recording");
  expect(one("row").querySelector('[role="img"]')?.getAttribute("aria-label")).toBe("Recorded");
  // Students can hear it now.
  expect(page()).toContain("Hear it");
  // Chosen again, so with a recording from before.
  click(one("add"));
  select(base, item?.id ?? "");
  flush();
  const asks = (): boolean => page().includes("If your recording doesn't say this, record it again.");
  write(field(0), "שלום!");
  expect(asks()).toBe(false);
  write(field(0), "שבת שלום");
  expect(asks()).toBe(true);
  write(field(0), "שָׁלוֹם");
  expect(asks()).toBe(false);
  click(button("Sentences"));
  expect([saved().unit, page().includes("say the sentence out loud"), one("details").getAttribute("aria-label")]).toEqual(["Sentences", true, "Sentence 1"]);
});

it("changes the settings, and shows what students see after a try", async () => {
  const { base, saved, go } = await open();
  write(field(0), "one");
  go("Three");
  expect(saved().play_settings).toEqual({ tries: 3, pass_mark: 70, counts_in_score: true });
  expect(all("score").map((score) => [score.dataset["passed"], score.textContent])).toEqual([
    ["true", "85out of 100"],
    ["false", "46out of 100"],
  ]);
  const press = (label: string): void => click([...document.querySelectorAll('[data-component="ModuleSettingsButton"] *')].find((element) => element.childElementCount === 0 && element.textContent.trim() === label));
  press("Ashkenazi (Shabbos)");
  press("one try");
  press("no pass mark");
  press("don't include in final score");
  expect([saved().pronunciation, saved().play_settings]).toEqual(["Ashkenazi", { tries: 1, pass_mark: null, counts_in_score: false }]);
  expect(all("score")).toHaveLength(1);
  press("multiple tries");
  expect(saved().play_settings.tries).toBe(3);
  // Its other tabs, and then the next step.
  expect(base.continueNext()).toBe(true);
  flush();
  expect([...document.querySelectorAll("textarea")].map(({ placeholder }) => placeholder)).toEqual(["Say the word out loud!"]);
  expect(base.continueNext()).toBe(true);
  flush();
  expect(page()).toContain("After each try");
  expect(page()).not.toContain("Not yet (below");
  expect(base.continueNext()).toBe(false);
});

it("leaves the stage to the preview in the last step", async () => {
  const { go } = await open();
  go("Four");
  expect(all("unfinished")).toHaveLength(0);
});

it("has no sign of suggestions where there are none, and asks again after no answer", async () => {
  const { go } = await open();
  expect([suggest.mock.calls.length, all("suggest").length]).toEqual([1, 0]);
  go("Three");
  go("One");
  await settle();
  expect(suggest).toHaveBeenCalledTimes(1);
  unmountAll();
  suggest.mockReturnValue({ status: 500 });
  const second = await open();
  expect(all("suggest")).toHaveLength(0);
  suggest.mockReturnValue({ status: 400 });
  second.go("Three");
  second.go("One");
  await settle();
  expect(all("suggest")).toHaveLength(1);
});

it("suggests words, and adds only those that the teacher ticks", async () => {
  suggest.mockReturnValue({ status: 400 });
  const { base, saved, texts } = await open();
  write(field(0), "שבת");
  click(one("add"));
  click(one("suggest"));
  expect([all("row").length, one("ask").hasAttribute("disabled"), all("idea").length]).toEqual([0, true, 0]);
  write(one("wish"), " greetings ");
  suggest.mockReturnValue({ status: 200, sayings: [{ text: "שָׁלוֹם", transliteration: "Shalom" }, { text: "תּוֹדָה", transliteration: "Todah" }] });
  click(one("ask"));
  expect([page().includes("Thinking of ideas"), one("ask").hasAttribute("disabled")]).toEqual([true, true]);
  await settle();
  expect(suggest.mock.lastCall?.[0]).toEqual({ description: "greetings", language: "Hebrew", unit: "Words", pronunciation: "Israeli", exclude: ["שבת"], count: 8 });
  expect([all("idea").length, one("addIdeas").textContent, one("addIdeas").hasAttribute("disabled")]).toEqual([2, "Add", true]);
  // More of them come under these, and are not the same again.
  suggest.mockReturnValue({ status: 200, sayings: [{ text: "בּוֹקֶר טוֹב", transliteration: "Boker tov" }] });
  click(one("more"));
  await settle();
  expect([suggest.mock.lastCall?.[0]?.["exclude"], all("idea").length]).toEqual([["שבת", "שָׁלוֹם", "תּוֹדָה"], 3]);
  click(one("idea", 1));
  click(one("idea", 2));
  expect(one("addIdeas").textContent).toBe("Add 2 words");
  click(one("addIdeas"));
  // In the place of the empty row; the word that was there stays.
  expect([texts(), saved().items[1]?.transliteration, base.selected.get() === saved().items[1]?.id]).toEqual([["שבת", "תּוֹדָה", "בּוֹקֶר טוֹב"], "Todah", true]);
  expect(all("row")).toHaveLength(3);
  // The one that was left is still there.
  click(one("suggest"));
  expect(all("idea")).toHaveLength(1);
  // It says how the word is said in the pronunciation from before.
  setPronunciation(base, "Ashkenazi");
  flush();
  expect(all("idea")).toHaveLength(0);
});

it("says when there are no suggestions, and does not use an answer that comes too late", async () => {
  suggest.mockReturnValue({ status: 400 });
  await open();
  click(one("suggest"));
  write(one("wish"), "animals");
  for (const [answer, message] of [
    [{ status: 200, sayings: [] }, "No more ideas for this"],
    [{ status: 429 }, "That's a lot of ideas!"],
    [{ status: 502 }, "That didn't work. Please try again."],
  ] as const) {
    suggest.mockReturnValue(answer);
    click(one("ask"));
    await settle();
    expect(page()).toContain(message);
  }
  suggest.mockReturnValue({ status: 200, sayings: [{ text: "dog", transliteration: "" }] });
  click(one("ask"));
  click(button("English"));
  await settle();
  expect([all("idea").length, page().includes("Thinking")]).toEqual([0, false]);
});
