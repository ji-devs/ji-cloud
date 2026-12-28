// The chat's state machine against a stubbed server: turns, choices, sources, edits of the brief and the start of a build.
import { File as NodeFile } from "node:buffer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fixtures } from "../../../../contract/index";
import { setLimits } from "../../../../lib/limits";
import { settle, stubServer, type Server } from "../edit/testing";
import { EMPTY_BRIEF, parseU8 } from "./brief";
import { editBrief } from "./brief-edits";
import { startBuild } from "./build";
import { stepLines, subtitle, todayLabel } from "./lines";
import { loadBrief, loadJobSummary } from "./session";
import { addFile, addLink, finishSources, removeSource } from "./sources";
import { createAiCreator, forgetChat, keepChat, keptChat, type AiCreatorState } from "./state";
import { AGE, answer, answerLists, CHAT, FULL_BRIEF, JIG, JOB, OTHER_AGE, signIn, SOURCE, SUGGESTIONS, turns } from "./testing";
import { addAnotherFile, applyActivities, changeSplit, pickAge, pickTopic, pickType, restartChat, retry, send, setCount, somethingElse, startChat, toggleTile } from "./turns";

const page = vi.hoisted(() => ({ went: new Array<unknown>(), redirected: new Array<unknown>(), limits: new Array<string>() }));
vi.mock("../../../../lib/routes", async (original) => ({
  ...(await original<typeof import("../../../../lib/routes")>()),
  replaceWith: (route: unknown) => page.went.push(route),
  redirect: (route: unknown) => page.redirected.push(route),
}));
vi.mock("../../../../ui/paywall-dialog/paywall-dialog", () => ({ dialogLimit: (message: string) => page.limits.push(message) }));

const UNAVAILABLE = "The AI Creator isn't available right now. Please try again later.";
const PROFILE = "GET /v1/user/me/profile";
const FILE = "POST /v1/ai-creator/source/file";
const LINK = "POST /v1/ai-creator/source/link";
const BUILD = "POST /v1/ai-creator/build";

let server: Server;
let urls: string[];
let state: AiCreatorState;

beforeEach(async () => {
  for (const list of Object.values(page)) list.length = 0;
  sessionStorage.clear();
  setLimits({});
  await signIn();
  server = stubServer();
  const stubbed = globalThis.fetch;
  urls = [];
  vi.stubGlobal("fetch", (input: Request, init?: RequestInit) => {
    urls.push(input.url);
    return stubbed(input, init);
  });
  // The File of jsdom cannot be the body of a request here.
  vi.stubGlobal("File", NodeFile);
  answerLists(server);
  state = createAiCreator(false, JIG);
});
afterEach(() => vi.unstubAllGlobals());

const said = (): string[] => state.entries.get().map((entry) => (entry.kind === "Divider" ? "-" : `${entry.kind}: ${entry.text}`));
const lastWidget = (): unknown => {
  const last = state.entries.get().at(-1);
  return last?.kind === "Ai" ? last.widget : undefined;
};
const TYPED = { typed: true, show: true } as const;
const complete = (): void => {
  state.brief.set(FULL_BRIEF);
  state.missing.set([]);
};

