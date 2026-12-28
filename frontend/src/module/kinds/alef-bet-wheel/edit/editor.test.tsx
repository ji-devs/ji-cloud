import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { audioMixer } from "../../../../lib/audio";
import { createMutable } from "../../../../lib/mutable";
import { random, seededRandom } from "../../../../lib/random";
import { mount, stubBrowser, unmountAll } from "../../../../ui/overlay/testing";
import { createSidebarState } from "../../../groups/design/edit/kind/base/sidebar/state";
import { createHistoryState } from "../../../shell/edit/history/state";
import { JIG_ASSET, JIG_ID, MODULE } from "../../../shell/edit/testing";
import { alefBetWheelBody, type Mode, type RawData, type Step } from "../body";
import { Main } from "./base/main/main";
import { AlefBetWheelSidebar } from "./base/sidebar/sidebar";
import { createBase } from "./base/state";
import { ChooseIllustration } from "./choose-illustration";

beforeEach(() => {
  stubBrowser();
  // Build the sound starts the wheel elsewhere when it draws the sound that the wheel shows already
  vi.spyOn(random, "shuffle").mockImplementation(seededRandom(1).shuffle);
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  vi.spyOn(audioMixer, "playOnEnded").mockReturnValue({ id: [0, 0], pause: () => undefined, play: () => undefined, drop: () => undefined } as never);
});
afterEach(() => {
  unmountAll();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function open(first: Step = "One", mode: Mode = "Explore") {
  const raw = alefBetWheelBody.newWithModeAndTheme(mode, "Blank");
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
    moduleKind: "AlefBetWheel",
  });
  mount(() => (
    <>
      <Main base={base} />
      <AlefBetWheelSidebar state={createSidebarState(base)} />
    </>
  ));
  return { base, step, saved: () => history.getCurrent().content };
}
function press(name: string): void {
  const button = [...document.querySelectorAll("button")].find((element) => (element.getAttribute("aria-label") ?? element.textContent).trim() === name);
  if (button === undefined) throw new Error(`no button ${name}`);
  button.click();
  flush();
}
/** The letters, without the sound in the middle and its English. */
const onRing = (inMiddle = 2): number => document.querySelectorAll('[data-testid="wheel.wheel"] text').length - inMiddle;

it("puts the chosen letters and vowels on the wheel, in the order of the alef-bet", () => {
  const { saved } = open();
  expect(onRing()).toBe(27);
  for (const name of ["gimel", "bet", "segol"]) press(name);
  expect([saved()?.letters, saved()?.vowels, onRing()]).toEqual([["Bet", "Gimel"], ["Segol"], 12]);
  expect(document.body.textContent).toContain("2 chosen");
  press("bet");
  expect(saved()?.letters).toEqual(["Gimel"]);
  press("Use all letters");
  expect([saved()?.letters, onRing()]).toEqual([[], 27]);
});

it("saves every vowel chosen as all of them", () => {
  const { saved } = open();
  for (const name of ["kamatz", "patach", "tsere", "segol", "chirik"]) press(name);
  expect(saved()?.vowels).toHaveLength(5);
  press("cholam");
  expect(saved()?.vowels).toEqual([]);
});

it("has the two settings, then the instructions, and no canvas in the preview", () => {
  const { base, step, saved } = open("Two");
  const tile = (label: string): HTMLElement => {
    const found = [...document.querySelectorAll<HTMLElement>('[data-component="ModuleSettingsButton"]')].find(({ textContent }) => textContent.includes(label));
    if (found === undefined) throw new Error(`no setting ${label}`);
    return found;
  };
  tile("Hebrew only").querySelector<HTMLElement>("svg")?.parentElement?.click();
  flush();
  expect(saved()?.play_settings.show_english).toBe(false);
  expect(base.continueNext()).toBe(true);
  expect(base.continueNext()).toBe(false);
  step.set("Three");
  flush();
  expect(document.querySelector('[data-testid="wheel.stage"]')).toBeNull();
});

