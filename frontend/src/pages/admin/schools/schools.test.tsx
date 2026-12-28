import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fixtures, type AccountUser, type AdminSchool, type AdminSchoolsRoute, type GetAdminSchoolAccountResponse, type UserProfile } from "../../../contract/index";
import { goToUrl, routeFromUrl, routeToString } from "../../../lib/routes";
import { get, mount, stubBrowser } from "../../../ui/overlay/testing";
import { createGuardedUrl, hasUnsaved } from "../unsaved";
import { Answer, buttonOf, cleanUp, press, settle, startServer, takeSent, toastTexts, type FakeServer } from "../users/testing";
import { SchoolsPage } from "./schools";

const idOf = (at: number): string => `00000000-0000-4000-8000-0000000000b${at}`;
const OAK = { id: idOf(7), name: "Oak School" };
const LIST = "GET /v1/admin/schools";
const FIRST = `${LIST}?verified=false&page=0&page_limit=20`;
const DETAILS = `GET /v1/admin/schools/${idOf(1)}`;
const NAMES = "GET /v1/admin/school-names";
const SET_NAME = `PATCH /v1/admin/schools/${idOf(1)}/school-name`;

const makeSchool = (at: number, school: Partial<AdminSchool> = {}): AdminSchool => ({
  ...fixtures.omitBillingAdminSchoolAbsent,
  id: idOf(at),
  school_name: `School ${at}`,
  email: "school@example.test",
  verified: false,
  ...school,
});
const profile: UserProfile = { ...fixtures.userProfile, id: idOf(5), email: "dana@example.test" };
const member: AccountUser = { user: profile, is_admin: true, verified: false };
const detailsOf = (school: Partial<AdminSchool> = {}): GetAdminSchoolAccountResponse => ({
  school: makeSchool(1, school),
  account: { account_id: idOf(6), account_type: "School", stripe_customer_id: "cus_made_up", created_at: "2024-01-01T00:00:00Z" },
  users: [member],
});

let server: FakeServer;
const rows = (): Element[][] => [...document.querySelectorAll('[data-component="TableLine"]')].slice(1).map((row) => [...row.children]);
const hasCrashed = (): boolean => document.querySelector("panic-message") !== null;
const field = (label: string): HTMLInputElement | HTMLTextAreaElement => {
  const wrapper = [...document.querySelectorAll('[data-component="InputWrapper"]')].find((element) => element.querySelector("label > span")?.textContent === label);
  const control = wrapper?.querySelector("input, textarea");
  if (control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement) return control;
  throw new Error(`no field ${label}`);
};
async function fill(label: string, text: string, event: "input" | "change"): Promise<void> {
  const control = field(label);
  control.value = text;
  control.dispatchEvent(new Event(event, { bubbles: true }));
  await settle();
}
const isDisabled = (text: string): boolean => buttonOf(text).hasAttribute("disabled");
const isTable = (): boolean => document.querySelector('[data-component="SchoolTable"]') !== null;

/** The page as the router of the admin pages shows it: another address of the schools is the same page. */
function Schools() {
  const url = createGuardedUrl();
  const shown = (): AdminSchoolsRoute => {
    const now = routeFromUrl(url());
    return typeof now === "object" && "Admin" in now && typeof now.Admin === "object" && "Schools" in now.Admin ? now.Admin.Schools : "Table";
  };
  return <SchoolsPage route={shown()} />;
}

async function open(route: AdminSchoolsRoute): Promise<void> {
  window.history.replaceState(null, "", routeToString({ Admin: { Schools: route } }));
  window.dispatchEvent(new PopStateEvent("popstate"));
  const root = document.createElement("div");
  root.id = "root";
  document.body.appendChild(root);
  mount(() => <Schools />);
  await settle();
}

beforeEach(() => {
  stubBrowser();
  server = startServer();
  server.answers = { [LIST]: { schools: [makeSchool(1, { internal_school_name: OAK }), makeSchool(2, { verified: true })], pages: 2, total_schools_count: 22 }, [DETAILS]: detailsOf() };
  window.history.replaceState(null, "", "/admin/schools");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  cleanUp();
  vi.restoreAllMocks();
});

it("shows the list", async () => {
  await open("Table");
  expect(takeSent(server)).toEqual([FIRST]);
  expect(rows().map(([name, internalName]) => [name?.textContent, internalName?.textContent])).toEqual([["School 1", "Oak School"], ["School 2", ""]]);
  expect(rows().map(([, , box]) => get("input", HTMLInputElement, box).checked)).toEqual([false, true]);
  expect([...document.querySelectorAll('[data-component="TableLine"]')].map((row) => row.hasAttribute("data-even"))).toEqual([false, false, true]);
});

