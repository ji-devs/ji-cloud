import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { UserResponse } from "../../../contract/index";
import { get, mount, stubBrowser } from "../../../ui/overlay/testing";
import { Answer, buttonOf, choose, cleanUp, makeUser, press, settle, startServer, takeSent, toastTexts, type FakeServer } from "./testing";
import { UsersPage } from "./users";

const SELF = makeUser(9);
vi.mock("../../../lib/user", async (original) => ({ ...(await original<object>()), getUserId: () => "00000000-0000-4000-8000-0000000000a9" }));

const BROWSE = "GET /v1/user/browse";
const SEARCH = "GET /v1/user";
const ACTIVE = "blocked=false&flagged=false";
const profileOf = (at: number): string => `PATCH /v1/user/me/profile/${makeUser(at).id}/admin-data`;
const accountOf = (at: number): string => `DELETE /v1/admin/users/${makeUser(at).id}/account`;

let server: FakeServer;
const list = (users: readonly UserResponse[], pages = 3, totalUserCount = 57): object => ({ users, pages, totalUserCount });

const rows = (): Element[][] => [...document.querySelectorAll('[data-component="TableLine"]')].slice(1).map((row) => [...row.children]);
const cell = (row: number, column: number): Element => {
  const found = rows()[row]?.[column];
  if (found === undefined) throw new Error(`no cell ${row} ${column}`);
  return found;
};
const selectIn = (row: number, column: number): HTMLSelectElement => get("select", HTMLSelectElement, cell(row, column));
const optionsOf = (select: HTMLSelectElement): string[] => [...select.options].map((option) => `${option.text}${option.disabled ? "*" : ""}`);
const COLUMN = { username: 0, email: 3, blocked: 5, badge: 7, upgrade: 16, school: 18, tier: 19, classMate: 20, actions: 21 };
const shownText = (select: HTMLSelectElement): string | undefined => select.selectedOptions[0]?.text;
const pageButton = (title: string): HTMLElement => get(`[title="${title}"]`, HTMLElement);
const isDisabled = (host: HTMLElement): boolean => get("button", HTMLButtonElement, host).disabled;
const hasCrashed = (): boolean => document.querySelector("panic-message") !== null;

async function search(text: string): Promise<void> {
  get('input[type="search"]', HTMLInputElement).value = text;
  get("form", HTMLFormElement).requestSubmit();
  await settle();
}

async function open(users: readonly UserResponse[], pages?: number): Promise<void> {
  server.answers = { [BROWSE]: list(users, pages), [SEARCH]: list(users, pages, 2) };
  const root = document.createElement("div");
  root.id = "root";
  document.body.appendChild(root);
  mount(() => <UsersPage route="Table" />);
  await settle();
}

beforeEach(() => {
  stubBrowser();
  server = startServer();
  window.history.replaceState(null, "", "/admin/users");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
});
afterEach(() => {
  cleanUp();
  vi.restoreAllMocks();
});

it("asks for the active users and shows them", async () => {
  await open([
    makeUser(1),
    makeUser(2, { flagged: true, city: "Haifa", schoolId: "s1", schoolName: "Oak", badge: "jiTeam", tierOverride: "Pro", classMate: true, blocked: true }),
    makeUser(3, { badge: "noBadge" }),
  ]);
  expect(takeSent(server)).toEqual([`${BROWSE}?page=0&${ACTIVE}`]);
  expect([...document.querySelectorAll('[data-component="PeopleTable"] div > [data-component="TableLine"]:first-child > div')]).toHaveLength(22);
  expect(rows()).toHaveLength(3);
  expect([0, 1, 2, 3, 4, 6, 8, 9, 10, 11, 12, 13, 14, 15, 17].map((column) => cell(0, column).textContent)).toEqual([
    ...["user1", "Dana", "Levi", "user1@example.test", "Email", "No", "", "", "", "", "2024-02-03", "-", "en", "", ""],
  ]);
  expect([6, 10].map((column) => cell(1, column).textContent)).toEqual(["Yes", "Haifa"]);
  expect(get("a", HTMLAnchorElement, cell(1, COLUMN.school).parentElement ?? document).tagName).toBe("A");
  expect(cell(1, COLUMN.school).getAttribute("href")).toBe("/admin/schools/s1");
  expect(cell(1, COLUMN.school).textContent).toBe("Oak (User)");
  expect([0, 1].map((row) => shownText(selectIn(row, COLUMN.badge)))).toEqual(["", "JI Team"]);
  expect(selectIn(2, COLUMN.badge).selectedIndex).toBe(-1);
  expect([0, 1].map((row) => shownText(selectIn(row, COLUMN.tier)))).toEqual(["", "Pro"]);
  expect([0, 1].map((row) => get("input", HTMLInputElement, cell(row, COLUMN.classMate)).checked)).toEqual([false, true]);
  const eye = (row: number): HTMLElement => get('[data-component="FaButton"]', HTMLElement, cell(row, COLUMN.blocked));
  expect([0, 1].map((row) => [eye(row).title, eye(row).style.color])).toEqual([["Active", "green"], ["Blocked", "red"]]);
  // The first row is the fourth child of the old table.
  expect([...document.querySelectorAll('[data-component="TableLine"]')].map((row) => row.hasAttribute("data-even"))).toEqual([false, true, false, true]);
});

