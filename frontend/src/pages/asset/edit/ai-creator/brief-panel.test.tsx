// The brief beside the chat: its rows, its editors and the button that has the questions written.
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { AssessReviewBrief } from "../../../../contract/index";
import { byText, click, get, mount, unmountAll } from "../../../../ui/overlay/testing";
import { settle, stubServer, type Server } from "../edit/testing";
import { missingFields } from "./brief";
import { BriefPanel } from "./brief-panel";
import { createAiCreator, type AiCreatorState } from "./state";
import { AGE, answer, CHAT, FULL_BRIEF, JIG, OTHER_AGE, signIn, turns } from "./testing";

let server: Server;
let state: AiCreatorState;
beforeEach(async () => {
  server = stubServer();
  server.on(CHAT, { body: answer(FULL_BRIEF) });
  await signIn();
  state = createAiCreator(false, JIG);
  state.ages.set([{ id: AGE, name: "Ages 1" }, { id: OTHER_AGE, name: "Ages 2" }]);
});
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

function show(brief?: Partial<AssessReviewBrief>): void {
  if (brief !== undefined) {
    const whole = { ...FULL_BRIEF, ...brief };
    state.brief.set(whole);
    state.missing.set(missingFields(whole));
  }
  mount(() => <BriefPanel state={state} />);
}

const rows = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-testid="aiBoundary.briefRow"]')];
const texts = (): string[] => rows().map(({ textContent }) => textContent);
const form = (): HTMLFormElement => get("form", HTMLFormElement);
const build = (): HTMLButtonElement => get('[data-testid="aiBoundary.build"]', HTMLButtonElement);

function row(label: string): HTMLElement {
  const found = rows().find(({ textContent }) => textContent.startsWith(label));
  if (found === undefined) throw new Error(`no row ${label}`);
  return found;
}

async function save(): Promise<void> {
  form().requestSubmit();
  flush();
  await settle();
}

it("shows only the type until there is one", () => {
  show();
  expect(texts()).toEqual(["JIG typeREQUIREDStill missing"]);
  expect(document.body.textContent).toContain("Your briefTap to edit");
  expect(document.body.textContent).toContain("The rest of the brief depends on the kind of JIG.");
  expect(document.querySelector('[data-testid="aiBoundary.briefBanner"]')).toBeNull();
  expect([build().textContent, build().disabled]).toEqual(["Pick a JIG type to start", true]);
});

it("shows what the AI read before there is a type", () => {
  state.tags.set({ topic: "from chat" });
  show({ jig_type: null });
  expect(texts()).toEqual(["JIG typeREQUIREDStill missing", "TopicChanukahfrom chat"]);
});

it("shows every value with where it came from, and what is missing", () => {
  state.tags.set({ topic: "suggested" });
  show({ question_count: null, activities: [], language: "he" });
  expect(texts()).toEqual([
    "JIG typeAssess & Review",
    "TopicChanukahsuggested",
    "Age groupAges 1",
    "Source materialOPTIONALNone — written by AI",
    "Number of questionsREQUIREDStill missing",
    "ActivitiesREQUIREDStill missing",
    "DifficultyOPTIONALOptional",
    "LanguageOPTIONALHebrewdefault",
  ]);
  expect(get('[data-testid="aiBoundary.briefBanner"]', HTMLElement).textContent).toBe("Still missing: number of questions, activities");
  expect(build().textContent).toBe("2 more to answer");
});

it("a complete brief can be built; a turn that is out holds it and the rows", () => {
  show({});
  expect(document.body.textContent).toContain("Assess & Review brief");
  expect(get('[data-testid="aiBoundary.briefBanner"]', HTMLElement).textContent).toBe("✓ Everything needed is here");
  expect([build().textContent, build().disabled]).toEqual(["Write 20 questions", false]);
  click(row("Topic"));
  state.pending.set(true);
  flush();
  expect(byText("Save")).toHaveProperty("disabled", true);
  click(byText("Cancel"));
  expect(build().disabled).toBe(true);
  click(row("Topic"));
  expect(document.querySelector("form")).toBeNull();
});