it("says when the list cannot be read, and tries again", async () => {
  const schools = server.answers[LIST];
  server.answers[LIST] = new Answer(500, null);
  await open("Table");
  expect(rows()).toHaveLength(0);
  server.answers[LIST] = schools;
  await press(buttonOf("Try again"));
  expect(rows()).toHaveLength(2);
});

it("reads the list again after a search, a filter and a page", async () => {
  await open("Table");
  takeSent(server);
  get('input[type="search"]', HTMLInputElement).value = "oak";
  get("form", HTMLFormElement).requestSubmit();
  await settle();
  await press(get('[title="Next"]', HTMLElement));
  await press(document.querySelectorAll('[role="option"]')[0]);
  expect(takeSent(server)).toEqual([
    `${LIST}?q=oak&verified=false&page=0&page_limit=20`,
    `${LIST}?q=oak&verified=false&page=1&page_limit=20`,
    `${LIST}?q=oak&page=0&page_limit=20`,
  ]);
  expect(document.querySelector('[data-component="InputSelect"]')?.textContent).toContain("All schools");
});

it("verifies from the table, and takes it back after a question; a failure turns the box back", async () => {
  await open("Table");
  const verify = "PATCH /v1/admin/schools/verify";
  const box = (row: number): HTMLInputElement => get("input", HTMLInputElement, rows()[row]?.[2]);
  takeSent(server);
  server.answers[verify] = new Answer(400, {});
  await press(box(0));
  expect(takeSent(server)).toEqual([`${verify} {"school_id":"${idOf(1)}","verified":true}`]);
  expect(box(0).checked).toBe(false);
  server.answers[verify] = null;
  await press(box(0));
  expect(takeSent(server)).toEqual([`${verify} {"school_id":"${idOf(1)}","verified":true}`, FIRST]);
  await press(box(1));
  await press(buttonOf("Cancel", document.querySelector("dialog") ?? document));
  expect([takeSent(server), box(1).checked]).toEqual([[], true]);
  await press(box(1));
  await press(buttonOf("Take back"));
  expect(takeSent(server)).toEqual([`${verify} {"school_id":"${idOf(2)}","verified":false}`, FIRST]);
});

const IMPORT = "POST /v1/admin/import-school-names";
async function importFile(text: string): Promise<void> {
  const input = get('input[type="file"]', HTMLInputElement);
  const file = new File([text], "names.csv", { type: "text/csv" });
  // jsdom has neither a FileList to make nor File.text().
  Object.defineProperty(file, "text", { value: () => Promise.resolve(text) });
  Object.defineProperty(input, "files", { configurable: true, value: { item: () => file } });
  input.dispatchEvent(new Event("change", { bubbles: true }));
  await settle();
}

it("imports names, shows those that existed, and reads the list again on the way back", async () => {
  await open("Table");
  server.answers[IMPORT] = ["Oak School"];
  takeSent(server);
  await importFile('Oak School\n"Elm, North"\n');
  expect(takeSent(server)).toEqual([`${IMPORT} ${JSON.stringify('Oak School\n"Elm, North"\n')}`]);
  expect(document.querySelector("h3")?.textContent).toBe("Duplicate/existing names");
  expect(document.querySelector("h3")?.parentElement?.lastElementChild?.textContent).toBe("Oak School");
  await press(buttonOf("Back"));
  expect(rows()).toHaveLength(2);
  expect(takeSent(server)).toEqual([FIRST]);
  server.answers[IMPORT] = [];
  await importFile("Elm");
  expect(document.querySelector("h3")?.textContent).toBe("All names were imported");
});

it("says when an import fails, and shows its answer also when something else was asked meanwhile", async () => {
  await open("Table");
  server.answers[IMPORT] = new Answer(500, null);
  await importFile("Oak School");
  expect(toastTexts().at(-1)).toContain("couldn’t be imported");
  expect(get('input[type="file"]', HTMLInputElement).disabled).toBe(false);
  let release = (): void => {};
  server.answers[IMPORT] = new Answer(200, ["Oak School"], new Promise<void>((resolve) => { release = resolve; }));
  await importFile("Oak School");
  get("form", HTMLFormElement).requestSubmit();
  await settle();
  release();
  await settle();
  expect(document.querySelector("h3")?.textContent).toBe("Duplicate/existing names");
});

it("opens a school, and keeps the search for the way back", async () => {
  await open("Table");
  get('input[type="search"]', HTMLInputElement).value = "oak";
  get("form", HTMLFormElement).requestSubmit();
  await settle();
  takeSent(server);
  await press(rows()[0]?.[0]?.querySelector("a"));
  expect(window.location.pathname).toBe(`/admin/schools/${idOf(1)}`);
  expect(isTable()).toBe(false);
  await press(buttonOf("Cancel"));
  expect(takeSent(server)).toEqual([DETAILS, `${LIST}?q=oak&verified=false&page=0&page_limit=20`]);
  expect(window.location.pathname).toBe("/admin/schools");
  expect(get('input[type="search"]', HTMLInputElement).value).toBe("oak");
});

