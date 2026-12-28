// The AI Creator's panel in the whole JIG editor: the way from the first answer to the finished JIG, a build that is resumed,
// starting again, and the page without a JIG.
import { render, type JSX } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fixtures, type JigEditRoute, type LiteModule } from "../../../../../contract/index";
import { OverlayContainer } from "../../../../../ui/overlay-container/overlay-container";
import { byText, stubBrowser } from "../../../../../ui/overlay/testing";
import { loadJobSummary, saveBrief, saveJobSummary } from "../../ai-creator/session";
import { createChatForJig, forgetChat } from "../../ai-creator/state";
import { answer, answerLists, buildStatus, CHAT, FULL_BRIEF, JOB, signIn, turns } from "../../ai-creator/testing";
import { AssetEdit } from "../asset-edit";
import { JIG, jigResponse, module, questionBank, settle, stubServer, uuid, type Server } from "../testing";
import { OldBuildLink } from "./old-build-link";
import { StartPage } from "./start-page";

const page = vi.hoisted(() => ({ went: new Array<unknown>(), replaced: new Array<unknown>() }));
vi.mock("../../../../../lib/routes", async (original) => ({
  ...(await original<typeof import("../../../../../lib/routes")>()),
  goTo: (route: unknown) => page.went.push(route),
  replaceWith: (route: unknown) => page.replaced.push(route),
}));

const DRAFT = `GET /v1/jig/${JIG}/draft`;
const BANK = `GET /v1/jig/${JIG}/question-bank/draft`;
const BUILD = "POST /v1/ai-creator/build";
const STATUS = `GET /v1/ai-creator/build/${JOB}`;
const ADVANCE = `POST /v1/ai-creator/build/${JOB}/advance`;
const APPROVE = `POST /v1/ai-creator/build/${JOB}/approve`;
const CANCEL = `DELETE /v1/ai-creator/build/${JOB}`;
const SUMMARY = { topic: "Chanukah", age: "", count: 20, from_lesson: false, activities: 2, brief: FULL_BRIEF };
const ASSESS_REVIEW = { assessReview: { reshuffle_every_play: true, topic: "Chanukah" } };
const MODULES = [module(1, "Cover"), module(2, "Memory")];

let server: Server;
let dispose = (): void => undefined;
beforeEach(async () => {
  for (const list of Object.values(page)) list.length = 0;
  sessionStorage.clear();
  localStorage.setItem("onboarding", "hidden");
  forgetChat();
  stubBrowser();
  Element.prototype.scrollIntoView = () => undefined;
  server = stubServer();
  answerLists(server);
  server.on("GET /v1/user/me/profile", { body: fixtures.r2UserProfileListsFull });
  server.on(BANK, { status: 404, body: {} });
  await signIn();
});
afterEach(async () => {
  dispose();
  document.body.innerHTML = "";
  localStorage.clear();
  await settle();
  vi.unstubAllGlobals();
});

async function mount(content: () => JSX.Element): Promise<void> {
  dispose = render(
    () => (
      <>
        {content()}
        <OverlayContainer />
      </>
    ),
    document.body.appendChild(document.createElement("div")),
  );
  await settle();
}
async function open(route: JigEditRoute, modules: LiteModule[] = [], data: Parameters<typeof jigResponse>[1] = {}): Promise<void> {
  server.on(DRAFT, { body: jigResponse(modules, data) });
  await mount(() => <AssetEdit assetId={{ JigId: JIG }} route={{ Jig: [JIG, route] }} />);
}
/** The draft has a build that is not finished, of which nothing is in the session storage. */
function unfinished(): void {
  server.on(BANK, { body: { ...questionBank([], ["CardQuiz", "Matching"]), unfinished_job: JOB } });
}
async function press(text: string): Promise<void> {
  byText(text).click();
  flush();
  await settle();
}
/** The picker's button, whose text stands beside its icon. */
async function openAiCreator(): Promise<void> {
  document.querySelector<HTMLElement>('[data-component="AiCreatorEditorButton"] button')?.click();
  flush();
  await settle();
}
const has = (component: string): boolean => document.querySelector(`[data-component="${component}"]`) !== null;
const text = (): string => document.body.textContent;
const count = (request: string): number => server.sent.filter((sent) => sent === request).length;