it("the names of the sources stand in their row, which has no editor", () => {
  show({ sources: [{ name: "a.pdf", kind: "Pdf", pages: 1 }, { name: "example.org", kind: "Link", pages: null }] });
  expect(texts()[3]).toBe("Source materialOPTIONALa.pdf, example.org");
  click(row("Source material"));
  expect(document.querySelector("form")).toBeNull();
  expect([row("Source material").getAttribute("role"), row("Topic").getAttribute("role"), row("Topic").tabIndex]).toEqual([null, "button", 0]);
});

it("one editor is open at a time; Cancel closes it; Enter and Space open one", () => {
  show({});
  row("Topic").dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  flush();
  expect(document.activeElement).toBe(get("form input", HTMLInputElement));
  row("Language").dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
  flush();
  expect(document.querySelectorAll("form")).toHaveLength(1);
  expect(row("Language").contains(form())).toBe(true);
  click(byText("Cancel"));
  expect(document.activeElement).toBe(row("Language"));
  expect(document.querySelector("form")).toBeNull();
  expect(server.sent).toEqual([]);
});

it("saves a topic; an empty one stays open", async () => {
  show({});
  click(row("Topic"));
  const field = get("form input", HTMLInputElement);
  expect([field.value, field.maxLength, field.dir]).toEqual(["Chanukah", 200, "auto"]);
  field.value = " ";
  await save();
  expect(form().isConnected).toBe(true);
  field.value = " Purim ";
  await save();
  expect(document.querySelector("form")).toBeNull();
  expect(turns(server)).toMatchObject([{ brief: { topic: "Purim" }, user_text: "", typed: false }]);
});

it("holds the number to 5 to 50", async () => {
  show({});
  click(row("Number of questions"));
  const field = get("form input", HTMLInputElement);
  field.value = "4";
  form().dispatchEvent(new SubmitEvent("submit", { bubbles: true, cancelable: true }));
  expect(field.validationMessage).toBe("Pick a number from 5 to 50");
  field.value = "15";
  field.dispatchEvent(new Event("input", { bubbles: true }));
  await save();
  expect(turns(server)[0]?.brief.question_count).toBe(15);
});

it("saves the ticked ages, and nothing when none is ticked", async () => {
  show({});
  click(row("Age group"));
  const boxes = [...document.querySelectorAll<HTMLInputElement>("form input")];
  expect(boxes.map(({ checked }) => checked)).toEqual([true, false]);
  boxes[0]?.click();
  await save();
  expect(server.sent).toEqual([]);
  boxes[1]?.click();
  await save();
  expect(turns(server)[0]?.brief.age_ranges).toEqual([OTHER_AGE]);
});

it("saves the choice of a list", async () => {
  show({ difficulty: "Medium" });
  click(row("Difficulty"));
  const select = get("form select", HTMLSelectElement);
  expect([[...select.options].map(({ value }) => value), select.value]).toEqual([["Easy", "Medium", "Hard"], "Medium"]);
  select.value = "Hard";
  await save();
  expect(turns(server)[0]?.brief.difficulty).toBe("Hard");
});

it.each([["Topic", "Purim", { topic: "Pesach" }, "Pesach"], ["Number of questions", "15", { question_count: 30 }, "30"]] as const)(
  "%s: what is being typed stays when a turn brings the same value, and another value takes its place",
  (label, typed, change, changed) => {
    show({});
    click(row(label));
    const field = get("form input", HTMLInputElement);
    field.value = typed;
    state.brief.set({ ...FULL_BRIEF, difficulty: "Hard" });
    flush();
    expect(texts()[6]).toContain("Hard");
    expect([field.isConnected, field.value]).toEqual([true, typed]);
    state.brief.set({ ...FULL_BRIEF, ...change });
    flush();
    expect([field.isConnected, field.value]).toEqual([true, changed]);
  },
);

it("a ticked box and a picked choice stay too", () => {
  show({ difficulty: "Medium" });
  click(row("Age group"));
  get(`form input[value="${OTHER_AGE}"]`, HTMLInputElement).click();
  state.brief.set({ ...FULL_BRIEF, difficulty: "Medium", language: "he" });
  flush();
  expect([...document.querySelectorAll<HTMLInputElement>("form input")].map(({ checked }) => checked)).toEqual([true, true]);
  click(row("Difficulty"));
  const select = get("form select", HTMLSelectElement);
  select.value = "Hard";
  state.brief.set({ ...FULL_BRIEF, difficulty: "Medium" });
  flush();
  expect([select.isConnected, select.value]).toEqual([true, "Hard"]);
});
