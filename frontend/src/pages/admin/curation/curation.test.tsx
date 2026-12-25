import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { goToUrl } from "../../../lib/routes";
import { get, mount, stubBrowser } from "../../../ui/overlay/testing";
import { CourseCurationPage } from "../course-curation/course-curation";
import { JigCurationPage } from "../jig-curation/jig-curation";
import { PlaylistCurationPage } from "../playlist-curation/playlist-curation";
import { ResourceCurationPage } from "../resource-curation/resource-curation";
import { Answer, buttonOf, choose, cleanUp, press, settle, startServer, takeSent, type FakeServer } from "../users/testing";
import { makeCourse, makeJig, makePlaylist, makeResource, METADATA, uuid } from "./testing";

const build = vi.hoisted((): { panicMode: "overlay" | "trap" } => ({ panicMode: "overlay" }));
vi.mock("../../../lib/env", async (original) => {
  const env = await original<typeof import("../../../lib/env")>();
  return Object.defineProperty({ ...env }, "PANIC_MODE", { enumerable: true, get: () => build.panicMode });
});

const BROWSE = "GET /v1/jig/browse";
const META = "GET /v1/metadata";
const JIG = `/v1/jig/${uuid(1)}`;

let server: FakeServer;
const lines = (): Element[] => [...document.querySelectorAll('[data-component="TableLine"]')];
const cells = (line: number): string[] => [...(lines()[line]?.children ?? [])].map((cell) => cell.textContent.trim());
const cell = (line: number, header: string): Element => {
  const at = cells(0).indexOf(header);
  const found = lines()[line]?.children[at];
  if (at === -1 || found === undefined) throw new Error(`no cell ${header}`);
  return found;
};
const hasCrashed = (): boolean => document.querySelector("panic-message") !== null;
const titled = (title: string, root: ParentNode = document): HTMLElement => get(`[title="${title}"]`, HTMLElement, root);
const names = (): string[] => lines().slice(1).map((line) => line.children[1]?.textContent ?? "");
/** The requests, without their bodies. */
const calls = (): string[] => takeSent(server).map((sent) => sent.split(" ").slice(0, 2).join(" "));
const bodies = (): unknown[] => takeSent(server).map((sent) => JSON.parse(sent.split(" ").slice(2).join(" ") || "null"));
const search = async (text: string): Promise<void> => {
  const input = get('input[type="search"]', HTMLInputElement);
  input.value = text;
  input.dispatchEvent(new InputEvent("input", { bubbles: true }));
  input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  input.closest("form")?.requestSubmit();
  await settle();
};

const openJigs = async (): Promise<void> => {
  mount(() => <JigCurationPage route="Table" />);
  await settle();
  takeSent(server);
};
const answerSaves = (): void => {
  server.answers[`PATCH ${JIG}`] = null;
  server.answers[`PATCH ${JIG}/admin`] = null;
  server.answers[`PUT ${JIG}/draft/publish`] = null;
};

beforeEach(() => {
  build.panicMode = "overlay";
  stubBrowser();
  goToUrl("/admin/jig-curation");
  server = startServer();
  server.answers = { [META]: METADATA, "GET /v1/category": { categories: [] }, [BROWSE]: { jigs: [makeJig(1, "Alpha"), makeJig(2, "Beta")], pages: 3, totalJigCount: 50 } };
});
afterEach(() => {
  cleanUp();
  vi.unstubAllGlobals();
});

it("lists the live JIGs with their metadata; an unknown id is a dash (PB-Q-admin-curation-32)", async () => {
  mount(() => <JigCurationPage route="Table" />);
  await settle();
  expect(server.sent.map((sent) => decodeURIComponent(sent))).toEqual([`${BROWSE}?page=0&draftOrLive=live&orderBy=publishedAt`, META]);
  expect(names()).toEqual(["Alpha", "Beta"]);
  expect(["Author", "Created", "Last published", "Language"].map((header) => cell(1, header).textContent)).toEqual(["Teacher", "May  1, 2024", "May  1, 2024", "English"]);
  expect([...cell(1, "Age Ranges").children].map((age) => age.textContent)).toEqual(["Kindergarten", "-"]);
});

it("crashes when a list cannot be loaded (PB-Q-admin-curation-08)", async () => {
  server.answers[BROWSE] = new Answer(500, {});
  mount(() => <JigCurationPage route="Table" />);
  await settle();
  expect(hasCrashed()).toBe(true);
});

it("goes from page to page, and stops at the first and the last", async () => {
  await openJigs();
  const disabled = (title: string): boolean => get("button", HTMLButtonElement, titled(title)).disabled;
  expect([disabled("Previous"), disabled("Next")]).toEqual([true, false]);
  await press(titled("Next"));
  await press(titled("Next"));
  expect(takeSent(server).map((sent) => new URLSearchParams(sent.split("?")[1]).get("page"))).toEqual(["1", "2"]);
  expect([disabled("Previous"), disabled("Next")]).toEqual([false, true]);
});

it("searches from the first page without an order, also for another order (PB-Q-admin-curation-16)", async () => {
  await openJigs();
  await press(titled("Next"));
  takeSent(server);
  server.answers["GET /v1/jig"] = { jigs: [makeJig(3, "Gamma")], pages: 1, totalJigCount: 1 };
  await search("gam");
  expect(server.sent[0]).toMatch(/^GET \/v1\/jig\?/);
  expect(Object.fromEntries(new URLSearchParams(server.sent[0]?.split("?")[1]))).toEqual({ q: "gam", page: "0" });
  expect(names()).toEqual(["Gamma"]);
  await search("");
  expect(names()).toEqual(["Alpha", "Beta"]);
});

