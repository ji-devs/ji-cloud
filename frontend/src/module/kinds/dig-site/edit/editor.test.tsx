import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createMutable } from "../../../../lib/mutable";
import { confirm } from "../../../../ui/confirm/confirm";
import { mount, stubBrowser, unmountAll } from "../../../../ui/overlay/testing";
import { createSidebarState } from "../../../groups/design/edit/kind/base/sidebar/state";
import { createHistoryState, type HistoryState } from "../../../shell/edit/history/state";
import { JIG_ASSET, JIG_ID, MODULE } from "../../../shell/edit/testing";
import { digSiteBody, type RawData, type Step } from "../body";
import { Main } from "./base/main/main";
import { DigSiteSidebar } from "./base/sidebar/sidebar";
import { createBase, type Base } from "./base/state";

vi.mock("../../../../ui/confirm/confirm");

beforeEach(stubBrowser);
afterEach(() => {
  unmountAll();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

function baseOf(history: HistoryState<RawData>, step: ReturnType<typeof createMutable<Step>>): Base {
  return createBase({
    history,
    step,
    themeId: createMutable("Blank" as const),
    assetId: JIG_ID,
    moduleId: MODULE,
    asset: JIG_ASSET,
    raw: history.getCurrent(),
    source: "Load",
    stepsCompleted: createMutable<ReadonlySet<Step>>(new Set()),
    moduleKind: "DigSite",
  });
}

function open(first: Step = "One") {
  const history = createHistoryState<RawData>(digSiteBody.newWithModeAndTheme(null, "Blank"), () => undefined, () => undefined);
  const step = createMutable<Step>(first);
  const base = baseOf(history, step);
  mount(() => (
    <>
      <Main base={base} />
      <DigSiteSidebar state={createSidebarState(base)} />
    </>
  ));
  const go = (to: Step): void => {
    step.set(to);
    flush();
  };
  return { base, history, step, go, saved: () => history.getCurrent().content };
}

const all = (id: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(`[data-testid="digSite.${id}"]`)];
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
function type(id: string, text: string): void {
  const field = one(id);
  if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) throw new Error("no field");
  field.value = text;
  for (const event of ["input", "change"]) field.dispatchEvent(new Event(event, { bubbles: true }));
  flush();
}
const settle = async (): Promise<void> => {
  await new Promise((resolve) => setTimeout(resolve));
  flush();
};
const text = (): string => document.body.textContent;

it("fills a new dig with the Second Temple set, which is no step to undo", () => {
  const { base, history, saved } = open();
  expect([saved()?.period.name, saved()?.artifacts.length, history.undoable()]).toEqual(["Second Temple period", 10, false]);
  expect([base.canContinueNext(), base.allowedStepChange("One", "Four")]).toEqual([true, true]);
  expect(all("starter").map((card) => card.getAttribute("aria-pressed"))).toEqual(["true", "false", "false", "false"]);
});

it("changes the period, and asks first when the teacher's work would go", async () => {
  const { saved, go } = open();
  click(one("starter", 2));
  await settle();
  expect([saved()?.starter, saved()?.period.landscape, saved()?.artifacts[0]?.name]).toEqual(["AncientEgypt", "Desert", "Scarab"]);
  expect(confirm).not.toHaveBeenCalled();
  go("Two");
  type("artifactName", "Beetle");
  go("One");
  vi.mocked(confirm).mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  click(one("starter", 1));
  await settle();
  expect([saved()?.starter, saved()?.artifacts[0]?.name]).toEqual(["AncientEgypt", "Beetle"]);
  click(one("starter", 1));
  await settle();
  expect([saved()?.starter, saved()?.artifacts.length]).toEqual(["FirstTemple", 10]);
});

it("needs a name for the teacher's own period, and something about each artifact, before it goes on", async () => {
  const { base, saved, go } = open();
  click(one("starter", 3));
  await settle();
  expect([saved()?.artifacts.length, base.canContinueNext(), base.allowedStepChange("One", "Two")]).toEqual([4, false, false]);
  expect(text()).toContain("Give your period a name to go on.");
  type("periodName", "The Middle Ages");
  expect(text()).not.toContain("Give your period a name");
  // A step that can't open yet says why, also here.
  expect([all("unfinished").length, base.allowedStepChange("One", "Four")]).toEqual([0, false]);
  flush();
  expect(one("unfinished").textContent).toContain("Finish your artifacts first: 4 of 4 still need a name");
  expect(base.allowedStepChange("One", "Two")).toBe(true);
  expect([base.canContinueNext(), one("starter", 3).textContent]).toEqual([true, "The Middle AgesAny time and place"]);
  go("Two");
  expect([base.canContinueNext(), base.allowedStepChange("Two", "Three")]).toEqual([false, false]);
  expect(text()).toContain("4 of 4 artifacts still need a name and information, or your recording.");
  for (const [at, name] of ["Sword", "Shield"].entries()) {
    click(one("artifact", at));
    type("artifactName", name);
    expect(one("artifact", at).textContent).toBe(`${name}Needs information`);
    type("artifactInfo", "Found in a castle.");
    expect(one("artifact", at).textContent).toBe(`${name}Text only`);
  }
  // At least two stay.
  click(one("artifact", 3));
  click(one("remove").querySelector("button") ?? one("remove"));
  click(one("remove").querySelector("button") ?? one("remove"));
  expect([saved()?.artifacts.map(({ name }) => name), all("remove").length, base.canContinueNext()]).toEqual([["Sword", "Shield"], 0, true]);
  expect(text()).toContain("A set has at least 2 artifacts.");
});

it("adds an artifact and opens it, and takes a changed one back to what it was", () => {
  const { base, saved } = open("Two");
  click(one("add"));
  expect([saved()?.artifacts.length, base.selected.get()]).toEqual([11, saved()?.artifacts[10]?.id]);
  expect([all("restore").length, one("artifact", 10).textContent]).toEqual([0, "No name yetNeeds a name"]);
  click(one("artifact", 0));
  expect(all("restore")).toHaveLength(0);
  const original = saved()?.artifacts[0];
  type("artifactInfo", "Changed.");
  click([...document.querySelectorAll("button")].find((button) => button.textContent === "Change 3D model"));
  click(document.querySelector('button[aria-label="Scarab"]'));
  expect(saved()?.artifacts[0]).toEqual({ ...original, info: "Changed.", model: "scarab" });
  click(one("restore"));
  expect(saved()?.artifacts[0]).toEqual(original);
});

it("says when a set is full, and counts a text that is nearly too long", () => {
  open("Two");
  for (let count = 0; count < 10; count += 1) click(one("add"));
  expect([all("artifact").length, all("add").length]).toEqual([20, 0]);
  expect(text()).toContain("20 is the most in a set.");
  type("artifactName", "x".repeat(44));
  expect(text()).not.toContain("/60)");
  type("artifactName", "x".repeat(70));
  expect(text()).toContain("Name (60/60)");
});

it("stays at the artifact that was open when a change is undone", () => {
  const { base, history, step } = open("Two");
  click(one("artifact", 4));
  type("artifactName", "Changed");
  history.undo();
  expect([baseOf(history, step).selected.get(), baseOf(history, step).artifacts.get()[4]?.name]).toEqual([base.selected.get(), "Scroll jar"]);
});

it("hides no more than there are squares and artifacts, and says what a round is", () => {
  const { base, saved } = open("Three");
  expect(text()).toContain("Each round picks 4 of your 10 artifacts at random.");
  expect(text()).toContain("12 of the 16 squares are empty. A full round is 8 points.");
  for (let at = 0; at < 6; at += 1) click(one("more"));
  expect([saved()?.play_settings.artifacts_per_round, one("hidden").textContent, one("more").getAttribute("aria-disabled")]).toEqual([8, "8", "true"]);
  click(one("gridSize", 0));
  expect([saved()?.play_settings.grid_size, one("hidden").textContent]).toEqual([2, "4"]);
  expect(text()).toContain("There are no empty squares");
  // From what the teacher sees, not from the 8 of the larger site.
  click(one("fewer"));
  expect(saved()?.play_settings.artifacts_per_round).toBe(3);
  expect([base.continueNext(), base.continueNext()]).toEqual([true, false]);
  flush();
  expect(text()).toContain("Dig with the pick or the shovel. Brush off the dirt. Find 3 artifacts!");
});

it("shows nothing of its own in the preview", () => {
  open("Four");
  expect(document.querySelector("h2")).toBeNull();
});
