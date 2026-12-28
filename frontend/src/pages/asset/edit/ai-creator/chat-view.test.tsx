// The chat with its brief, also as the debug page has it, as a teacher uses them: the messages, what stands under them, and what a click sends.
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ModuleKind } from "../../../../contract/index";
import { byText, click, get, mount, stubBrowser, unmountAll } from "../../../../ui/overlay/testing";
import { settle, stubServer, type Server } from "../edit/testing";
import { ChatView } from "./chat-view";
import { DEBUG_JIG_ID, DEBUG_JOB_ID } from "./debug";
import { loadJobSummary } from "./session";
import { createAiCreator, type AiCreatorState } from "./state";
import { AGE, answer, answerLists, CHAT, FULL_BRIEF, JIG, signIn, turns } from "./testing";
import { restartChat } from "./turns";

const page = vi.hoisted((): { hidden: ModuleKind[] } => ({ hidden: [] }));
vi.mock("../../../../lib/visibility", () => ({ isModuleVisible: (kind: ModuleKind) => !page.hidden.includes(kind) }));

let server: Server;
let state: AiCreatorState;
const close = vi.fn();
beforeEach(async () => {
  close.mockClear();
  page.hidden = [];
  sessionStorage.clear();
  stubBrowser();
  server = stubServer();
  answerLists(server);
  await signIn();
});
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

const parts = (name: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(`[data-testid="aiBoundary.${name}"]`)];
const texts = (name: string): string[] => parts(name).map(({ textContent }) => textContent.replace(/\s+/g, " ").trim());
const part = (name: string): HTMLElement => get(`[data-testid="aiBoundary.${name}"]`, HTMLElement);

async function open(debug = false, brief: typeof FULL_BRIEF | null = null): Promise<void> {
  state = createAiCreator(debug, debug ? null : JIG);
  restartChat(state, brief);
  mount(() => <ChatView state={state} onClose={close} />);
  await settle();
}

async function choose(element: HTMLElement): Promise<void> {
  click(element);
  await settle();
}

async function type(text: string): Promise<void> {
  const field = get('[data-testid="aiBoundary.input"]', HTMLInputElement);
  field.value = text;
  field.form?.requestSubmit();
  await settle();
}

/** Opens the chat at a step, by the answer to a build that is started again. */
async function openAt(change: Parameters<typeof answer>[0], rest: Parameters<typeof answer>[1]): Promise<void> {
  server.on(CHAT, { body: answer(change, rest) });
  await open(false, FULL_BRIEF);
}

it("greets, and picking the type shows the topics of the week in its place", async () => {
  await open();
  expect(texts("bubble")).toEqual(["Hi Dana! What kind of JIG do you want to create?"]);
  expect(document.querySelectorAll('[aria-disabled="true"]')).toHaveLength(0);
  expect([...document.querySelectorAll("[data-testid^=\"aiBoundary.\"] h3")].map(({ textContent }) => textContent)).toEqual(["Assess & Review", "Alef-Bet Wheel", "Shoresh Wheel"]);
  server.on(CHAT, { body: answer({ jig_type: "assess_review" }) });
  await choose(part("typeCard"));
  expect(parts("typeCard")).toEqual([]);
  expect(texts("suggestion")[0]).toContain("COMING UP · IN 6 DAYS");
  expect(texts("suggestion")[0]).toContain("Starts at sundown, Friday 4 December");
  expect(texts("suggestion")[1]).toContain("Read this Shabbat, 2 December");
  expect(texts("chip")).toEqual(["Something else", "Next week's parsha"]);
  await choose(byText("Next week's parsha"));
  expect(turns(server)[1]).toMatchObject({ user_text: "Next week's parsha", typed: false, brief: { topic: "Parashat Miketz" } });
});

it("opens the brief and the field to type in as soon as Assess & Review is picked, before the answer", async () => {
  await open();
  const brief = (): Element | null => document.querySelector('[data-slot="brief"]');
  expect([brief(), parts("input"), parts("send")]).toEqual([null, [], []]);
  const release = server.hold(CHAT, { body: answer({ jig_type: "assess_review" }) });
  await choose(part("typeCard"));
  expect(brief()?.textContent).toContain("Assess & Review brief");
  expect(parts("input")).toHaveLength(1);
  release();
  await settle();
  expect(brief()).not.toBeNull();
});

it("shows dots while a turn is out, and sends nothing meanwhile", async () => {
  server.on(CHAT, { body: answer({ jig_type: "assess_review" }) });
  await open();
  await choose(part("typeCard"));
  const release = server.hold(CHAT, { body: answer({ jig_type: "assess_review", topic: "Purim" }) });
  await type(" Purim ");
  expect(part("typing").getAttribute("aria-label")).toBe("Typing");
  expect(part("send")).toHaveProperty("disabled", true);
  await type("more");
  release();
  await settle();
  expect(parts("typing")).toEqual([]);
  expect(turns(server).map(({ user_text, typed }) => [user_text, typed])).toEqual([["Assess & Review", false], ["Purim", true]]);
  expect(get('[data-testid="aiBoundary.input"]', HTMLInputElement).value).toBe("more");
  expect(texts("chip")).toEqual(["Ages 1", "Ages 2"]);
  expect(state.draft).toBe("");
  await choose(byText("Ages 1"));
  expect(turns(server)[2]?.brief.age_ranges).toEqual([AGE]);
});

