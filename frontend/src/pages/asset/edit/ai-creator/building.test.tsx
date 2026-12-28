// The card of a build, with a controlled clock: the calls, the pause between equal answers, what it tells its panel, and giving
// the build up.
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fixtures } from "../../../../contract/index";
import { byText, click, component, mount, stubBrowser, unmountAll } from "../../../../ui/overlay/testing";
import { stubServer, type Server } from "../edit/testing";
import { cancelBuild, createBuilding, jigOfBuild, type BuildingState } from "./building";
import { BuildingView } from "./building-view";
import { DEBUG_JOB_ID } from "./debug";
import { loadJobSummary, saveJobSummary } from "./session";
import { buildStatus, FULL_BRIEF, JIG, JOB, signIn } from "./testing";

const page = vi.hoisted(() => ({ redirected: new Array<unknown>() }));
vi.mock("../../../../lib/routes", async (original) => ({
  ...(await original<typeof import("../../../../lib/routes")>()),
  redirect: (route: unknown) => page.redirected.push(route),
}));

const STATUS = `GET /v1/ai-creator/build/${JOB}`;
const ADVANCE = `POST /v1/ai-creator/build/${JOB}/advance`;
const PROFILE = "GET /v1/user/me/profile";
const SUMMARY = { topic: "Chanukah", age: "Ages 1", count: 20, from_lesson: true, activities: 2, brief: FULL_BRIEF };
const NOTE = "The 10 questions are saved in My JIGs as a draft, so nothing is lost if you leave.";

let server: Server;
let state: BuildingState;
beforeEach(async () => {
  for (const list of Object.values(page)) list.length = 0;
  sessionStorage.clear();
  stubBrowser();
  server = stubServer();
  server.on(PROFILE, { body: fixtures.r2UserProfileListsFull });
  await signIn();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});
