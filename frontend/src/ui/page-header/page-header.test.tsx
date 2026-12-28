import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fixtures, type UserProfile } from "../../contract/index";
import { initUser, setUser } from "../../lib/auth";
import { showBetaTooltipOnce } from "./beta-tooltip";
import { PageHeader, type PageLink } from "./page-header";

const page = vi.hoisted(() => ({ assigned: new Array<string>(), alerts: new Array<string>(), limits: new Array<string>(), soon: new Array<string>(), classMate: false }));
vi.mock("../paywall-dialog/paywall-dialog", () => ({
  dialogLimit: (message: string) => page.limits.push(message),
  dialogComingSoon: (message: string) => page.soon.push(message),
}));
vi.mock("../../lib/auth", async (original) => {
  const auth = await original<typeof import("../../lib/auth")>();
  return {
    ...auth,
    createBrowserAuthEnv: () => ({
      ...auth.createBrowserAuthEnv(),
      assign: (href: string) => page.assigned.push(href),
      alert: (message: string) => page.alerts.push(message),
    }),
  };
});

vi.mock("../../lib/visibility", () => ({ isFeatureVisible: () => page.classMate }));

let dispose: (() => void) | undefined;
let mediaChanged: (() => void) | undefined;
let apiStatus = 204;

beforeEach(async () => {
  page.assigned.length = 0;
  page.alerts.length = 0;
  page.limits.length = 0;
  page.soon.length = 0;
  apiStatus = 204;
  page.classMate = false;
  vi.stubGlobal("matchMedia", () => ({
    addEventListener: (_type: string, listener: () => void) => (mediaChanged = listener),
    removeEventListener: () => (mediaChanged = undefined),
  }));
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("fetch", () => Promise.resolve(new Response(apiStatus === 204 ? null : "{}", { status: apiStatus })));
  await initUser({ client: { withAuth: () => Promise.reject(new Error("unused")), withAuthStatus: () => Promise.resolve({ result: { ok: false, error: { kind: "Connection" } }, status: 401 }) } });
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
  localStorage.clear();
  vi.unstubAllGlobals();
});

function open(user: Partial<UserProfile> | null, activePage?: PageLink): void {
  setUser(user === null ? null : { ...fixtures.r2UserProfileListsFull, scopes: [], ...user });
  flush();
  const root = document.createElement("div");
  document.body.appendChild(root);
  dispose = render(() => <PageHeader {...(activePage === undefined ? {} : { activePage })} />, root);
  flush();
}

function find<T extends Element = HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (element === null) throw new Error(`no ${selector}`);
  return element;
}

function click(element: Element): MouseEvent {
  const event = new MouseEvent("click", { bubbles: true, cancelable: true, composed: true });
  // jsdom cannot follow a link.
  document.addEventListener("click", (e) => { event.defaultPrevented || e.preventDefault(); }, { once: true });
  element.dispatchEvent(event);
  flush();
  return event;
}

const menuButton = () => find<HTMLButtonElement>("nav > button");
const expanded = () => menuButton().getAttribute("aria-expanded");
const links = (slot: string) => [...document.querySelectorAll<HTMLAnchorElement>(`a[data-slot="${slot}"]`)];
const text = (element: Element) => element.textContent.trim();

it("opens the navigation with the menu button and closes it with Escape, a link, an outside press and a width change", () => {
  open(null);
  expect(expanded()).toBe("false");
  click(menuButton());
  expect(expanded()).toBe("true");
  find("nav").dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  flush();
  expect(expanded()).toBe("false");
  expect(document.activeElement).toBe(menuButton());

  for (const close of [
    () => click(find('[data-slot="links"] a')),
    () => document.body.dispatchEvent(new Event("pointerdown", { bubbles: true })),
    () => document.body.dispatchEvent(new Event("focusin", { bubbles: true })),
    () => mediaChanged?.(),
  ]) {
    click(menuButton());
    expect(expanded()).toBe("true");
    find("nav").dispatchEvent(new Event("pointerdown", { bubbles: true }));
    flush();
    expect(expanded()).toBe("true");
    close();
    flush();
    expect(expanded()).toBe("false");
  }
});

it("names the navigation it controls", () => {
  open(null);
  const id = menuButton().getAttribute("aria-controls") ?? "";
  expect(document.getElementById(id)?.querySelectorAll("a")).toHaveLength(5);
});

it("offers Sign up and Login to a signed-out visitor; Login comes back to the page", () => {
  window.history.replaceState(null, "", "/home/pricing?x=1");
  open(null);
  const login = [...document.querySelectorAll('[data-slot="user"] a')].find((a) => text(a) === "Login");
  if (!(login instanceof HTMLAnchorElement)) throw new Error("no login");
  const back = (): string | null => new URL(login.href).searchParams.get("redirect");
  expect(back()).toBe("/home/pricing?x=1");
  // Another page under the same header.
  window.history.replaceState(null, "", "/home/pricing/school");
  login.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  expect(back()).toBe("/home/pricing/school");
  expect(document.querySelector('[data-testid="header.profile"]')).toBeNull();
});