it("lists the sounds of the canvas to build, and keeps the wheel where it was", () => {
  const { base, saved } = open("One", "BuildTheSound");
  press("Next letter");
  press("Next letter");
  const shown = "\u05d1\u05b8 va";
  press(`Add ${shown}`);
  press(`Add ${shown}`);
  expect(saved()?.sounds).toEqual([{ letter: "Vet", vowel: "Kamatz" }, { letter: "Vet", vowel: "Kamatz" }]);
  expect(document.body.textContent).toContain("always on the wheel");
  press(`Remove ${shown}`);
  expect(base.sounds.get()).toHaveLength(1);
  press("Use random sounds");
  expect(saved()?.sounds).toEqual([]);
});

it("splits a teacher's word into its sounds, and says what is wrong with one it cannot split", () => {
  const { saved } = open("One", "WordBuilder");
  press("Add a word");
  const type = (label: string, value: string): void => {
    const input = document.querySelector<HTMLInputElement>(`input[lang="he"], input[aria-label="${label}"]`);
    if (input === null) throw new Error("no field");
    input.value = value;
    for (const event of ["input", "change"]) input.dispatchEvent(new Event(event, { bubbles: true }));
    flush();
  };
  expect(document.body.textContent).toContain("Type a word.");
  type("Word", "\u05e1\u05d5\u05bc\u05e1");
  expect(document.body.textContent).toContain("no \u201coo\u201d sound");
  expect(saved()?.words[0]?.parts).toEqual([]);
  type("Word", "\u05d3\u05b8\u05d2 ");
  expect(document.body.textContent).toContain("da");
  expect(saved()?.words).toMatchObject([
    { text: "\u05d3\u05b8\u05d2", parts: [{ sound: { letter: "Dalet", vowel: "Kamatz" } }, { sound: { letter: "Gimel", vowel: null } }], image: null, audio: null },
  ]);
  press("Use the starter words");
  expect(saved()?.words).toEqual([]);
});

it.each([
  ["BuildTheSound", ["How many sounds?", "How many tries"]],
  ["SayItFast", ["How much time?", "skip a sound?", "I said it"]],
  ["WordBuilder", ["How many starter words?", "blend the sounds?", "Play the whole word once it is read?"]],
  ["LetterBalloons", ["How many rounds?", "balloons float?", "look alike?"]],
  ["WordBalloons", ["How many rounds?", "balloons float?", "almost the same?"]],
  ["PictureBalloons", ["How much time?", "balloons float?", "almost the same?"]],
] as const)("asks what %s needs, and has the feedback as its last tab", (mode, questions) => {
  const { base } = open("Two", mode);
  for (const question of questions) expect(document.body.textContent).toContain(question);
  expect([base.continueNext(), base.continueNext(), base.continueNext()]).toEqual([true, true, false]);
});

it("has the letters to find as a list of their own", () => {
  const { saved } = open("One", "LetterBalloons");
  expect(document.body.textContent).not.toContain("Vowels on the star");
  const tiles = document.querySelector('[aria-label="Letters to find"]');
  const toggle = (name: string): void => {
    tiles?.querySelector<HTMLButtonElement>(`[aria-label="${name}"]`)?.click();
    flush();
  };
  toggle("gimel");
  toggle("bet");
  expect([saved()?.sounds, saved()?.letters]).toEqual([[{ letter: "Bet", vowel: null }, { letter: "Gimel", vowel: null }], []]);
  toggle("bet");
  press("Let the wheel pick");
  expect(saved()?.sounds).toEqual([]);
});

it("asks only for the start of a word to pop, and for its picture", () => {
  const { saved } = open("One", "PictureBalloons");
  press("Add a word");
  const input = document.querySelector<HTMLInputElement>('input[lang="he"]');
  if (input === null) throw new Error("no field");
  input.value = "\u05ea\u05bc\u05b7\u05e4\u05bc\u05d5\u05bc\u05d7\u05b7";
  input.dispatchEvent(new Event("change", { bubbles: true }));
  flush();
  expect(saved()?.words[0]?.parts).toMatchObject([{ sound: { letter: "Tav", vowel: "Patach" } }]);
  expect(document.body.textContent).toContain("Add a picture.");
});

it("offers every game, each with a drawing", () => {
  expect(alefBetWheelBody.chooseModeList).toEqual(["Explore", "BuildTheSound", "SayItFast", "WordBuilder", "LetterBalloons", "WordBalloons", "PictureBalloons"]);
  mount(() => <ChooseIllustration mode="explore" />);
  expect(onRing(1)).toBe(27);
});