it("an empty JIG offers the AI Creator, which can be left and come back to with its chat", async () => {
  await open("Landing");
  await openAiCreator();
  expect(window.location.pathname).toBe(`/asset/edit/jig/${JIG}/ai-creator`);
  expect(text()).toContain("Hi Dana!");
  server.on(CHAT, { body: answer({ jig_type: "assess_review" }) });
  await press("Assess & Review");
  await press("Build it myself");
  expect(window.location.pathname).toBe(`/asset/edit/jig/${JIG}`);
  expect(has("AiCreatorChat")).toBe(false);
  await openAiCreator();
  expect(document.querySelectorAll('[data-testid="aiBoundary.bubble"]').length).toBeGreaterThan(2);
  expect(turns(server)).toHaveLength(1);
});

it("a JIG with modules offers no AI Creator, and its address leads to the picker", async () => {
  await open("Landing", MODULES);
  expect(has("AiCreatorEditorButton")).toBe(false);
  dispose();
  await open("AiCreator", MODULES);
  expect(page.replaced).toEqual([{ Asset: { Edit: { Jig: [JIG, "Landing"] } } }]);
});

it("from the plan to the finished JIG: the questions, their check, the modules in the sidebar", async () => {
  const chat = createChatForJig(JIG);
  chat.hasGreeted = true;
  chat.brief.set(FULL_BRIEF);
  chat.missing.set([]);
  await open("AiCreator");
  server.on(BUILD, { body: { jig_id: JIG, job_id: JOB } });
  server.on(STATUS, { body: buildStatus() });
  server.on(ADVANCE, { body: buildStatus({ awaiting_review: true }) });
  unfinished();
  await press("Write 20 questions");
  expect(text()).toContain("Check your questions");
  expect(text()).toContain("How many nights is Chanukah?");
  server.on(APPROVE, { body: buildStatus() });
  server.on(ADVANCE, { body: buildStatus({ done: true }) });
  server.on(DRAFT, { body: jigResponse(MODULES, ASSESS_REVIEW) });
  server.on(BANK, { body: questionBank(["CardQuiz"]) });
  await press("Create modules");
  expect(text()).toContain("Your JIG is ready!");
  expect(server.sent.filter((sent) => sent.startsWith("SCREENSHOT"))).toHaveLength(2);
  expect(document.querySelectorAll('[data-testid="jigEditor.spot"]').length).toBeGreaterThan(1);
  expect(document.querySelector<HTMLElement>('[data-component="AssessReviewLinks"]')?.style.display).toBe("");
  expect(loadJobSummary(JOB)).toBeUndefined();
  await press("Add more activities");
  expect(document.querySelectorAll('[data-testid="jigEditor.moduleOption"]')).toHaveLength(18);
});

it("an unfinished build opens over any page of the editor and hides the links of the bank", async () => {
  unfinished();
  server.on(STATUS, { body: buildStatus() });
  server.hold(ADVANCE, {});
  await open("Landing", [], ASSESS_REVIEW);
  expect(text()).toContain("Building your JIG…");
  expect(document.querySelector<HTMLElement>('[data-component="AssessReviewLinks"]')?.style.display).toBe("none");
  expect(document.querySelectorAll('[data-testid="jigEditor.moduleOption"]')).toHaveLength(0);
});