it("saves a signature alone, and the eye with a publish after both saves", async () => {
  await openJigs();
  answerSaves();
  await press(get("input", HTMLInputElement, titled("Requires signature")));
  const signature = takeSent(server);
  expect(signature).toHaveLength(1);
  expect(signature[0]).toMatch(new RegExp(`^PATCH ${JIG}/admin .*"requiresSignature":true`));
  await press(titled("Visible"));
  expect(calls()).toEqual([`PATCH ${JIG}`, `PATCH ${JIG}/admin`, `PUT ${JIG}/draft/publish`]);
  expect(titled("Blocked").style.color).toBe("red");
});

it("rates and changes the privacy, each with a publish", async () => {
  await openJigs();
  answerSaves();
  await press(cell(1, "Rating").querySelectorAll('[data-component="FaIcon"]')[1]);
  expect(bodies()[1]).toMatchObject({ rating: "two" });
  await choose(get("select", HTMLSelectElement, cell(1, "Privacy")), "Unlisted");
  expect(bodies()[0]).toMatchObject({ privacyLevel: "unlisted" });
});

it("crashes when a save fails (PB-Q-admin-curation-09)", async () => {
  await openJigs();
  await press(titled("Visible"));
  expect(hasCrashed()).toBe(true);
});

it("opens a listed JIG without a request, saves its fields only with the button, and goes back", async () => {
  await openJigs();
  await press(cell(1, "Jig Name"));
  expect(window.location.pathname).toBe(`/admin/jig-curation/${uuid(1)}`);
  const input = get('[data-component="CurationDetails"] input', HTMLInputElement);
  expect(input.value).toBe("Alpha");
  input.value = "Alef";
  input.dispatchEvent(new InputEvent("input", { bubbles: true }));
  await settle();
  expect(server.sent).toEqual([]);
  answerSaves();
  await press(buttonOf("Save and republish"));
  expect(bodies()[0]).toMatchObject({ displayName: "Alef" });
  await press(buttonOf("Back"));
  expect([window.location.pathname, names()]).toEqual(["/admin/jig-curation", ["Alef", "Beta"]]);
});

it("turns an age around with each choice, and names the chosen ones that it knows", async () => {
  await openJigs();
  await press(cell(1, "Jig Name"));
  const option = (name: string): Element | undefined => [...document.querySelectorAll('[data-component="InputSelectOption"]')].find((each) => each.textContent.trim() === name)?.querySelector('[role="option"]') ?? undefined;
  answerSaves();
  await press(option("Grade 1"));
  await press(option("Kindergarten"));
  await press(buttonOf("Save and republish"));
  expect(bodies()[0]).toMatchObject({ ageRanges: [uuid(79), uuid(72)] });
});

it("loads the draft of a JIG that is not in the list", async () => {
  server.answers[`GET ${JIG}/draft`] = makeJig(1, "Draft Alpha");
  mount(() => <JigCurationPage route={{ Jig: uuid(1) }} />);
  await settle();
  expect(calls()).toContain(`GET ${JIG}/draft`);
  expect(get('[data-component="CurationDetails"] input', HTMLInputElement).value).toBe("Draft Alpha");
});

it("lists playlists without an order; a search that finds nothing crashes the local build, others offer Next (PB-Q-admin-curation-18, -20)", async () => {
  server.answers["GET /v1/playlist/browse"] = { playlists: [makePlaylist(11, "Songs")], pages: 1, totalPlaylistCount: 1 };
  mount(() => <PlaylistCurationPage route="Table" />);
  await settle();
  expect(names()).toEqual(["Songs"]);
  expect(document.querySelector('[data-component="TablePagination"], [data-component="TableOrderBy"]')).toBeNull();
  server.answers["GET /v1/playlist"] = { playlists: [], pages: 0, totalPlaylistCount: 0 };
  build.panicMode = "trap";
  await search("none");
  expect([names(), get("button", HTMLButtonElement, titled("Next")).disabled, hasCrashed()]).toEqual([[], false, false]);
  await search("");
  build.panicMode = "overlay";
  await search("none");
  expect(hasCrashed()).toBe(true);
});

it("rates a resource without a publish, and offers Private (PB-Q-admin-curation-21, -22)", async () => {
  server.answers["GET /v1/resource/browse"] = { resources: [makeResource(21, "Plan", ["https://example.test/plan"])], pages: 1, totalResourceCount: 1 };
  server.answers[`PATCH /v1/resource/${uuid(21)}/admin`] = null;
  mount(() => <ResourceCurationPage route="Table" />);
  await settle();
  takeSent(server);
  await press(cell(1, "Rating").querySelector('[data-component="FaIcon"]'));
  expect(calls()).toEqual([`PATCH /v1/resource/${uuid(21)}/admin`]);
  expect([...cell(1, "Privacy").querySelectorAll("option")].map((option) => option.textContent)).toEqual(["Public", "Unlisted", "Private"]);
});

it("lists courses, whose names lead to nothing but TODO", async () => {
  server.answers["GET /v1/course/browse"] = { courses: [makeCourse(31, "Hebrew 1")], pages: 1, totalCourseCount: 1 };
  mount(() => <CourseCurationPage route="Table" />);
  await settle();
  expect(cells(1).slice(1)).toEqual(["Hebrew 1", "", "", "", "PublicUnlisted", "May  1, 2024", "English"]);
  await press(cell(1, "Course Name"));
  expect([window.location.pathname, document.body.textContent]).toEqual([`/admin/course-curation/${uuid(31)}`, expect.stringContaining("TODO")]);
});