describe("the start", () => {
  it("greets by name and asks for the age groups, then the suggestions", async () => {
    startChat(state);
    await settle();
    expect(said()).toEqual(["-", "Ai: Hi Dana! What kind of JIG do you want to create?"]);
    expect(lastWidget()).toEqual({ kind: "TypeCards" });
    expect(server.sent).toEqual(["GET /v1/metadata", "GET /v1/ai-creator/suggestions"]);
    expect(state.ages.get()).toEqual([{ id: AGE, name: "Ages 1" }, { id: OTHER_AGE, name: "Ages 2" }]);
    expect(state.suggestions.get()).toEqual(SUGGESTIONS);
  });

  it("goes on with the brief of a build that was given up, and shows nothing of its own", async () => {
    server.on(CHAT, { body: answer(FULL_BRIEF, { step: "Ready", theme_preview: "Jigzi" }) });
    restartChat(state, FULL_BRIEF);
    // The panel shows it, which does not greet.
    startChat(state);
    await settle();
    expect(turns(server)).toEqual([{ brief: FULL_BRIEF, messages: [], user_text: "", typed: false }]);
    expect(said()).toEqual(["-", "Ai: Here's the plan.", "Ai: Ready to build?"]);
    expect(state.tiles.get()).toEqual(FULL_BRIEF.activities);
    expect(state.tags.get().topic).toBe("chosen");
  });

  it("a brief that is started again keeps its material and the tags of what was chosen", async () => {
    server.on(CHAT, { body: answer({ ...FULL_BRIEF, source_ids: [SOURCE], sources: [{ name: "a.pdf", kind: "Pdf", pages: 3 }] }, { step: "Ready" }) });
    const brief = { ...FULL_BRIEF, language: "he", source_ids: [SOURCE], sources: [{ name: "a.pdf", kind: "Pdf", pages: 3 } as const] };
    restartChat(state, brief);
    await settle();
    expect(turns(server)).toMatchObject([{ brief }]);
    expect(state.brief.get()).toMatchObject({ source_ids: [SOURCE], sources: brief.sources });
    expect([state.tags.get().language, state.tags.get().difficulty]).toEqual(["chosen", undefined]);
    // For a reload of the page, until a build starts or the chat starts over.
    expect(loadBrief(JIG)?.topic).toBe("Chanukah");
    keepChat(state);
    forgetChat();
    expect(loadBrief(JIG)).toBeUndefined();
  });

  it("without that brief the chat starts as a new one; it greets once, however often it is shown", async () => {
    restartChat(state, null);
    startChat(state);
    startChat(state);
    await settle();
    expect(said()).toHaveLength(2);
    expect(turns(server)).toEqual([]);
  });

  it("the line of today", () => {
    expect(todayLabel(new Date(2026, 10, 27))).toBe("FRIDAY 27 NOVEMBER");
  });
});