it("saves only what was changed, without the spaces at the ends", async () => {
  server.answers[DETAILS] = detailsOf({ website: "https://example.test", internal_school_name: OAK });
  await open({ School: idOf(1) });
  expect(["Internal School name", "School name", "Contact email", "Description", "Website", "Organization type", "Stripe Customer ID"].map((label) => field(label).value)).toEqual([
    ...["Oak School", "School 1", "school@example.test", "", "https://example.test", "", "cus_made_up"],
  ]);
  expect(isDisabled("Save school")).toBe(true);
  await fill("School name", " School 1 ", "change");
  expect(field("School name").value).toBe("School 1");
  expect([isDisabled("Save school"), hasUnsaved()]).toEqual([true, false]);
  await fill("Website", "  ", "change");
  expect(field("Website").value).toBe("");
  await fill("Description", "Big", "change");
  await fill("School name", "", "change");
  const put = `PUT /v1/schools/${idOf(1)}`;
  takeSent(server);
  await press(buttonOf("Save school"));
  expect([takeSent(server), toastTexts().at(-1)]).toEqual([[], "Give the school a name first"]);
  await fill("School name", "Elm", "change");
  server.answers[put] = new Answer(500, "InternalServerError");
  await press(buttonOf("Save school"));
  expect(toastTexts().at(-1)).toBe("Internal server error");
  expect([isTable(), hasUnsaved()]).toEqual([false, true]);
  server.answers[put] = null;
  await press(buttonOf("Save school"));
  const body = '{"school_name":"Elm","description":"Big","website":null}';
  expect(takeSent(server)).toEqual([`${put} ${body}`, `${put} ${body}`, FIRST]);
  expect([isTable(), hasUnsaved()]).toEqual([true, false]);
});

it("Cancel and a saved name leave without a question; what is typed is asked about otherwise", async () => {
  await openEditor([]);
  await fill("New school name", "Elm", "input");
  expect(hasUnsaved()).toBe(true);
  server.answers["POST /v1/admin/school-names"] = OAK.id;
  server.answers[SET_NAME] = null;
  await press(buttonOf("Save internal name"));
  expect([isTable(), document.querySelector("dialog")]).toEqual([true, null]);
  goToUrl(`/admin/schools/${idOf(1)}`);
  await settle();
  await fill("School name", "Elm", "change");
  goToUrl("/admin/schools");
  await settle();
  expect(isTable()).toBe(false);
  await press(buttonOf("Keep editing"));
  await press(buttonOf("Cancel"));
  expect([isTable(), document.querySelector("dialog")]).toEqual([true, null]);
});

it("verifies from the school", async () => {
  await open({ School: idOf(1) });
  const verify = "PATCH /v1/admin/schools/verify";
  server.answers[verify] = null;
  takeSent(server);
  await press(buttonOf("Verify school"));
  expect(takeSent(server)[0]).toBe(`${verify} {"school_id":"${idOf(1)}","verified":true}`);
  expect(isTable()).toBe(true);
});

it("invites users, shows who could not be added, and keeps what was not saved", async () => {
  await open({ School: idOf(1) });
  const invite = "POST /v1/admin/invite-users";
  await fill("School name", "Elm", "change");
  await press(buttonOf("Add users"));
  await press(buttonOf("Cancel", field("User email addresses to add").closest("span")?.parentElement ?? document));
  await press(buttonOf("Add users"));
  await press(buttonOf("Add users"));
  expect(toastTexts().at(-1)).toContain("Type the email addresses");
  await fill("User email addresses to add", "a@example.test \n\nb@example.test\na@example.test", "input");
  server.answers[invite] = new Answer(500, null);
  await press(buttonOf("Add users"));
  expect(field("User email addresses to add").value).toContain("b@example.test");
  let release = (): void => {};
  server.answers[invite] = new Answer(200, { failures: [{ email: "b@example.test", reason: "UserNotFound" }] }, new Promise<void>((resolve) => { release = resolve; }));
  takeSent(server);
  await press(buttonOf("Add users"));
  release();
  await settle();
  expect(takeSent(server)).toEqual([`${invite} ${JSON.stringify({ school_id: idOf(1), data: "a@example.test\nb@example.test" })}`, DETAILS]);
  expect(document.body.textContent).toContain("These users couldn’t be added:b@example.test - Not found");
  expect(field("School name").value).toBe("Elm");
  await press(buttonOf("Close"));
  expect(document.body.textContent).not.toContain("couldn’t be added");
});

