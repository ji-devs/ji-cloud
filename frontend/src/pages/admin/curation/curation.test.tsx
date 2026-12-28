import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { AdminRoute } from "../../../contract/index";
import { goToUrl, routeFromUrl } from "../../../lib/routes";
import { OverlayContainer } from "../../../ui/overlay-container/overlay-container";
import { get, mount, stubBrowser } from "../../../ui/overlay/testing";
import { CourseCurationPage } from "../course-curation/course-curation";
import { JigCurationPage } from "../jig-curation/jig-curation";
import { PlaylistCurationPage } from "../playlist-curation/playlist-curation";
import { ResourceCurationPage } from "../resource-curation/resource-curation";
import { Answer, buttonOf, choose, cleanUp, press, settle, startServer, takeSent, toastTexts, type FakeServer } from "../users/testing";
import { formatDay } from "../day";
import { createGuardedUrl, hasUnsaved } from "../unsaved";
import { makeCourse, makeJig, makePlaylist, makeResource, METADATA, uuid } from "./testing";

const BROWSE = "GET /v1/jig/browse";
const META = "GET /v1/metadata";
const CATEGORIES = "GET /v1/category";
const CATEGORY = { user_scopes: [], created_at: "", updated_at: null };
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

/** The page at the address, as the router gives it. */
function Jigs() {
  const url = createGuardedUrl();
  const route = (): AdminRoute => {
    const shown = routeFromUrl(url());
    return typeof shown === "object" && "Admin" in shown ? shown.Admin : "Landing";
  };
  const jigs = () => {
    const shown = route();
    return typeof shown === "object" && "JigCuration" in shown ? shown.JigCuration : "Table";
  };
  return <JigCurationPage route={jigs()} />;
}

const openJigs = async (): Promise<void> => {
  mount(() => <Jigs />);
  await settle();
  takeSent(server);
};
const answerSaves = (): void => {
  server.answers[`PATCH ${JIG}`] = null;
  server.answers[`PATCH ${JIG}/admin`] = null;
  server.answers[`PUT ${JIG}/draft/publish`] = null;
  server.answers[`GET ${JIG}/draft`] = makeJig(1, "Alpha (draft)");
};

beforeEach(() => {
  stubBrowser();
  goToUrl("/admin/jig-curation");
  server = startServer();
  server.answers = { [META]: METADATA, [CATEGORIES]: { categories: [{ id: "h", name: "Holidays", children: [{ id: "c", name: "Chanukah", ...CATEGORY }], ...CATEGORY }] }, [BROWSE]: { jigs: [makeJig(1, "Alpha"), makeJig(2, "Beta")], pages: 3, totalJigCount: 50 } };
});
afterEach(() => {
  cleanUp();
  vi.unstubAllGlobals();
});

it("lists the live JIGs with their metadata; an unknown id is a dash", async () => {
  mount(() => <JigCurationPage route="Table" />);
  await settle();
  expect(server.sent.map((sent) => decodeURIComponent(sent)).sort()).toEqual([`${CATEGORIES}?ids=&scope=Descendants`, `${BROWSE}?page=0&draftOrLive=live&orderBy=publishedAt`, META]);
  expect(names()).toEqual(["Alpha", "Beta"]);
  expect(["Author", "Created", "Last published", "Language"].map((header) => cell(1, header).textContent)).toEqual(["Teacher", "May 1, 2024", "May 1, 2024", "English"]);
  expect([...cell(1, "Age Ranges").children].map((age) => age.textContent)).toEqual(["Kindergarten", "-"]);
});

it("says that a list cannot be loaded, and tries again", async () => {
  const list = server.answers[BROWSE];
  server.answers[BROWSE] = new Answer(500, {});
  mount(() => <JigCurationPage route="Table" />);
  await settle();
  expect(document.querySelector("h1")?.textContent).toBe("We couldn’t load this page");
  server.answers[BROWSE] = list;
  await press(buttonOf("Try again"));
  expect(names()).toEqual(["Alpha", "Beta"]);
});