it("filters, and asks for the first page again", async () => {
  await open([makeUser(1)]);
  await press(pageButton("Next"));
  const filter = get("select", HTMLSelectElement);
  expect(shownText(filter)).toBe("Active only");
  takeSent(server);
  for (const value of ["all", "flagged", "blocked", "active"]) await choose(filter, value);
  expect(takeSent(server)).toEqual([`${BROWSE}?page=0`, `${BROWSE}?page=0&blocked=false&flagged=true`, `${BROWSE}?page=0&blocked=true`, `${BROWSE}?page=0&${ACTIVE}`]);
  expect(shownText(filter)).toBe("Active only");
});

it("goes through the pages", async () => {
  await open([makeUser(1)], 2);
  expect([isDisabled(pageButton("Previous")), isDisabled(pageButton("Next"))]).toEqual([true, false]);
  await press(pageButton("Next"));
  expect([isDisabled(pageButton("Previous")), isDisabled(pageButton("Next"))]).toEqual([false, true]);
  await press(pageButton("Previous"));
  await press(document.querySelectorAll('[role="option"]')[1]);
  expect(takeSent(server)).toEqual([0, 1, 0, 1].map((page) => `${BROWSE}?page=${page}&${ACTIVE}`));
  expect(get('[data-component="InputSelect"]', HTMLElement).textContent).toContain("2");
});

it("crashes in the local build on an empty list, where 0 pages less 1 is no page (PB-Q-admin-people-13)", async () => {
  await open([], 0);
  expect(hasCrashed()).toBe(true);
});

it("searches, and counts what it found", async () => {
  await open([makeUser(1)]);
  takeSent(server);
  await search(" ");
  expect(takeSent(server)).toEqual([`${SEARCH}?q=+&page=0&${ACTIVE}`]);
  expect(get("p", HTMLParagraphElement).textContent).toBe("2 users found");
  expect(document.querySelectorAll('[data-component="TableLine"]')[1]?.hasAttribute("data-even")).toBe(false);
  await search("");
  expect(takeSent(server)).toEqual([`${BROWSE}?page=0&${ACTIVE}`]);
  expect(document.querySelector("p")).toBeNull();
});

it("crashes when the list cannot be read (PB-Q-admin-people-03)", async () => {
  await open([makeUser(1)]);
  server.answers = { [SEARCH]: new Answer(500, {}) };
  await search("dana");
  expect(hasCrashed()).toBe(true);
});

it("has no page for one user: the address changes and it crashes (PB-Q-admin-people-01)", async () => {
  await open([makeUser(1)]);
  await press(cell(0, COLUMN.username));
  expect(window.location.pathname).toBe(`/admin/users/${makeUser(1).id}`);
  expect(hasCrashed()).toBe(true);
});

it("saves an email with the badge and the block, and shows it at once", async () => {
  await open([makeUser(1, { badge: "masterTeacher" }), makeUser(2, { loginType: "Google" })]);
  server.answers[profileOf(1)] = null;
  takeSent(server);
  await press(cell(0, COLUMN.email).querySelector("a"));
  const typeEmail = (text: string): void => {
    const input = get("input", HTMLInputElement, cell(0, COLUMN.email));
    input.value = text;
    input.dispatchEvent(new Event("input", { bubbles: true }));
  };
  typeEmail("a");
  await press(buttonOf("x"));
  expect(cell(0, COLUMN.email).textContent).toBe("user1@example.test");
  await press(cell(0, COLUMN.email).querySelector("a"));
  typeEmail("new");
  // A block while the address is typed sends it too (PB-Q-admin-people-06).
  await press(cell(0, COLUMN.blocked).querySelector("button"));
  await press(buttonOf("Save"));
  const body = '{"badge":"masterTeacher","email":"new","blocked":true}';
  expect(takeSent(server)).toEqual([`${profileOf(1)} ${body}`, `${profileOf(1)} ${body}`]);
  expect(cell(0, COLUMN.email).textContent).toBe("new");
  await press(cell(1, COLUMN.email).querySelector("a"));
  expect(cell(1, COLUMN.email).querySelector("input")).toBeNull();
});