describe("a turn", () => {
  it("sends the brief, what was said and the text; the answer changes the step", async () => {
    server.on(CHAT, { body: answer({ jig_type: "assess_review" }) });
    state.suggestions.set(SUGGESTIONS);
    pickType(state);
    expect(state.pending.get()).toBe(true);
    await settle();
    expect(turns(server)).toEqual([
      { brief: { ...EMPTY_BRIEF, jig_type: "assess_review" }, messages: [{ role: "User", text: "Assess & Review" }], user_text: "Assess & Review", typed: false },
    ]);
    expect(state.pending.get()).toBe(false);
    expect(state.step.get()).toBe("Start");
    expect(said()[1]).toContain("**Chanukah starts in 6 days**");
    expect(lastWidget()).toEqual({ kind: "Suggestions" });
  });

  it("only one is out: another is dropped with its text, and changes nothing", async () => {
    const release = server.hold(CHAT, { body: answer({ jig_type: "assess_review" }) });
    pickType(state);
    pickAge(state, AGE, "Ages 1");
    editBrief(state, "topic", ["Purim"]);
    somethingElse(state);
    changeSplit(state);
    finishSources(state, "Write it all for me", false);
    expect(state.brief.get()).toEqual({ ...EMPTY_BRIEF, jig_type: "assess_review" });
    release();
    await settle();
    expect(turns(server)).toHaveLength(1);
    expect(said()[0]).toBe("User: Assess & Review");
    expect(said().join()).not.toContain("Ages 1");
    expect(state.brief.get().age_ranges).toEqual([]);
  });

  it("what the AI read from typed text is tagged so; its words replace the first line, its replies stand above what the step offers", async () => {
    server.on(CHAT, { body: answer({ jig_type: "assess_review", topic: "Purim", language: "he" }, { assistant_text: "Purim it is.", chips: ["A", "B"] }) });
    send(state, "about Purim", TYPED);
    await settle();
    expect(state.tags.get()).toEqual({ topic: "from chat", language: "from chat" });
    expect(said()).toEqual(["User: about Purim", "Ai: Purim it is."]);
    expect(lastWidget()).toEqual({ kind: "ModelChips", labels: ["A", "B"], step: { kind: "AgeChips" } });
  });

  it("replies without words of the AI are not shown; an edit that moves nothing says nothing, one that answers the question goes on", async () => {
    server.on(CHAT, { body: answer({ jig_type: "assess_review", topic: "Purim" }, { chips: ["A"] }) });
    state.step.set("Start");
    state.brief.set({ ...EMPTY_BRIEF, jig_type: "assess_review" });
    editBrief(state, "topic", [" Purim "]);
    await settle();
    expect(turns(server)[0]?.brief.topic).toBe("Purim");
    expect(said()).toEqual(["Ai: Which age group is it for?"]);
    editBrief(state, "difficulty", ["Hard"]);
    await settle();
    expect(said()).toHaveLength(1);
  });

  it("a choice is no longer missing, also when its turn failed", async () => {
    server.on(CHAT, { status: 501, body: {} });
    pickType(state);
    await settle();
    expect(state.missing.get()).toEqual(["topic", "age_group", "number_of_questions", "activities"]);
  });

  it("the line about the topic waits for the suggestions", async () => {
    const release = server.hold("GET /v1/ai-creator/suggestions", { body: SUGGESTIONS });
    server.on(CHAT, { body: answer({ jig_type: "assess_review" }) });
    startChat(state);
    pickType(state);
    await settle();
    expect(state.pending.get()).toBe(true);
    release();
    await settle();
    expect(lastWidget()).toEqual({ kind: "Suggestions" });
  });

  it.each([[501, UNAVAILABLE], [500, UNAVAILABLE], [429, "That's a lot of requests in a short time. Please try again in a little while."]])(
    "a %d is said, with Try again",
    async (status, text) => {
      server.on(CHAT, { status, body: {} });
      send(state, "hello", TYPED);
      await settle();
      expect(said()).toEqual(["User: hello", `Ai: ${text}`]);
      expect(lastWidget()).toEqual({ kind: "Retry" });
      expect(state.pending.get()).toBe(false);
    },
  );

  it("a 401 leaves for the sign-in and says nothing", async () => {
    server.on(CHAT, { status: 401, body: {} });
    send(state, "hello", TYPED);
    await settle();
    expect(page.redirected).toEqual([{ User: "NoAuth" }]);
    expect(said()).toEqual(["User: hello"]);
  });

  it("Try again sends the same turn without showing it twice", async () => {
    server.on(CHAT, { status: 501, body: {} });
    send(state, "hello", TYPED);
    await settle();
    server.on(CHAT, { body: answer({ jig_type: "assess_review", topic: "Purim" }, { assistant_text: "Purim it is." }) });
    retry(state);
    await settle();
    const [first, second] = turns(server);
    expect([second?.user_text, second?.typed]).toEqual([first?.user_text, first?.typed]);
    expect(said()).toEqual(["User: hello", `Ai: ${UNAVAILABLE}`, "Ai: Purim it is."]);
  });
});