it("Start again gives the build up and goes on with the brief of the bank when this browser has none", async () => {
  unfinished();
  server.on(STATUS, { body: buildStatus({ error: { code: "upstream", saved_count: 10 } }) });
  await open("Landing", [], ASSESS_REVIEW);
  await press("Start again");
  expect(count(CANCEL)).toBe(1);
  expect(text()).toContain("The AI Creator isn't available right now.");
  expect(text()).toContain("Building stopped");
  server.on(CANCEL, { status: 204 });
  server.on(DRAFT, { body: jigResponse([]) });
  server.on(CHAT, { body: answer(FULL_BRIEF, { step: "Ready" }) });
  await press("Start again");
  expect(turns(server)[0]?.brief).toMatchObject({ topic: "Chanukah", activities: ["CardQuiz", "Matching"] });
  expect(text()).toContain("Ready to build?");
  // The page under the panel was the picker.
  expect(window.location.pathname).toBe(`/asset/edit/jig/${JIG}/ai-creator`);
  expect(has("AssessReviewLinks")).toBe(false);
});

it("Back to the brief deletes the questions; a refusal is said", async () => {
  unfinished();
  saveJobSummary(JOB, SUMMARY);
  server.on(STATUS, { body: buildStatus() });
  server.on(ADVANCE, { body: buildStatus({ awaiting_review: true }) });
  await open("AiCreator");
  await press("Back to the brief");
  await press("Go back");
  expect(text()).toContain("The AI Creator isn't available right now. Please try again later.");
  server.on(CANCEL, { status: 404, body: {} });
  server.on(CHAT, { body: answer(FULL_BRIEF, { step: "Ready" }) });
  await press("Back to the brief");
  await press("Go back");
  expect(turns(server)[0]?.brief).toEqual(FULL_BRIEF);
  expect(has("AiCreatorChat")).toBe(true);
});

it("a page that is loaded again goes on with the brief", async () => {
  saveBrief(JIG, { ...FULL_BRIEF, activities: [] });
  server.on(CHAT, { body: answer({ ...FULL_BRIEF, activities: [] }, { step: "Activities" }) });
  await open("AiCreator");
  expect(turns(server)[0]?.brief.topic).toBe("Chanukah");
  expect(text()).toContain("Which activities should the questions go into?");
  expect(text()).not.toContain("Hi Dana!");
});

it("while a build starts the panel cannot be left; when it is refused, it can", async () => {
  const chat = createChatForJig(JIG);
  chat.hasGreeted = true;
  chat.brief.set(FULL_BRIEF);
  chat.missing.set([]);
  await open("AiCreator");
  const release = server.hold(BUILD, { status: 501, body: {} });
  await press("Write 20 questions");
  document.querySelector<HTMLElement>('[data-testid="jigEditor.spot"]')?.click();
  await settle();
  expect(has("AiCreatorChat")).toBe(true);
  release();
  await settle();
  expect(text()).toContain("The AI Creator isn't available right now.");
  await press("Build it myself");
  expect(has("AiCreatorChat")).toBe(false);
});

it("a build in another JIG, from an older API, opens the editor of that one", async () => {
  const chat = createChatForJig(JIG);
  await open("AiCreator");
  chat.started.set({ jigId: uuid(9), jobId: JOB });
  await settle();
  expect(page.went).toEqual([{ Asset: { Edit: { Jig: [uuid(9), "AiCreator"] } } }]);
});

it("the page without a JIG: a sidebar that is only a picture, and no request for a JIG before an answer", async () => {
  await mount(() => <StartPage debug={false} />);
  expect(document.querySelector("[inert]")?.querySelector('[data-component="EditSidebar"]')).not.toBeNull();
  expect(server.sent).toEqual(["GET /v1/metadata", "GET /v1/ai-creator/suggestions"]);
});

const CREATE = "POST /v1/jig";
const ADD = "POST /v1/module/draft";
const LANDING = [{ Asset: { Edit: { Jig: [JIG, "Landing"] } } }];
const MODES = ["Explore", "BuildTheSound", "SayItFast", "WordBuilder", "LetterBalloons", "WordBalloons", "PictureBalloons"];
const bodiesOf = (request: string): unknown[] => server.bodies.filter((_, at) => server.sent[at] === request);

it("Build it myself on the page without a JIG creates one and opens its picker; a second click makes no other", async () => {
  await mount(() => <StartPage debug={false} />);
  const release = server.hold(CREATE, { body: { id: JIG } });
  await press("Build it myself");
  await press("Build it myself");
  release();
  await settle();
  expect(count(CREATE)).toBe(1);
  expect(count(ADD)).toBe(0);
  expect(page.replaced).toEqual(LANDING);
});