it("saves a badge; a failure is a crash (PB-Q-admin-people-04)", async () => {
  await open([makeUser(1)]);
  server.answers[profileOf(1)] = null;
  takeSent(server);
  await choose(selectIn(0, COLUMN.badge), '"jiTeam"');
  await choose(selectIn(0, COLUMN.badge), "null");
  expect(takeSent(server)).toEqual([
    `${profileOf(1)} {"badge":"jiTeam","email":"user1@example.test","blocked":false}`,
    `${profileOf(1)} {"badge":null,"email":"user1@example.test","blocked":false}`,
  ]);
  expect(hasCrashed()).toBe(false);
  server.answers[profileOf(1)] = new Answer(400, {});
  await choose(selectIn(0, COLUMN.badge), '"jiTeam"');
  expect(hasCrashed()).toBe(true);
});

const UPGRADE = "POST /v1/admin/billing/subscription/upgrade";
const upgradeBody = `{"plan_type":"individual-pro-annually","user_id":"${makeUser(1).id}"}`;

it("upgrades a plan after a yes, reads the list and says so", async () => {
  await open([makeUser(1, { planType: "individual-basic-annually", subscriptionStatus: "Active" }), makeUser(2, { planType: "individual-pro-annually", subscriptionStatus: "Active" })]);
  server.answers[UPGRADE] = null;
  takeSent(server);
  expect(optionsOf(selectIn(0, COLUMN.upgrade))).toEqual(["", "Individual Pro Annual"]);
  expect(cell(1, COLUMN.upgrade).childElementCount).toBe(0);
  await choose(selectIn(0, COLUMN.upgrade), "individual-pro-annually");
  expect(document.querySelector("dialog")?.textContent).toContain("Are you sure you want to upgrade the plan?");
  await press(buttonOf("Cancel"));
  expect(shownText(selectIn(0, COLUMN.upgrade))).toBe("");
  expect(takeSent(server)).toEqual([]);
  await choose(selectIn(0, COLUMN.upgrade), "individual-pro-annually");
  await press(buttonOf("Yes"));
  expect(takeSent(server)).toEqual([`${UPGRADE} ${upgradeBody}`, `${BROWSE}?page=0&${ACTIVE}`]);
  expect(toastTexts().at(-1)).toBe("Plan upgraded");
});

it("shows why an upgrade failed, and crashes on the empty choice (PB-Q-admin-people-18)", async () => {
  await open([makeUser(1, { planType: "individual-basic-annually", subscriptionStatus: "Active" })]);
  server.answers[UPGRADE] = new Answer(400, "NoActiveSubscription");
  takeSent(server);
  await choose(selectIn(0, COLUMN.upgrade), "individual-pro-annually");
  await press(buttonOf("Yes"));
  expect(takeSent(server)).toEqual([`${UPGRADE} ${upgradeBody}`]);
  expect(shownText(selectIn(0, COLUMN.upgrade))).toBe("Individual Pro Annual");
  const uncaught = vi.fn((event: ErrorEvent) => event.preventDefault());
  window.addEventListener("error", uncaught);
  await choose(selectIn(0, COLUMN.upgrade), "");
  window.removeEventListener("error", uncaught);
  expect(uncaught).toHaveBeenCalledTimes(1);
  expect(hasCrashed()).toBe(true);
});

it("overrides a tier after a yes; after a no the box is empty (PB-Q-admin-people-22)", async () => {
  await open([makeUser(1, { tierOverride: "Pro" })]);
  const path = `PATCH /v1/admin/users/${makeUser(1).id}/tier-override`;
  server.answers[path] = null;
  takeSent(server);
  await choose(selectIn(0, COLUMN.tier), "Basic");
  await press(buttonOf("Cancel"));
  expect(shownText(selectIn(0, COLUMN.tier))).toBe("");
  await choose(selectIn(0, COLUMN.tier), "Pro");
  await press(buttonOf("Yes"));
  await choose(selectIn(0, COLUMN.tier), "");
  await press(buttonOf("Yes"));
  expect(takeSent(server)).toEqual([`${path} "Pro"`, `${path} null`]);
  expect(toastTexts().at(-1)).toBe("Tier overridden");
});