describe("the lines of a step", () => {
  it.each([
    [answer({ topic: "x" }), "Which age group is it for?", "AgeChips"],
    [answer({}, { step: "Sources" }), "Did you teach a lesson on it?", "Upload"],
    [answer({}, { step: "Count" }), "How many questions should the bank have?", "CountChips"],
    [answer({ source_ids: [SOURCE], sources: [{ name: "a", kind: "Pdf", pages: 4 }] }, { step: "Count" }), "your 4-page lesson", "CountChips"],
    [answer({ question_count: 30 }, { step: "Activities" }), "30 it is.", "Activities"],
    [answer({ question_count: 30 }, { step: "ShortLesson", recommended_count: 12 }), "about **12** good questions. If I write 30", "ShortLesson"],
    [answer({ activities: ["WordPuzzles"] }, { step: "Ready" }), "Word puzzle answers must be one word", "Plan"],
  ])("%#", (response, text, kind) => {
    const line = stepLines(response, null)[0];
    expect(line?.text).toContain(text);
    expect(line?.widget?.kind).toBe(kind);
  });

  it("the activities that the teacher had are named so, and the week without a parsha offers none", () => {
    expect(stepLines(answer({ question_count: 30 }, { step: "Activities" }), null, false)[0]?.text).toContain("Your last choice is still ticked");
    const line = stepLines(answer({}), { ...SUGGESTIONS, parsha: null })[0]?.text;
    expect(line).toContain("Chanukah starts");
    expect(line).not.toContain("parsha");
  });

  it("without a holiday it offers the parsha, without both it asks", () => {
    expect(stepLines(answer({}), { ...SUGGESTIONS, holiday: null })[0]?.text).toContain("this week's parsha, or something else?");
    expect(stepLines(answer({}), null)).toEqual([{ text: "Sure. What should the JIG be about?" }]);
  });

  it("the title says how much is left", () => {
    expect([subtitle("Type", 5), subtitle("Count", 1), subtitle("Count", 2), subtitle("Ready", 0)]).toEqual([
      "Start here: pick the kind of JIG",
      "Assess & Review · 1 thing left",
      "Assess & Review · 2 things left",
      "Assess & Review · ready to write",
    ]);
  });
});

describe("the choices", () => {
  beforeEach(() => server.on(CHAT, { body: answer(FULL_BRIEF) }));

  it("each is a turn with its change of the brief", async () => {
    state.brief.set({ ...FULL_BRIEF, theme: "Jigzi" });
    pickTopic(state, "Parashat Miketz", "Next week's parsha");
    await settle();
    setCount(state, 30);
    await settle();
    addAnotherFile(state);
    await settle();
    expect(turns(server).map(({ brief, user_text }) => [user_text, brief.topic, brief.theme, brief.question_count, brief.sources_done])).toEqual([
      ["Next week's parsha", "Parashat Miketz", null, 20, true],
      ["30", "Chanukah", null, 30, true],
      ["Add another file", "Chanukah", null, 20, false],
    ]);
  });

  it("Something else only asks", async () => {
    somethingElse(state);
    await settle();
    expect(said()).toEqual(["User: Something else", "Ai: Sure. What should the JIG be about?"]);
    expect(server.sent).toEqual([]);
  });

  it("the activities go in the order they were ticked; none is no turn; Change the split empties them", async () => {
    applyActivities(state);
    expect(state.pending.get()).toBe(false);
    toggleTile(state, "Memory");
    toggleTile(state, "CardQuiz");
    toggleTile(state, "Matching");
    toggleTile(state, "CardQuiz");
    applyActivities(state);
    await settle();
    expect(turns(server)[0]).toMatchObject({ user_text: "Use these 2: Memory Game, Matching", brief: { activities: ["Memory", "Matching"] } });
    changeSplit(state);
    await settle();
    expect(turns(server)[1]).toMatchObject({ user_text: "Change the split", brief: { activities: [] } });
    expect(state.tiles.get()).toEqual(["Matching", "Memory"]);
  });
});

describe("an edit in the panel", () => {
  it.each([
    ["number_of_questions", ["3"], { question_count: 5 }],
    ["number_of_questions", ["80"], { question_count: 50 }],
    ["age_group", [OTHER_AGE, "x"], { age_ranges: [OTHER_AGE] }],
    ["activities", ["Memory", "Poster"], { activities: ["Memory"] }],
    ["difficulty", ["Hard"], { difficulty: "Hard" }],
    ["language", ["he"], { language: "he" }],
  ] as const)("%s %j", async (field, values, change) => {
    server.on(CHAT, { body: answer(FULL_BRIEF) });
    editBrief(state, field, values);
    await settle();
    expect(turns(server)).toEqual([{ brief: { ...EMPTY_BRIEF, ...change }, messages: [], user_text: "", typed: false }]);
  });

  it.each([["topic", [" "]], ["number_of_questions", ["300"]], ["age_group", ["x"]], ["language", ["fr"]], ["sources", ["x"]]] as const)("%s %j is none", (field, values) => {
    editBrief(state, field, values);
    expect(state.brief.get()).toEqual(EMPTY_BRIEF);
    expect(state.pending.get()).toBe(false);
  });

  it("parses as Rust does", () => {
    expect(["+7", "255", "256", "7.0", "-1", ""].map(parseU8)).toEqual([7, 255, undefined, undefined, undefined, undefined]);
  });
});