it("Build it myself at the limit of JIGs says so and stays", async () => {
  await mount(() => <StartPage debug={false} />);
  server.on(CREATE, { status: 402, body: {} });
  await press("Build it myself");
  expect(text()).toContain("Upgrade to Pro");
  expect(page.replaced).toEqual([]);
  expect(document.querySelectorAll('[data-testid="aiBoundary.alefBetCard"]')).toHaveLength(1);
});

it("Alef-Bet Wheel makes a JIG with the seven activities of the wheel, in order", async () => {
  await mount(() => <StartPage debug={false} />);
  server.on(CREATE, { body: { id: JIG } });
  server.on(ADD, { body: module(1, "AlefBetWheel") });
  await press("Alef-Bet Wheel");
  expect(bodiesOf(CREATE)).toEqual([expect.objectContaining({ displayName: "Alef-Bet Wheel" })]);
  expect(bodiesOf(ADD)).toEqual(MODES.map((mode) => ({ jigId: JIG, body: { alefBetWheel: { content: expect.objectContaining({ mode }) } } })));
  expect(count(CHAT)).toBe(0);
  expect(server.sent.filter((sent) => sent.startsWith("SCREENSHOT"))).toHaveLength(7);
  expect(page.replaced).toEqual(LANDING);
});

it("Shoresh Wheel makes a JIG with the three activities of the Shoresh Wheel, in order", async () => {
  await mount(() => <StartPage debug={false} />);
  server.on(CREATE, { body: { id: JIG } });
  server.on(ADD, { body: module(1, "ShoreshWheel") });
  await press("Shoresh Wheel");
  expect(bodiesOf(CREATE)).toEqual([expect.objectContaining({ displayName: "Shoresh Wheel" })]);
  const modes = ["ExploreVerbs", "BuildTheShoresh", "MakeTheVerb"];
  expect(bodiesOf(ADD)).toEqual(modes.map((mode) => ({ jigId: JIG, body: { shoreshWheel: { content: expect.objectContaining({ mode }) } } })));
  expect(page.replaced).toEqual(LANDING);
});

it("an activity that cannot be made leaves no half JIG behind, and the card can be picked again", async () => {
  await mount(() => <StartPage debug={false} />);
  server.on(CREATE, { body: { id: JIG } });
  server.on(ADD, { status: 500, body: {} });
  server.on(`DELETE /v1/jig/${JIG}`, { status: 204, body: {} });
  await press("Alef-Bet Wheel");
  expect(text()).toContain("the JIG wasn't made");
  expect(count(`DELETE /v1/jig/${JIG}`)).toBe(1);
  expect(page.replaced).toEqual([]);
  expect(document.querySelectorAll('[data-testid="aiBoundary.alefBetCard"]')).toHaveLength(1);
});

it("in the editor of an empty JIG, the seven activities go into that JIG", async () => {
  await open("AiCreator");
  server.on(ADD, { body: module(1, "AlefBetWheel") });
  server.on(DRAFT, { body: jigResponse(MODES.map((_, at) => module(at + 1, "AlefBetWheel"))) });
  await press("Alef-Bet Wheel");
  expect([count(CREATE), count(ADD)]).toEqual([0, 7]);
  expect(window.location.pathname).toBe(`/asset/edit/jig/${JIG}`);
  expect(has("AiCreatorChat")).toBe(false);
  // The seven, and the one to add to.
  expect(document.querySelectorAll('[data-testid="jigEditor.spot"]')).toHaveLength(8);
});

it.each([
  [200, { Edit: { Jig: [uuid(701), "AiCreator"] } }],
  [404, "JigGallery"],
])("an old link to a build: %d", async (status, asset) => {
  server.on(STATUS, { status, body: status === 200 ? buildStatus() : {} });
  await mount(() => <OldBuildLink jobId={JOB} />);
  expect(page.replaced).toEqual([{ Asset: asset }]);
});