it("turns ClassMate on, and puts the box back when it is refused", async () => {
  await open([makeUser(1)]);
  const path = `PUT /v1/admin/users/${makeUser(1).id}/classmate`;
  const box = (): HTMLInputElement => get("input", HTMLInputElement, cell(0, COLUMN.classMate));
  server.answers[path] = new Answer(500, {});
  takeSent(server);
  await press(box());
  expect(box().checked).toBe(false);
  server.answers[path] = null;
  await press(box());
  expect(box().checked).toBe(true);
  expect(toastTexts().at(-1)).toBe("ClassMate turned on");
  await press(box());
  expect(toastTexts().at(-1)).toBe("ClassMate turned off");
  expect(takeSent(server)).toEqual([true, true, false].map((enabled) => `${path} {"enabled":${enabled}}`));
});

it("drops the answer to an action when the next one starts (PB-Q-admin-people-51)", async () => {
  await open([makeUser(1), makeUser(2)]);
  let release = (): void => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  server.answers[`PUT /v1/admin/users/${makeUser(1).id}/classmate`] = new Answer(500, {}, held);
  server.answers[`PUT /v1/admin/users/${makeUser(2).id}/classmate`] = null;
  await press(cell(0, COLUMN.classMate).querySelector("input"));
  await press(cell(1, COLUMN.classMate).querySelector("input"));
  release();
  await settle();
  expect([0, 1].map((row) => get("input", HTMLInputElement, cell(row, COLUMN.classMate)).checked)).toEqual([true, true]);
});

it("offers the actions that fit the user", async () => {
  await open([makeUser(1), makeUser(2, { loginType: "Google", accountId: "c" }), makeUser(3, { blocked: true }), SELF]);
  expect(rows().map((_, row) => optionsOf(selectIn(row, COLUMN.actions)))).toEqual([
    ["Actions*", "Impersonate", "Reset password"],
    ["Actions*", "Impersonate", "Switch to password", "Clear account"],
    ["Actions*", "Impersonate*", "Reset password*"],
    ["Actions*", "Impersonate*", "Reset password"],
  ]);
});

it("switches to a password after a yes, then asks for the list again", async () => {
  await open([makeUser(1, { loginType: "Google" })]);
  const path = `PUT /v1/admin/users/${makeUser(1).id}/basic-auth`;
  server.answers[path] = null;
  takeSent(server);
  await choose(selectIn(0, COLUMN.actions), "switch_to_email");
  expect(document.querySelector("dialog")?.textContent).toContain("Are you sure you want to switch this user to a password login?");
  await press(buttonOf("Cancel"));
  expect(shownText(selectIn(0, COLUMN.actions))).toBe("Actions");
  await choose(selectIn(0, COLUMN.actions), "switch_to_email");
  await press(buttonOf("Switch"));
  expect(takeSent(server)).toEqual([path, `${BROWSE}?page=0&${ACTIVE}`]);
  expect(toastTexts().at(-1)).toBe("User switched to password login");
});

it("clears an account and goes back to the last search, also after a failure (PB-Q-admin-people-09, -25)", async () => {
  await open([makeUser(1, { accountId: "c" })]);
  await search("dana");
  await search("");
  server.answers[accountOf(1)] = new Answer(404, { NotFound: "No account" });
  takeSent(server);
  await choose(selectIn(0, COLUMN.actions), "clear_account");
  await press(buttonOf("Clear account"));
  expect(toastTexts().at(-1)).toBe("Error: No account");
  expect(takeSent(server)).toEqual([accountOf(1), `${SEARCH}?q=dana&page=0&${ACTIVE}`]);
});

it("sends a mail for a new password", async () => {
  await open([makeUser(1)]);
  const path = `POST /v1/admin/users/${makeUser(1).id}/password-reset`;
  takeSent(server);
  await choose(selectIn(0, COLUMN.actions), "send_password_reset");
  expect(toastTexts().at(-1)).toBe("Error when communicating with server");
  server.answers[path] = null;
  await choose(selectIn(0, COLUMN.actions), "send_password_reset");
  expect(toastTexts().at(-1)).toBe("Password reset email sent");
  expect(shownText(selectIn(0, COLUMN.actions))).toBe("Actions");
  expect(takeSent(server)).toEqual([path, path]);
});

it("becomes another user: the token is stored before the page changes", async () => {
  await open([makeUser(1)]);
  const path = `POST /v1/admin/session/user/${makeUser(1).id}`;
  server.answers[path] = { csrf: "made-up" };
  takeSent(server);
  await choose(selectIn(0, COLUMN.actions), "impersonate");
  expect(takeSent(server)).toEqual([path]);
  expect(window.localStorage.getItem("X-CSRF")).toBe("made-up");
  window.localStorage.clear();
});