describe("a source", () => {
  // The stubbed server reads every body as JSON.
  const file = (name: string, size = 3): File => new File(["1".repeat(size)], name);
  const statuses = (): string[] => state.sources.get().map(({ view }) => `${view.get().status}:${view.get().meta}:${view.get().error}`);

  it("a file is sent with its name and kind, then counts in the brief", async () => {
    server.on(FILE, { body: { source_id: SOURCE, name: "My lesson.pdf", kind: "Pdf", pages: 1, chars: 10 } });
    addFile(state, file("My lesson.PDF"));
    expect(statuses()).toEqual(["reading:PDF:"]);
    await settle();
    expect(urls[0]).toContain("/v1/ai-creator/source/file?name=My+lesson.PDF&kind=pdf");
    expect(server.bodies).toEqual([111]);
    expect(statuses()).toEqual(["read:1 page:"]);
    expect(state.brief.get()).toMatchObject({ source_ids: [SOURCE], sources: [{ name: "My lesson.PDF", kind: "Pdf", pages: 1 }] });
    expect(state.tags.get().sources).toBe("uploaded");
  });

  it.each([
    [413, "Over 5 MB", "SourceProblem"],
    [415, "Can't read", "SourceProblem"],
    [422, "Can't read", "SourceProblem"],
    [501, "Not read", "Upload"],
    [429, "Not read", "Upload"],
  ])("a file refused with %d", async (status, error, kind) => {
    server.on(FILE, { status, body: {} });
    addFile(state, file("a.txt"));
    await settle();
    expect(statuses()).toEqual([`error:Text:${error}`]);
    expect(lastWidget()).toMatchObject({ kind });
    expect(state.brief.get().source_ids).toEqual([]);
  });

  it("over 5 MB, or 10 MB of PDFs together, is refused without a request, each with its reason", async () => {
    const big = (name: string, megabytes: number): File => Object.defineProperty(file(name), "size", { value: megabytes * 1024 * 1024 });
    server.on(FILE, { body: { source_id: SOURCE, name: "a", kind: "Pdf", pages: 1, chars: 10 } });
    addFile(state, big("a.txt", 5.1));
    expect(lastWidget()).toEqual({ kind: "SourceProblem", problem: "TooLarge" });
    addFile(state, big("a.pdf", 5));
    addFile(state, big("b.pdf", 5));
    addFile(state, big("c.pdf", 1));
    expect(state.sources.get()).toHaveLength(2);
    expect(said().at(-1)).toContain("Those PDFs are over 10 MB together");
    expect(lastWidget()).toEqual({ kind: "Upload" });
    expect(state.entries.get().at(-2)).toMatchObject({ file: { name: "c.pdf", error: "Over 10 MB together" } });
    await settle();
    expect(server.sent).toHaveLength(2);
  });

  it("a link is named after its host; five sources are the most", async () => {
    server.on(LINK, { body: { source_id: SOURCE, name: "A title", kind: "Link", pages: null, chars: 10 } });
    for (let n = 0; n < 6; n += 1) addLink(state, "https://www.example.org/a");
    await settle();
    expect(server.bodies).toEqual(Array.from({ length: 5 }, () => ({ url: "https://www.example.org/a" })));
    expect(statuses()[0]).toBe("read:example.org:");
    expect(state.brief.get().sources[0]?.name).toBe("A title");
    expect(said().at(-1)).toBe("Ai: That's the most material I can read for one JIG.");
  });

  it.each([["https://www.www.example.org/a", "example.org"], ["https://www./", ""], ["mailto:a@example.org", "mailto:a@example.org"], ["no link", "no link"]])("%s is named %j", (url, name) => {
    server.on(LINK, { body: { source_id: SOURCE, name: "A", kind: "Link", pages: null, chars: 10 } });
    addLink(state, url);
    expect(state.sources.get()[0]?.view.get().name).toBe(name);
  });

  it("one is added with the list under the messages; one taken away leaves the brief, and says nothing more", async () => {
    server.on(LINK, { body: { source_id: SOURCE, name: "A", kind: "Link", pages: null, chars: 10 } });
    addLink(state, "https://example.org");
    expect(lastWidget()).toEqual({ kind: "Upload" });
    await settle();
    const [read] = state.sources.get();
    if (read === undefined) throw new Error("no source");
    removeSource(state, read);
    expect([state.sources.get(), state.brief.get().source_ids, state.brief.get().sources]).toEqual([[], [], []]);
    const release = server.hold(LINK, { status: 422, body: {} });
    addLink(state, "https://example.org");
    const [reading] = state.sources.get();
    if (reading === undefined) throw new Error("no source");
    removeSource(state, reading);
    const before = said().length;
    release();
    await settle();
    expect(said()).toHaveLength(before);
  });

  it("one that fails when the chat has gone on is only mentioned", async () => {
    const release = server.hold(LINK, { status: 422, body: {} });
    server.on(CHAT, { body: answer({ ...FULL_BRIEF, question_count: null }, { step: "Count" }) });
    addLink(state, "https://example.org");
    finishSources(state, "Use these 1", true);
    await settle();
    const { active } = state;
    const asked = active.get();
    release();
    await settle();
    expect(said().at(-1)).toContain("I couldn't read that page");
    expect(active.get()).toBe(asked);
  });

  it("a page that cannot be read", async () => {
    server.on(LINK, { status: 422, body: {} });
    addLink(state, "https://example.org");
    await settle();
    expect(lastWidget()).toEqual({ kind: "SourceProblem", problem: "UnreadableLink" });
  });

  it("without the material the list is emptied, with it the brief has its ids", async () => {
    server.on(CHAT, { body: answer(FULL_BRIEF) });
    server.on(LINK, { body: { source_id: SOURCE, name: "A", kind: "Link", pages: null, chars: 10 } });
    addLink(state, "https://example.org");
    await settle();
    finishSources(state, "Use these 1", true);
    await settle();
    finishSources(state, "Write it all for me", false);
    await settle();
    expect(turns(server).map(({ brief, user_text }) => [user_text, brief.source_ids, brief.sources_done])).toEqual([
      ["Use these 1", [SOURCE], true],
      ["Write it all for me", [], true],
    ]);
    expect(state.sources.get()).toEqual([]);
  });
});