it("the number of questions: a chip, or another number from 5 to 50", async () => {
  await openAt({ question_count: 30 }, { step: "Count" });
  expect(texts("chip")).toEqual(["20", "30", "50", "Other number"]);
  expect(byText("30").className).toContain("selected");
  expect(byText("20").className).not.toContain("selected");
  click(byText("Other number"));
  const field = get('input[type="number"]', HTMLInputElement);
  field.value = "51";
  field.form?.dispatchEvent(new SubmitEvent("submit", { bubbles: true, cancelable: true }));
  flush();
  expect(field.validationMessage).toBe("Pick a number from 5 to 50");
  field.value = "12";
  field.dispatchEvent(new Event("input", { bubbles: true }));
  field.form?.requestSubmit();
  await settle();
  expect(turns(server)[1]).toMatchObject({ user_text: "12", brief: { question_count: 12 } });
});

it("the activities: ticked at first, a summary, and none cannot be used", async () => {
  await openAt({ question_count: 20 }, { step: "Activities" });
  const pressed = (): (string | null)[] => parts("activity").map((tile) => tile.getAttribute("aria-pressed"));
  // Those of the brief that was started again.
  expect(pressed().filter((value) => value === "true")).toHaveLength(2);
  expect(document.body.textContent).toContain("2 activities · about 10 questions each");
  for (const tile of parts("activity")) if (tile.getAttribute("aria-pressed") === "true") click(tile);
  expect(document.body.textContent).toContain("Pick at least one");
  expect(part("useActivities")).toHaveProperty("disabled", true);
  const [first] = parts("activity");
  if (first === undefined) throw new Error("no tile");
  click(first);
  expect(part("useActivities").textContent).toBe("Use these 1");
});

it("a hidden activity has no tile, and is not ticked", async () => {
  page.hidden = ["WordPuzzles", "AlefBetWheel"];
  await openAt({ ...FULL_BRIEF, activities: ["Matching", "WordPuzzles"] }, { step: "Ready" });
  server.on(CHAT, { body: answer({ ...FULL_BRIEF, activities: [] }, { step: "Activities" }) });
  await choose(byText("Change the split"));
  expect(texts("activity").join()).not.toContain("Word Puzzles");
  expect(document.body.textContent).toContain("1 activity · about 20 questions each");
  expect(part("useActivities").textContent).toBe("Use these 1");
  click(get('[data-testid="aiBoundary.activity"][aria-pressed="true"]', HTMLElement));
  expect(document.body.textContent).toContain("Pick at least one");
  expect([part("useActivities").textContent, part("useActivities")]).toEqual(["Use these 0", expect.objectContaining({ disabled: true })]);
});

it("a plan stays as it was made; Write the questions needs no more", async () => {
  await openAt(FULL_BRIEF, { step: "Ready", theme_preview: "Jigzi" });
  expect(texts("chip")).toEqual(["Write the questions", "Change the split", "Make it 30 questions"]);
  const plan = part("plan");
  expect(plan.textContent).toContain("20 questions→ written by AI, shared out across 2 activities");
  server.on(CHAT, { body: answer({ ...FULL_BRIEF, question_count: 30 }, { step: "Ready", theme_preview: "Jigzi" }) });
  await choose(byText("Make it 30 questions"));
  expect(turns(server)[1]?.brief.question_count).toBe(30);
  expect(plan.isConnected).toBe(true);
  expect(texts("plan").map((text) => text.slice(0, 12))).toEqual(["20 questions", "30 questions"]);
  expect(texts("chip")).toEqual(["Write the questions", "Change the split", "Make it 20 questions"]);
});

it("a short lesson offers fewer questions first", async () => {
  await openAt({ ...FULL_BRIEF, question_count: 30 }, { step: "ShortLesson", recommended_count: 12 });
  expect(texts("chip")).toEqual(["Make 12 (recommended)", "Let AI add more from general knowledge", "Add another file"]);
  await choose(byText("Let AI add more from general knowledge"));
  expect(turns(server)[1]?.brief.allow_general_knowledge).toBe(true);
});

it("the upload card: a link that cannot be read, its chips, and the material left out", async () => {
  await openAt({ ...FULL_BRIEF, sources_done: false }, { step: "Sources" });
  click(part("uploadLink"));
  const field = get('[data-testid="aiBoundary.linkInput"]', HTMLInputElement);
  expect(document.activeElement).toBe(field);
  server.on("POST /v1/ai-creator/source/link", { status: 422, body: {} });
  field.value = "https://www.example.org/x";
  field.form?.requestSubmit();
  await settle();
  expect(texts("chip")).toEqual(["Try another link", "Write it all for me"]);
  await choose(byText("Try another link"));
  expect(texts("source")).toEqual(["example.orgWeb pageCan't read✕"]);
  expect(parts("useSources")).toEqual([]);
  await choose(part("skipSources"));
  expect(turns(server)[1]).toMatchObject({ user_text: "I don't have anything — write it all for me", brief: { sources_done: true, source_ids: [] } });
});