it("goes to the last page when the list became shorter", async () => {
  await openJigs();
  await press(titled("Next"));
  server.answers[BROWSE] = { jigs: [makeJig(1, "Alpha")], pages: 1, totalJigCount: 1 };
  takeSent(server);
  await press(titled("Next"));
  expect(takeSent(server).map((sent) => new URLSearchParams(sent.split("?")[1]).get("page"))).toEqual(["2", "0"]);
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

it("searches from the first page, without a choice of an order", async () => {
  await openJigs();
  await press(titled("Next"));
  takeSent(server);
  server.answers["GET /v1/jig"] = { jigs: [], pages: 0, totalJigCount: 0 };
  await search("gam");
  expect(server.sent[0]).toMatch(/^GET \/v1\/jig\?/);
  expect(Object.fromEntries(new URLSearchParams(server.sent[0]?.split("?")[1]))).toEqual({ q: "gam", page: "0" });
  expect([names(), get("button", HTMLButtonElement, titled("Next")).disabled]).toEqual([[], true]);
  expect(document.querySelector('[data-component="TableOrderBy"]')).toBeNull();
  await search("");
  expect(names()).toEqual(["Alpha", "Beta"]);
  expect(document.querySelector('[data-component="TableOrderBy"]')).not.toBeNull();
});

it("starts another order from the first page", async () => {
  await openJigs();
  await press(titled("Next"));
  takeSent(server);
  await press([...document.querySelectorAll('[data-component="InputSelectOption"]')].find((option) => option.textContent.trim() === "Created")?.querySelector('[role="option"]'));
  expect(Object.fromEntries(new URLSearchParams(server.sent[0]?.split("?")[1]))).toMatchObject({ page: "0", orderBy: "createdAt" });
});

it("saves the signature, the eye and the stars without a publish or the texts of the author", async () => {
  await openJigs();
  answerSaves();
  await press(get("input", HTMLInputElement, titled("Requires signature")));
  await press(titled("Visible"));
  await press(cell(1, "Rating").querySelectorAll('[data-component="FaIcon"]')[1]);
  const sent = takeSent(server);
  expect(sent.map((each) => each.split(" ").slice(0, 2).join(" "))).toEqual(Array(3).fill(`PATCH ${JIG}/admin`));
  expect(JSON.parse(sent[2]?.split(" ").slice(2).join(" ") ?? "")).toMatchObject({ requiresSignature: true, blocked: true, rating: "two" });
  expect(titled("Blocked").style.color).toBe("red");
});

it("changes the privacy alone, and publishes it", async () => {
  await openJigs();
  answerSaves();
  await choose(get("select", HTMLSelectElement, cell(1, "Privacy")), "Unlisted");
  const [draft = "", publish] = takeSent(server);
  expect([draft, publish]).toEqual([`PATCH ${JIG} {"privacyLevel":"unlisted"}`, `PUT ${JIG}/draft/publish`]);
  expect(cell(1, "Last published").textContent).toBe(formatDay(new Date().toISOString()));
});

it("takes the privacy out of the draft again when it could not be published", async () => {
  await openJigs();
  answerSaves();
  server.answers[`PUT ${JIG}/draft/publish`] = new Answer(500, null);
  const select = get("select", HTMLSelectElement, cell(1, "Privacy"));
  const before = select.value;
  await choose(select, "Unlisted");
  expect(takeSent(server).map((each) => each.split(" ").slice(0, 2).join(" "))).toEqual([`PATCH ${JIG}`, `PUT ${JIG}/draft/publish`, `PATCH ${JIG}`]);
  expect([get("select", HTMLSelectElement, cell(1, "Privacy")).value, toastTexts().at(-1)]).toEqual([before, expect.stringContaining("couldn’t be saved")]);
});

it("turns a change back that could not be saved, and saves one after the other", async () => {
  await openJigs();
  await press(titled("Visible"));
  expect([titled("Visible").style.color, toastTexts().at(-1)]).toEqual(["green", expect.stringContaining("couldn’t be saved")]);
  takeSent(server);
  answerSaves();
  let answer = (): void => undefined;
  server.answers[`PATCH ${JIG}/admin`] = new Answer(200, null, new Promise((resolve) => { answer = resolve; }));
  await press(titled("Visible"));
  await press(get("input", HTMLInputElement, titled("Requires signature")));
  expect(server.sent).toHaveLength(1);
  answer();
  await settle();
  expect(server.sent).toHaveLength(2);
});

it("opens the draft of a listed JIG, saves its fields only with the button, and goes back to the same page", async () => {
  await openJigs();
  await press(titled("Next"));
  answerSaves();
  await press(cell(1, "Jig Name"));
  expect(window.location.pathname).toBe(`/admin/jig-curation/${uuid(1)}`);
  const input = get('[data-component="CurationDetails"] input', HTMLInputElement);
  expect(input.value).toBe("Alpha (draft)");
  const type = async (text: string): Promise<void> => {
    input.value = text;
    input.dispatchEvent(new InputEvent("input", { bubbles: true }));
    await settle();
  };
  takeSent(server);
  await type(" ");
  await press(buttonOf("Save and republish"));
  expect([server.sent, toastTexts().at(-1)]).toEqual([[], expect.stringContaining("Give it a name first")]);
  await type("Alef");
  expect(hasUnsaved()).toBe(true);
  await press(buttonOf("Save and republish"));
  expect(hasUnsaved()).toBe(false);
  const sent = takeSent(server);
  // The stars and the eye did not change, and only an admin may send them
  expect(sent.map((each) => each.split(" ").slice(0, 2).join(" "))).toEqual([`PATCH ${JIG}`, `PUT ${JIG}/draft/publish`]);
  expect(sent[0]).toContain('"displayName":"Alef"');
  await press(buttonOf("Back"));
  expect(window.location.pathname).toBe("/admin/jig-curation");
  expect(new URLSearchParams(server.sent[0]?.split("?")[1]).get("page")).toBe("1");
});

it("takes nothing over from details that were not saved", async () => {
  await openJigs();
  answerSaves();
  await press(cell(1, "Jig Name"));
  await press(titled("Visible"));
  await press(buttonOf("Cancel"));
  expect([names(), titled("Visible") !== null, calls()]).toEqual([["Alpha", "Beta"], true, [`GET ${JIG}/draft`]]);
});

it("asks on the way back when something is not saved", async () => {
  await openJigs();
  document.body.append(Object.assign(document.createElement("div"), { id: "root" }));
  answerSaves();
  await press(cell(1, "Jig Name"));
  await press(titled("Visible"));
  await press(buttonOf("Back"));
  await press(buttonOf("Keep editing"));
  expect(document.querySelector('[data-component="CurationDetails"]')).not.toBeNull();
  await press(titled("Blocked"));
  expect(hasUnsaved()).toBe(false);
});

it("turns an age around with each choice, and names the chosen ones that it knows", async () => {
  await openJigs();
  answerSaves();
  await press(cell(1, "Jig Name"));
  takeSent(server);
  const option = (name: string): Element | undefined => [...document.querySelectorAll('[data-component="InputSelectOption"]')].find((each) => each.textContent.trim() === name)?.querySelector('[role="option"]') ?? undefined;
  await press(option("Grade 1"));
  await press(option("Kindergarten"));
  await press(buttonOf("Save and republish"));
  expect(bodies()[0]).toMatchObject({ ageRanges: [uuid(79), uuid(72)] });
});

it("shows the categories, and saves those that are added and taken away", async () => {
  mount(() => <OverlayContainer />);
  await openJigs();
  answerSaves();
  server.answers[`GET ${JIG}/draft`] = makeJig(1, "Alpha", { categories: ["h", "gone"] });
  await press(cell(1, "Jig Name"));
  takeSent(server);
  const pills = (): string[] => [...document.querySelectorAll('[data-component="PillClose"]')].map((pill) => pill.textContent.replace("×", "").trim());
  expect(pills()).toEqual(["Holidays", "-"]);
  get('input[placeholder="Search to add one or more"]', HTMLInputElement).focus();
  await settle();
  await press(document.querySelectorAll('[data-component="InputAutocompleteOption"] div')[1]);
  expect(pills()).toEqual(["Holidays", "-", "Holidays Chanukah"]);
  await press(document.querySelector('[data-component="PillCloseDelete"]'));
  await press(buttonOf("Save and republish"));
  expect(bodies()[0]).toMatchObject({ categories: ["gone", "c"] });
});

it("loads only the draft of a JIG that is opened by its address, and says when it can't", async () => {
  mount(() => <JigCurationPage route={{ Jig: uuid(1) }} />);
  await settle();
  expect(calls().sort()).toEqual([`${CATEGORIES}?ids=&scope=Descendants`, `GET ${JIG}/draft`, META]);
  server.answers[`GET ${JIG}/draft`] = makeJig(1, "Draft Alpha");
  await press(buttonOf("Try again"));
  expect(get('[data-component="CurationDetails"] input', HTMLInputElement).value).toBe("Draft Alpha");
});

it("lists playlists, the last published first", async () => {
  server.answers["GET /v1/playlist/browse"] = { playlists: [makePlaylist(11, "Songs")], pages: 1, totalPlaylistCount: 1 };
  mount(() => <PlaylistCurationPage route="Table" />);
  await settle();
  expect(names()).toEqual(["Songs"]);
  expect(document.querySelector('[data-component="TableOrderBy"]')).not.toBeNull();
  expect(server.sent.map((sent) => decodeURIComponent(sent))).toContain("GET /v1/playlist/browse?page=0&draftOrLive=live&orderBy=publishedAt");
  expect(document.querySelector('[data-component="TablePagination"]')).not.toBeNull();
});

it("rates a resource, and names its type", async () => {
  server.answers["GET /v1/resource/browse"] = { resources: [makeResource(21, "Plan", ["https://example.test/plan"])], pages: 1, totalResourceCount: 1 };
  server.answers[`PATCH /v1/resource/${uuid(21)}/admin`] = null;
  mount(() => <ResourceCurationPage route="Table" />);
  await settle();
  takeSent(server);
  await press(cell(1, "Rating").querySelector('[data-component="FaIcon"]'));
  expect(calls()).toEqual([`PATCH /v1/resource/${uuid(21)}/admin`]);
  expect(cell(1, "Type").textContent).toBe("Lesson plan");
  expect([...cell(1, "Privacy").querySelectorAll("option")].map((option) => option.textContent)).toEqual(["Public", "Unlisted", "Private"]);
});

it("lists courses, without their metadata or details", async () => {
  server.answers["GET /v1/course/browse"] = { courses: [makeCourse(31, "Hebrew 1")], pages: 1, totalCourseCount: 1 };
  mount(() => <CourseCurationPage />);
  await settle();
  expect(calls()).toHaveLength(1);
  expect(cells(1).slice(1)).toEqual(["Hebrew 1", "", "", "", "PublicUnlistedPrivate", "May 1, 2024", "English"]);
});