describe("the JIG", () => {
  const CREATE = "POST /v1/jig";
  beforeEach(() => {
    state = createAiCreator(false, null);
  });

  it("is created with the first answer, before the turn, and the chat goes on in its editor", async () => {
    server.on(CREATE, { status: 201, body: { id: JIG } });
    server.on(PROFILE, { body: fixtures.r2UserProfileListsFull });
    server.on(CHAT, { body: answer({ jig_type: "assess_review" }) });
    expect(keptChat(JIG)).toBeUndefined();
    pickType(state);
    await settle();
    expect(server.sent).toEqual([CREATE, PROFILE, CHAT]);
    expect(server.bodies[0]).toEqual({ displayName: "", language: "", description: "", defaultPlayerSettings: { direction: "ltr", scoring: false, dragAssist: false } });
    expect(page.went).toEqual([{ Asset: { Edit: { Jig: [JIG, "AiCreator"] } } }]);
    expect(keptChat(JIG)).toBe(state);
    expect(keptChat(JOB)).toBeUndefined();
    send(state, "Purim", TYPED);
    await settle();
    expect(server.sent.slice(3)).toEqual([CHAT]);
    forgetChat();
    expect(keptChat(JIG)).toBeUndefined();
  });

  it.each([[402, "Wanting to create more JIGs? Upgrade to Pro to create unlimited JIGs."], [500, UNAVAILABLE]])("a %d sends no turn and says why", async (status, text) => {
    server.on(CREATE, { status, body: {} });
    pickType(state);
    await settle();
    expect(server.sent).toEqual([CREATE]);
    expect(said().at(-1)).toBe(`Ai: ${text}`);
    expect(lastWidget()).toEqual({ kind: "Retry" });
    expect(page.limits).toEqual(status === 402 ? [text] : []);
    expect([state.jigId, state.pending.get()]).toEqual([null, false]);
  });

  it("a teacher who has left the page stays where they are", async () => {
    server.on(CREATE, { status: 201, body: { id: JIG } });
    server.on(PROFILE, { body: fixtures.r2UserProfileListsFull });
    server.on(CHAT, { body: answer({ jig_type: "assess_review" }) });
    pickType(state);
    state.isShown = false;
    await settle();
    expect(page.went).toEqual([]);
    expect(keptChat(JIG)).toBe(state);
  });

  it("a 401 leaves for the sign-in", async () => {
    server.on(CREATE, { status: 401, body: {} });
    pickType(state);
    await settle();
    expect(page.redirected).toEqual([{ User: "NoAuth" }]);
    expect(state.pending.get()).toBe(true);
  });
});