it("removes a member after a question, and reads the members again", async () => {
  await open({ School: idOf(1) });
  const remove = `POST /v1/admin/schools/${idOf(1)}/users`;
  server.answers[remove] = new Answer(404, { NotFound: "No member" });
  server.answers[DETAILS] = { ...detailsOf(), users: [] };
  takeSent(server);
  expect(rows()[0]?.[0]?.textContent).toBe("dana@example.test");
  const answer = async (text: string): Promise<void> => {
    await press(buttonOf("Remove"));
    await press(buttonOf(text, document.querySelector("dialog") ?? document));
  };
  await answer("Cancel");
  expect(takeSent(server)).toEqual([]);
  await answer("Remove");
  expect(takeSent(server)).toEqual([`${remove} "${idOf(5)}"`, DETAILS]);
  expect(toastTexts().at(-1)).toBe("No member");
  expect(rows()).toHaveLength(0);
});

it("says when a school cannot be read, or is not there", async () => {
  server.answers[DETAILS] = new Answer(404, { NotFound: "No school" });
  await open({ School: idOf(1) });
  expect(document.body.textContent).toContain("We can’t find this page");
  cleanUp();
  server.answers[DETAILS] = new Answer(500, null);
  await open({ School: idOf(1) });
  server.answers[DETAILS] = detailsOf();
  await press(buttonOf("Try again"));
  expect([field("School name").value, hasCrashed()]).toEqual(["School 1", false]);
});

async function openEditor(names: readonly object[], school: Partial<AdminSchool> = { internal_school_name: OAK }): Promise<void> {
  server.answers[NAMES] = names;
  server.answers[DETAILS] = detailsOf(school);
  await open({ School: idOf(1) });
  takeSent(server);
  await press(buttonOf("Change internal name"));
  expect(takeSent(server)).toEqual([NAMES]);
}

it("edits the internal name in place of the form", async () => {
  await openEditor([OAK]);
const titles = (): string[] => [...document.querySelectorAll("h2")].map((heading) => heading.textContent);
  expect(titles()).toEqual(["Create a new internal school name", "Or, update the current internal school name", "Or, use an existing school name"]);
  expect(/isHidden/.test(field("School name").closest("div:has(> [class*=inputs])")?.className ?? "")).toBe(true);
  expect(isDisabled("Save internal name")).toBe(true);
  await fill("New school name", "Elm", "input");
  await fill("Edit current school name", " ", "input");
  expect(field("New school name").value).toBe("");
  const update = `PATCH /v1/admin/school-names/${OAK.id}`;
  server.answers[update] = new Answer(400, { SchoolNameExists: "Elm" });
  expect(isDisabled("Save internal name")).toBe(true);
  await fill("New school name", "Elm", "input");
  expect(field("Edit current school name").value).toBe("Oak School");
  await fill("New school name", "", "input");
  expect(isDisabled("Save internal name")).toBe(true);
  await fill("Edit current school name", "Elm ", "input");
  await press(buttonOf("Save internal name"));
  expect(takeSent(server)).toEqual([`${update} "Elm"`]);
  expect(toastTexts().at(-1)).toBe("A school name of Elm already exists");
  await press(buttonOf("Cancel"));
  expect(titles()).toEqual(["School", "Account", "Members"]);
  expect(document.querySelector('[class*="isHidden"]')).toBeNull();
  expect(field("Internal School name").value).toBe("Oak School");
});

it("creates a name and gives it to the school", async () => {
  await openEditor([], {});
  expect(document.body.textContent).not.toContain("Or, update the current internal school name");
  await fill("New school name", " Elm ", "input");
  server.answers["POST /v1/admin/school-names"] = OAK.id;
  server.answers[SET_NAME] = new Answer(500, "InternalServerError");
  await press(buttonOf("Save internal name"));
  expect(takeSent(server)).toEqual(['POST /v1/admin/school-names "Elm"', `${SET_NAME} "${OAK.id}"`]);
  server.answers[SET_NAME] = null;
  await press(buttonOf("Save internal name"));
  expect(takeSent(server)).toEqual([`${SET_NAME} "${OAK.id}"`, FIRST]);
  expect(isTable()).toBe(true);
});

it("takes a name that exists, from the first 25 that match", async () => {
  await openEditor([OAK, ...Array.from({ length: 30 }, (_, at) => ({ id: idOf(8), name: `Elm ${at}` }))]);
  const names = (): string[] => [...document.querySelectorAll("button")].map((button) => button.textContent.trim()).filter((text) => /^(Oak|Elm)/.test(text));
  expect(names()).toHaveLength(25);
  expect(document.body.textContent).toContain("The first 25 of 31.");
  await fill("Filter", "OAK", "input");
  expect(names()).toEqual(["Oak School"]);
  server.answers[SET_NAME] = null;
  await press(buttonOf("Oak School"));
  expect(takeSent(server)[0]).toBe(`${SET_NAME} "${OAK.id}"`);
  expect(isTable()).toBe(true);
});
