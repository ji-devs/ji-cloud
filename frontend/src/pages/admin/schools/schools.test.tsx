import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fixtures, type AccountUser, type AdminSchool, type AdminSchoolsRoute, type GetAdminSchoolAccountResponse, type UserProfile } from "../../../contract/index";
import { get, mount, stubBrowser } from "../../../ui/overlay/testing";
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

async function open(route: AdminSchoolsRoute): Promise<void> {
  mount(() => <SchoolsPage route={route} />);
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

it("requests the list twice and shows it (PB-Q-admin-people-32)", async () => {
  await open("Table");
  expect(takeSent(server)).toEqual([FIRST, FIRST]);
  expect(rows().map(([name, internalName]) => [name?.textContent, internalName?.textContent])).toEqual([["School 1", "Oak School"], ["School 2", ""]]);
  const boxes = rows().map(([, , box]) => get("input", HTMLInputElement, box));
  expect(boxes.map((box) => [box.checked, box.disabled])).toEqual([[false, false], [true, true]]);
  expect([...document.querySelectorAll('[data-component="TableLine"]')].map((row) => row.hasAttribute("data-even"))).toEqual([false, false, true]);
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

it("verifies from the table; a failure leaves the box ticked (PB-Q-admin-people-34)", async () => {
  await open("Table");
  const verify = "PATCH /v1/admin/schools/verify";
  const box = (): HTMLInputElement => get("input", HTMLInputElement, rows()[0]?.[2]);
  takeSent(server);
  server.answers[verify] = new Answer(400, {});
  await press(box());
  expect(takeSent(server)).toEqual([`${verify} {"school_id":"${idOf(1)}","verified":true}`]);
  expect([box().checked, box().disabled]).toEqual([true, false]);
  server.answers[verify] = null;
  await press(box());
  expect(takeSent(server)).toEqual([`${verify} {"school_id":"${idOf(1)}","verified":false}`, FIRST]);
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

it("imports names, shows those that existed, and goes back to the old list (PB-Q-admin-people-36)", async () => {
  await open("Table");
  server.answers[IMPORT] = ["Oak School"];
  takeSent(server);
  await importFile('Oak School\n"Elm, North"\n');
  expect(takeSent(server)).toEqual([`${IMPORT} ${JSON.stringify('Oak School\n"Elm, North"\n')}`]);
  expect(document.querySelector("h3")?.textContent).toBe("Duplicate/existing names");
  expect(document.querySelector("h3")?.parentElement?.lastElementChild?.textContent).toBe("Oak School");
  await press(buttonOf("Back"));
  expect(rows()).toHaveLength(2);
  expect(takeSent(server)).toEqual([]);
  expect(get('input[type="file"]', HTMLInputElement).disabled).toBe(false);
});

it("drops the answer to an import when a search starts, and leaves the field disabled (PB-Q-admin-people-49)", async () => {
  await open("Table");
  let release = (): void => {};
  server.answers[IMPORT] = new Answer(200, ["Oak School"], new Promise<void>((resolve) => { release = resolve; }));
  await importFile("Oak School");
  get("form", HTMLFormElement).requestSubmit();
  await settle();
  release();
  await settle();
  expect(document.querySelector("h3")).toBeNull();
  expect(get('input[type="file"]', HTMLInputElement).disabled).toBe(true);
});

it("opens a school, keeps the filters and empties the search box on the way back (PB-Q-admin-people-33)", async () => {
  await open("Table");
  get('input[type="search"]', HTMLInputElement).value = "oak";
  get("form", HTMLFormElement).requestSubmit();
  await settle();
  takeSent(server);
  await press(rows()[0]?.[0]);
  expect(window.location.pathname).toBe(`/admin/schools/${idOf(1)}`);
  expect(isTable()).toBe(false);
  await press(buttonOf("Cancel"));
  const searched = `${LIST}?q=oak&verified=false&page=0&page_limit=20`;
  expect(takeSent(server)).toEqual([DETAILS, searched, searched]);
  expect(window.location.pathname).toBe("/admin/schools");
  expect(get('input[type="search"]', HTMLInputElement).value).toBe("");
});

it("saves only what was changed, without the spaces at the ends (PB-Q-admin-people-39)", async () => {
  server.answers[DETAILS] = detailsOf({ website: "https://example.test", internal_school_name: OAK });
  await open({ School: idOf(1) });
  expect(["Internal School name", "School name", "Contact email", "Description", "Website", "Organization type", "Stripe Customer ID"].map((label) => field(label).value)).toEqual([
    ...["Oak School", "School 1", "school@example.test", "", "https://example.test", "", "cus_made_up"],
  ]);
  expect(isDisabled("Save school")).toBe(true);
  await fill("School name", " School 1 ", "change");
  expect(field("School name").value).toBe("School 1");
  expect(isDisabled("Save school")).toBe(false);
  await fill("Website", "  ", "change");
  expect(field("Website").value).toBe("");
  await fill("Description", "Big", "change");
  const put = `PUT /v1/schools/${idOf(1)}`;
  takeSent(server);
  server.answers[put] = new Answer(500, "InternalServerError");
  await press(buttonOf("Save school"));
  expect(isTable()).toBe(false);
  server.answers[put] = null;
  await press(buttonOf("Save school"));
  const body = '{"school_name":"School 1","description":"Big","website":null}';
  expect(takeSent(server)).toEqual([`${put} ${body}`, `${put} ${body}`, FIRST, FIRST]);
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

it("invites users, shows who could not be added, and loses what was not saved (PB-Q-admin-people-38)", async () => {
  await open({ School: idOf(1) });
  const invite = "POST /v1/admin/invite-users";
  await fill("School name", "Elm", "change");
  await press(buttonOf("Add users"));
  await press(buttonOf("Cancel", field("User email addresses to add").closest("span")?.parentElement ?? document));
  await press(buttonOf("Add users"));
  field("User email addresses to add").value = "a@example.test\nb@example.test";
  let release = (): void => {};
  server.answers[invite] = new Answer(200, { failures: [{ email: "b@example.test", reason: "UserNotFound" }] }, new Promise<void>((resolve) => { release = resolve; }));
  takeSent(server);
  await press(buttonOf("Add users"));
  expect(document.body.textContent).toContain("Adding users...");
  release();
  await settle();
  expect(takeSent(server)).toEqual([`${invite} ${JSON.stringify({ school_id: idOf(1), data: "a@example.test\nb@example.test" })}`, DETAILS]);
  expect(document.body.textContent).toContain("Results:b@example.test - Not found");
  expect(field("School name").value).toBe("School 1");
  await press(buttonOf("Close"));
  expect(document.body.textContent).not.toContain("Results:");
});

it("removes a member at once and reads the school again, also after a failure (PB-Q-admin-people-42)", async () => {
  await open({ School: idOf(1) });
  const remove = `POST /v1/admin/schools/${idOf(1)}/users`;
  server.answers[remove] = new Answer(404, { NotFound: "No member" });
  server.answers[DETAILS] = { ...detailsOf(), users: [] };
  takeSent(server);
  expect(rows()[0]?.[0]?.textContent).toBe("dana@example.test");
  await press(buttonOf("Remove"));
  expect(takeSent(server)).toEqual([`${remove} "${idOf(5)}"`, DETAILS]);
  expect(toastTexts().at(-1)).toBe("Error: No member");
  expect(rows()).toHaveLength(0);
});

it("crashes when the school cannot be read (PB-Q-admin-people-37)", async () => {
  server.answers[DETAILS] = new Answer(404, { NotFound: "No school" });
  await open({ School: idOf(1) });
  expect(hasCrashed()).toBe(true);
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
  // An empty name can be sent (PB-Q-admin-people-50).
  await press(buttonOf("Save internal name"));
  expect(takeSent(server)).toEqual([`${update} ""`]);
  expect(toastTexts().at(-1)).toBe("Error: A school name of Elm already exists");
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
  server.answers[SET_NAME] = null;
  await press(buttonOf("Save internal name"));
  expect(takeSent(server)).toEqual(['POST /v1/admin/school-names "Elm"', `${SET_NAME} "${OAK.id}"`, FIRST, FIRST]);
  expect(isTable()).toBe(true);
});

it("takes a name that exists, from the first 25 that match (PB-Q-admin-people-45)", async () => {
  await openEditor([OAK, ...Array.from({ length: 30 }, (_, at) => ({ id: idOf(8), name: `Elm ${at}` }))]);
  const names = (): string[] => [...document.querySelectorAll("button")].map((button) => button.textContent.trim()).filter((text) => /^(Oak|Elm)/.test(text));
  expect(names()).toHaveLength(25);
  await fill("Filter", "OAK", "input");
  expect(names()).toEqual(["Oak School"]);
  server.answers[SET_NAME] = null;
  await press(buttonOf("Oak School"));
  expect(takeSent(server)[0]).toBe(`${SET_NAME} "${OAK.id}"`);
  expect(isTable()).toBe(true);
});
