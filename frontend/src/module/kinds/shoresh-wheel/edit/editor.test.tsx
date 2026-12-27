import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { audioMixer } from "../../../../lib/audio";
import { createMutable } from "../../../../lib/mutable";
import { mount, stubBrowser, unmountAll } from "../../../../ui/overlay/testing";
import { createSidebarState } from "../../../groups/design/edit/kind/base/sidebar/state";
import { createHistoryState } from "../../../shell/edit/history/state";
import { JIG_ASSET, JIG_ID, MODULE } from "../../../shell/edit/testing";
import { shoreshWheelBody, type Mode, type RawData, type Step } from "../body";
import { Main } from "./base/main/main";
import { ShoreshWheelSidebar } from "./base/sidebar/sidebar";
import { createBase } from "./base/state";
import { ChooseIllustration } from "./choose-illustration";

beforeEach(() => {
  stubBrowser();
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  vi.spyOn(audioMixer, "playOnEnded").mockReturnValue({ id: [0, 0], pause: () => undefined, play: () => undefined, drop: () => undefined } as never);
});
afterEach(() => {
  unmountAll();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function open(first: Step = "One", mode: Mode = "ExploreVerbs") {
  const raw = shoreshWheelBody.newWithModeAndTheme(mode, "Blank");
  const history = createHistoryState<RawData>(raw, () => undefined, () => undefined);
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
    moduleKind: "ShoreshWheel",
  });
  mount(() => (
    <>
      <Main base={base} />
      <ShoreshWheelSidebar state={createSidebarState(base)} />
    </>
  ));
  return { base, step, saved: () => history.getCurrent().content };
}
function press(name: string): void {
  const button = [...document.querySelectorAll("button")].find((element) => (element.getAttribute("aria-label") ?? element.textContent).trim().normalize("NFC") === name.normalize("NFC"));
  if (button === undefined) throw new Error(`no button ${name}`);
  button.click();
  flush();
}
const body = (): string => document.body.textContent;

it("puts what was chosen in the activity, in the order of its lists", () => {
  const { saved } = open();
  for (const name of ["ל.מ.ד learn", "כ.ת.ב write", "עָתִיד future", "פָּעַל Pa'al"]) press(name);
  expect([saved()?.roots, saved()?.tenses, saved()?.binyanim]).toEqual([["כתב", "למד"], ["Future"], ["Paal"]]);
  expect(document.querySelectorAll("option")).toHaveLength(2);
  expect(body()).toContain("I will write");
  press("Use all roots");
  expect([saved()?.roots, document.querySelectorAll("option").length]).toEqual([[], 16]);
});

it("keeps the wheel where it was, and says which roots are left out", () => {
  open();
  press("Next person");
  press("ד.ב.ר speak");
  expect(body()).toContain("you spoke");
  press("כ.ת.ב write");
  press("פָּעַל Pa'al");
  expect(body()).toContain("are not used with them: ד.ב.ר.");
  expect(body()).toContain("you wrote");
});

it.each([
  ["ExploreVerbs", ["in English?"], ["How many"], 1],
  ["BuildTheShoresh", ["How many verbs?", "How many tries", "in English?"], [], 2],
  ["MakeTheVerb", ["How many verbs?", "How many tries"], ["in English?"], 2],
] as const)("asks what %s needs", (mode, questions, others, tabsAfter) => {
  const { base, step } = open("Two", mode);
  for (const question of questions) expect(body()).toContain(question);
  for (const question of others) expect(body()).not.toContain(question);
  expect(Array.from({ length: tabsAfter + 1 }, () => base.continueNext())).toEqual([...Array.from({ length: tabsAfter }, () => true), false]);
  step.set("Three");
  flush();
  expect(document.querySelector('[data-testid="wheel.stage"]')).toBeNull();
});

it("offers every game, each with a drawing", () => {
  expect(shoreshWheelBody.chooseModeList).toEqual(["ExploreVerbs", "BuildTheShoresh", "MakeTheVerb"]);
  for (const mode of ["explore-verbs", "build-the-shoresh", "make-the-verb"]) mount(() => <ChooseIllustration mode={mode} />);
  expect(document.querySelectorAll('[data-testid="wheel.wheel"]')).toHaveLength(3);
});