describe("Build", () => {
  it("nothing while something is missing", async () => {
    await startBuild(state);
    expect(server.sent).toEqual([]);
  });

  it("has the questions written in the JIG, keeps the summary and reads the user again", async () => {
    server.on(BUILD, { body: { jig_id: JIG, job_id: JOB } });
    server.on(PROFILE, { body: fixtures.r2UserProfileListsFull });
    state.ages.set([{ id: AGE, name: "Ages 1" }]);
    complete();
    await startBuild(state);
    expect(server.sent).toEqual([BUILD, PROFILE]);
    expect(server.bodies[0]).toEqual({ brief: FULL_BRIEF, jig_id: JIG, review: true });
    expect(loadJobSummary(JOB)).toEqual({ topic: "Chanukah", age: "Ages 1", count: 20, from_lesson: false, activities: 2, brief: FULL_BRIEF });
    expect(state.started.get()).toEqual({ jigId: JIG, jobId: JOB });
  });

  it("a 402 shows the limit of the plan", async () => {
    server.on(BUILD, { status: 402, body: {} });
    complete();
    await startBuild(state);
    expect(page.limits).toEqual(["Wanting to create more JIGs? Upgrade to Pro to create unlimited JIGs."]);
    expect([said(), state.building.get(), state.started.get()]).toEqual([[], false, null]);
  });

  it("a 400 says that a file has expired, drops the material and waits for what the teacher does about it", async () => {
    server.on(BUILD, { status: 400, body: {} });
    server.on(LINK, { body: { source_id: SOURCE, name: "A", kind: "Link", pages: null, chars: 10 } });
    complete();
    addLink(state, "https://example.org");
    await settle();
    await startBuild(state);
    expect(said().at(-1)).toBe("Ai: One of your files has expired. Please add it again.");
    expect(lastWidget()).toEqual({ kind: "Upload" });
    expect(state.brief.get()).toMatchObject({ source_ids: [], sources: [], sources_done: false });
    // After a reload the material is asked for again.
    expect(loadBrief(JIG)?.sources_done).toBe(false);
    const sent = server.sent.length;
    await startBuild(state);
    expect(server.sent).toHaveLength(sent);
    server.on(CHAT, { body: answer(FULL_BRIEF, { step: "Ready" }) });
    finishSources(state, "Write it all for me", false);
    await settle();
    await startBuild(state);
    expect(server.sent.slice(sent)).toEqual([CHAT, BUILD]);
    expect(said().at(-1)).toContain("Something in the brief is missing");
  });

  it.each([[501, UNAVAILABLE], [409, "This JIG was changed in another tab. Reload the page to see it."], [429, "That's a lot of requests in a short time. Please try again in a little while."]])("a %d is said", async (status, text) => {
    server.on(BUILD, { status, body: {} });
    complete();
    await startBuild(state);
    expect(said()).toEqual([`Ai: ${text}`]);
    expect(lastWidget()).toEqual(status === 409 ? undefined : { kind: "ReadyChips" });
  });
});