afterEach(() => {
  unmountAll();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Lets the clock run; the requests answer within it. */
async function pass(milliseconds = 0): Promise<void> {
  await vi.advanceTimersByTimeAsync(milliseconds);
  // The body of an answer is read outside the fake clock.
  for (let turn = 0; turn < 40; turn += 1) await new Promise((resolve) => setImmediate(resolve));
  flush();
}

async function open(jobId = JOB): Promise<void> {
  state = createBuilding(jobId);
  mount(() => <BuildingView state={state} />);
  await pass();
}

/** Answers of "advance", one after the other; the last one stays. */
function advances(...answers: Parameters<typeof buildStatus>[0][]): void {
  server.on(ADVANCE, () => ({ body: buildStatus(answers.length > 1 ? answers.shift() : answers[0]) }));
}

const count = (request: string): number => server.sent.filter((sent) => sent === request).length;
const all = (name: string): string[] => [...document.querySelectorAll(`[data-testid="aiBoundary.${name}"]`)].map(({ textContent }) => textContent);

it("reads the status first and then goes on, with a pause of two seconds only after an equal answer", async () => {
  saveJobSummary(JOB, SUMMARY);
  server.on(STATUS, { body: buildStatus({ step: 1, questions_written: 0, pages: 4 }) });
  advances({ questions_written: 10 }, { questions_written: 20 });
  await open();
  expect(server.sent.slice(0, 2)).toEqual([STATUS, ADVANCE]);
  // 10, 20, then 20 again.
  expect(count(ADVANCE)).toBe(3);
  await pass(1999);
  expect(count(ADVANCE)).toBe(3);
  await pass(1);
  expect(count(ADVANCE)).toBe(4);
});

it("shows how far the build is", async () => {
  saveJobSummary(JOB, SUMMARY);
  server.on(STATUS, { body: buildStatus({ pages: 4, latest: [{ n: 10, question: "Who?", answer: "Me" }] }) });
  server.hold(ADVANCE, {});
  await open();
  expect(document.body.textContent).toContain("ASSESS & REVIEW · CHANUKAH · AGES 1");
  expect(all("buildingHeading")).toEqual(["Building your JIG…"]);
  expect(all("buildingText")).toEqual(["About a minute for 20 questions, written from your lesson. You can leave — it will be in My JIGs."]);
  expect(all("buildingStep")).toEqual([
    "✓Read your lesson4 pages",
    "Write the question bank10 of 20",
    "Check every answer is correct and clear",
    "Make what each activity needs",
    "Build the JIG with a cover and 2 activities",
  ]);
  expect(all("buildingLatest")).toEqual(["10 · Who? · Me"]);
  expect(document.querySelector<HTMLElement>('[style*="width"]')?.style.width).toBe("35%");
  expect(all("buildingButton")).toEqual([]);
});

it("without a summary it counts nothing before the first answer, and one is written in the singular", async () => {
  const release = server.hold(STATUS, { body: buildStatus({ pages: 1, activities: 1 }) });
  server.hold(ADVANCE, {});
  await open();
  expect(all("buildingText")).toEqual(["About a minute. You can leave — it will be in My JIGs."]);
  expect(all("buildingStep").at(-1)).toBe("Build the JIG");
  release();
  await pass();
  expect(all("buildingStep")[0]).toBe("✓Read your lesson1 page");
  expect(all("buildingStep").at(-1)).toBe("Build the JIG with a cover and 1 activity");
});

it("a finished build reads the user, drops the summary and tells the panel", async () => {
  saveJobSummary(JOB, SUMMARY);
  server.on(STATUS, { body: buildStatus() });
  advances({ done: true, step: 5 });
  await open();
  expect(server.sent).toEqual([STATUS, ADVANCE, PROFILE]);
  expect(loadJobSummary(JOB)).toBeUndefined();
  expect([state.event.get(), state.busy.get()]).toEqual(["done", false]);
});

it("questions that wait for the teacher end the calls and keep the summary", async () => {
  saveJobSummary(JOB, SUMMARY);
  server.on(STATUS, { body: buildStatus() });
  advances({ step: 4, awaiting_review: true });
  await open();
  await pass(5000);
  expect(server.sent).toEqual([STATUS, ADVANCE]);
  expect([state.event.get(), state.busy.get()]).toEqual(["review", false]);
  expect(loadJobSummary(JOB)).toEqual(SUMMARY);
});

it("a card that is gone makes no more calls, and its last answer changes nothing", async () => {
  server.on(STATUS, { body: buildStatus() });
  const release = server.hold(ADVANCE, { body: buildStatus({ done: true }) });
  await open();
  unmountAll();
  release();
  await pass(5000);
  expect(server.sent).toEqual([STATUS, ADVANCE]);
  expect([state.event.get(), state.busy.get()]).toEqual([null, false]);
});

it("a stopped build waits; Finish the rest goes on", async () => {
  server.on(STATUS, { body: buildStatus({ error: { code: "upstream", saved_count: 10 } }) });
  await open();
  expect(count(ADVANCE)).toBe(0);
  expect(all("buildingHeading")).toEqual(["Building stopped"]);
  expect(all("buildingText")).toEqual(["Something went wrong while building, so I've saved what's done: 10 of 20 questions."]);
  expect(all("buildingStep")[1]).toBe("!Write the question bankstopped at 10 of 20");
  expect(all("buildingNote")).toEqual([NOTE]);
  expect(component("AiCreatorBuilding").hasAttribute("data-error")).toBe(true);
  const release = server.hold(ADVANCE, { body: buildStatus({ error: { code: "gave_up", saved_count: 10 } }) });
  click(byText("Finish the rest"));
  expect(all("buildingHeading")).toEqual(["Building your JIG…"]);
  expect(all("buildingButton")).toEqual([]);
  release();
  await pass();
  // It gave up: only a new start is left.
  expect(all("buildingButton")).toEqual(["Start again"]);
});

it("Start again tells the panel", async () => {
  server.on(STATUS, { body: buildStatus({ error: { code: "upstream", saved_count: 10 } }) });
  await open();
  click(byText("Start again"));
  expect(state.event.get()).toBe("start-again");
});

it.each([[204, true], [404, true], [409, false], [500, false]])("giving a build up: a %d counts as %s", async (status, isGivenUp) => {
  server.on(`DELETE /v1/ai-creator/build/${JOB}`, { status, body: {} });
  saveJobSummary(JOB, SUMMARY);
  state = createBuilding(JOB);
  state.event.set("start-again");
  const cancelled = cancelBuild(state);
  expect(state.busy.get()).toBe(true);
  expect(await cancelled).toBe(isGivenUp);
  expect(loadJobSummary(JOB) === undefined).toBe(isGivenUp);
  expect([state.busy.get(), state.event.get()]).toEqual([false, null]);
});

it("the JIG of a build, and none for a build that is not there", async () => {
  server.on(STATUS, { body: buildStatus() });
  expect(await jigOfBuild(JOB)).toBe(JIG);
  server.on(STATUS, { status: 404, body: {} });
  expect(await jigOfBuild(JOB)).toBeUndefined();
});

it.each([500, 501])("a %d of a call stops the build", async (status) => {
  server.on(STATUS, { body: buildStatus() });
  server.on(ADVANCE, { status, body: {} });
  await open();
  expect(all("buildingHeading")).toEqual(["Building stopped"]);
  expect(all("buildingNote")).toEqual([NOTE]);
  expect(all("buildingButton")).toEqual(["Finish the rest", "Start again"]);
});

it("a build that is not there has stopped for good", async () => {
  server.on("GET /v1/ai-creator", { status: 404, body: {} });
  await open();
  expect(server.sent).toEqual([STATUS]);
  expect(all("buildingHeading")).toEqual(["Building stopped"]);
  expect(all("buildingText")).toEqual(["Something went wrong while building."]);
  expect(all("buildingButton")).toEqual(["Start again"]);
});

it("a 401 leaves for the sign-in", async () => {
  server.on(STATUS, { status: 401, body: {} });
  await open();
  expect(page.redirected).toEqual([{ User: "NoAuth" }]);
  expect(count(ADVANCE)).toBe(0);
});

it("the debug build stops once at the check, then ends with its card, without a request", async () => {
  saveJobSummary(DEBUG_JOB_ID, SUMMARY);
  await open(DEBUG_JOB_ID);
  expect(all("buildingStep")[1]).toBe("Write the question bank");
  // The status, two batches of ten questions and the check, 600 ms each.
  await pass(600 * 4);
  expect(all("buildingStep")[2]).toBe("!Check every answer is correct and clearstopped at 20 of 20");
  expect(all("buildingLatest")).toHaveLength(5);
  click(byText("Finish the rest"));
  await pass(600 * 4);
  expect(server.sent).toEqual([]);
  expect(state.status.get()?.done).toBe(true);
  expect(state.event.get()).toBeNull();
  expect(await cancelBuild(state)).toBe(true);
});