it("shows the profile menu, and Admin only with the Admin scope", () => {
  open({ given_name: "Ada" });
  expect(find('[data-testid="header.profile"]').textContent).toContain("Ada");
  expect(links("admin")).toHaveLength(0);
  dispose?.();
  open({ scopes: ["Admin"] });
  expect(links("admin")).toHaveLength(1);
  expect(find('[data-component="PageHeader"]').hasAttribute("data-admin")).toBe(true);
});

it.each([
  [["ClassMate"], true],
  [["Admin"], true],
  [["Resources"], false],
] as const)("with the scopes %j the menu has ClassMate between My classes and My likes: %s", (scopes, isOpen) => {
  open({ scopes: [...scopes] });
  expect(links("user-links").map(text)).toEqual(["My JIGs", "My playlists", "My resources", "My classes", "ClassMate", "My likes", "My pictures"]);
  const link = links("user-links")[4];
  expect([link?.getAttribute("href"), link?.target]).toEqual([isOpen ? "/classroom" : null, "_top"]);
  expect(link?.querySelector<HTMLElement>('[data-component="FaIcon"]')?.dataset["icon"]).toBe("fa-light fa-chalkboard-user");
  if (link === undefined) throw new Error("no ClassMate link");
  // `click` stops the browser's own step after the page had its say.
  expect(click(link).defaultPrevented && page.soon.length === 0).toBe(isOpen);
  expect(page.soon.map((message) => message.includes("ClassMate is coming soon!"))).toEqual(isOpen ? [] : [true]);
});

it("every teacher has ClassMate where an admin shows it", () => {
  page.classMate = true;
  open({});
  expect(links("user-links")[4]?.getAttribute("href")).toBe("/classroom");
});

it("follows a change of the user", () => {
  open({ given_name: "Ada" });
  setUser({ ...fixtures.r2UserProfileListsFull, given_name: "Grace" });
  flush();
  expect(find('[data-testid="header.profile"]').textContent).toContain("Grace");
});

it("answers My classes with the paywall on a free plan", () => {
  open({
    account_summary: {
      account_id: null,
      school_id: null,
      school_name: null,
      plan_type: null,
      plan_tier: "Free",
      overridden: false,
      subscription_status: null,
      is_admin: false,
      overdue: false,
      verified: true,
    },
  });
  const classes = links("user-links").find((a) => text(a) === "My classes");
  if (classes === undefined) throw new Error("no classes link");
  expect(classes.getAttribute("href")).toBeNull();
  click(classes);
  expect(page.limits).toHaveLength(1);
  expect(page.limits[0]).toContain("Upgrade now for UNLIMITED sharing options.");
});

it("logs out to the login page, and alerts when the server refuses", async () => {
  open({});
  const logout = () => click(find('[data-slot="logout"] button'));
  logout();
  await new Promise((resolve) => setTimeout(resolve, 5));
  expect(page.assigned).toHaveLength(1);
  apiStatus = 500;
  logout();
  await new Promise((resolve) => setTimeout(resolve, 5));
  expect(page.alerts).toEqual(["Error logging out!"]);
  expect(page.assigned).toHaveLength(1);
});

it("closes the profile menu with Escape", () => {
  open({ given_name: "Ada" });
  const isMenuOpen = () => find('[data-slot="anchor"]').hasAttribute("data-open");
  click(find('[data-slot="anchor"]'));
  expect(isMenuOpen()).toBe(true);
  find('[data-slot="anchor"]').dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  flush();
  expect(isMenuOpen()).toBe(false);
});

it("shows the Student Code tab on the home page only", () => {
  open(null, "home");
  expect(document.querySelector('[data-slot="student-code"]')).not.toBeNull();
  dispose?.();
  open(null, "create");
  expect(document.querySelector('[data-slot="student-code"]')).toBeNull();
});

it("marks the beta tooltip as shown once per storage", () => {
  const storage = { ok: true, value: localStorage } as const;
  expect(showBetaTooltipOnce(storage)).toBe(true);
  expect(localStorage.getItem("beta-tooltip")).toBe("hidden");
  expect(showBetaTooltipOnce(storage)).toBe(false);
  expect(showBetaTooltipOnce({ ok: false, error: "none" })).toBe(false);
});

it("the greeting, the space and the name are text nodes of their own", () => {
  open({ given_name: "Dana" });
  const main = [...document.querySelectorAll('[data-slot="anchor"] > span')].find((element) => element.textContent.startsWith("Shalom"));
  expect([...(main?.childNodes ?? [])].map((node) => node.textContent).filter((text) => text !== "")).toEqual(["Shalom", " ", "Dana"]);
});