it("replies of the AI are sent as if they were typed; a failed turn offers Try again", async () => {
  await openAt({ jig_type: "assess_review" }, { assistant_text: "Which one?", chips: ["Purim", "Pesach"] });
  server.on(CHAT, { status: 501, body: {} });
  await choose(byText("Pesach"));
  expect(turns(server)[1]).toMatchObject({ user_text: "Pesach", typed: true });
  expect(texts("bubble").at(-1)).toBe("The AI Creator isn't available right now. Please try again later.");
  expect(texts("chip")).toEqual(["Try again"]);
});

it("what the last message offers cannot be used while a turn is out, and what is typed is kept", async () => {
  await openAt({ jig_type: "assess_review" }, { assistant_text: "Which one?", chips: ["Purim"] });
  expect(texts("chip")).toEqual(["Purim", "Something else", "Next week's parsha"]);
  server.hold(CHAT, {});
  click(byText("Purim"));
  flush();
  expect(byText("Something else").closest("[inert]")).not.toBeNull();
  const field = get('[data-testid="aiBoundary.input"]', HTMLInputElement);
  field.value = "for grade 3";
  field.dispatchEvent(new Event("input", { bubbles: true }));
  unmountAll();
  mount(() => <ChatView state={state} onClose={close} />);
  expect(get('[data-testid="aiBoundary.input"]', HTMLInputElement).value).toBe("for grade 3");
});

it("Build it myself leaves the chat, but not while a build is starting", async () => {
  await openAt(FULL_BRIEF, { step: "Ready" });
  const button = byText("Build it myself");
  await choose(button);
  expect(close).toHaveBeenCalledTimes(1);
  server.hold("POST /v1/ai-creator/build", {});
  await choose(byText("Write the questions"));
  expect(button).toHaveProperty("disabled", true);
});

it("the paperclip opens the upload card without a message", async () => {
  await openAt({ jig_type: "assess_review" }, { assistant_text: "Which one?" });
  const bubbles = texts("bubble").length;
  click(get('button[title="Add a lesson or worksheet"]', HTMLButtonElement));
  expect(parts("upload")).toHaveLength(1);
  expect(texts("bubble")).toHaveLength(bubbles);
});

it("the debug page goes all the way to a build without one request", async () => {
  await open(true);
  await choose(part("typeCard"));
  await choose(byText("Make one on Chanukah"));
  await choose(byText("Grades 3–5"));
  await choose(part("skipSources"));
  await choose(byText("20"));
  await choose(part("useActivities"));
  expect(document.body.textContent).toContain("Ready to build?");
  await choose(byText("Write the questions"));
  expect(server.sent).toEqual([]);
  expect([state.started.get(), state.building.get()]).toEqual([{ jigId: DEBUG_JIG_ID, jobId: DEBUG_JOB_ID }, false]);
  expect(loadJobSummary(DEBUG_JOB_ID)).toMatchObject({ topic: "Chanukah", age: "Grades 3–5", count: 20 });
});

it.each([
  ["AlefBetWheel", "alefBetCard", "Alef-Bet Wheel"],
  ["ShoreshWheel", "shoreshCard", "Shoresh Wheel"],
] as const)("the card of a hidden wheel is still to come: %s", async (kind, cardId, title) => {
  page.hidden = ["WordPuzzles", kind];
  await open();
  expect(parts(cardId)).toEqual([]);
  expect([...document.querySelectorAll('[aria-disabled="true"] h3')].map(({ textContent }) => textContent)).toEqual([title]);
});

it.each(["alefBetCard", "shoreshCard"])("%s of the debug page makes no request", async (cardId) => {
  await open(true);
  await choose(part(cardId));
  expect(texts("bubble").at(-1)).toContain("it makes no JIG");
  expect(server.sent).toEqual([]);
});

it("without Word Puzzles the debug page works: three activities are ticked", async () => {
  page.hidden = ["WordPuzzles", "AlefBetWheel"];
  await open(true);
  await choose(part("typeCard"));
  await choose(byText("Make one on Chanukah"));
  await choose(byText("Grades 3–5"));
  await choose(part("skipSources"));
  await choose(byText("20"));
  expect(texts("bubble").at(-1)).toContain("I've picked three to start — tap to change.");
  expect(parts("activity").map((tile) => [tile.textContent.replace("✓", "").trim(), tile.getAttribute("aria-pressed")])).toEqual([
    ["Multiple Choice", "true"],
    ["Matching", "true"],
    ["Memory Game", "true"],
    ["Flashcards", "false"],
  ]);
  expect(document.body.textContent).toContain("3 activities · about 6 questions each");
  expect(part("useActivities").textContent).toBe("Use these 3");
  expect(server.sent).toEqual([]);
});
