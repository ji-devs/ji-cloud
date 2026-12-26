// The user bundle's router and the login page behind it, against a stubbed fetch and a stubbed navigation.
import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { initUser, setUser } from "../../lib/auth";
import { goToUrl } from "../../lib/routes";
import { error as toastError } from "../../ui/toasts/toasts";
import { UserRouter } from "./router";
import { makeProfile } from "./testing";

vi.mock(import("../../ui/toasts/toasts"), { spy: true });

const page = vi.hoisted(() => ({ assigned: new Array<string>() }));
vi.mock("../../lib/auth", async (original) => {
  const auth = await original<typeof import("../../lib/auth")>();
  return { ...auth, createBrowserAuthEnv: () => ({ ...auth.createBrowserAuthEnv(), assign: (href: string) => page.assigned.push(href) }) };
});

interface Sent {
  readonly path: string;
  readonly method: string;
  readonly authorization: string | null;
  readonly body: string;
}
let sent: Sent[] = [];
let answer: () => Response | Promise<Response> = () => new Response("{}", { status: 500 });
let dispose: (() => void) | undefined;

beforeEach(async () => {
  await initUser({ client: { withAuth: () => Promise.reject(new Error("unused")), withAuthStatus: () => Promise.resolve({ result: { ok: false, error: { kind: "Connection" } }, status: 401 }) } });
  sent = [];
  page.assigned.length = 0;
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    const { pathname, search } = new URL(request.url);
    sent.push({ path: `${pathname}${search}`, method: request.method, authorization: request.headers.get("Authorization"), body: await request.text() });
    return answer();
  });
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  flush();
  document.body.innerHTML = "";
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const json = (status: number, body: unknown) => () => new Response(JSON.stringify(body), { status });

function open(url: string): void {
  goToUrl(url);
  flush();
  const root = document.createElement("div");
  document.body.appendChild(root);
  dispose = render(() => <UserRouter />, root);
  flush();
}

function find<T extends Element = HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (element === null) throw new Error(`no ${selector}`);
  return element;
}

function byText(text: string, selector = "button"): HTMLElement {
  const element = [...document.querySelectorAll<HTMLElement>(selector)].find((e) => e.textContent.trim() === text);
  if (element === undefined) throw new Error(`no ${selector} "${text}"`);
  return element;
}

function type(input: HTMLInputElement, value: string): void {
  input.value = value;
  input.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true }));
  flush();
}

const email = () => find<HTMLInputElement>('[data-testid="login.email"]');
const password = () => find<HTMLInputElement>('[data-testid="login.password"]');
const submit = () => {
  find('[data-testid="login.submit"]').click();
  flush();
};
async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 5));
  flush();
}
const pageText = () => document.body.textContent;

it("signs in with basic auth, saves the token and goes to the redirect", async () => {
  answer = json(200, { login: { csrf: "token-1" } });
  open("/user/login?redirect=%2Fasset%2Fedit%2Fjig-gallery");
  type(email(), " user@example.org ");
  type(password(), "secret");
  submit();
  await settle();
  expect(sent).toHaveLength(1);
  expect(sent[0]?.path).toBe("/v1/session");
  expect(sent[0]?.method).toBe("POST");
  expect(sent[0]?.authorization).toBe(`Basic ${btoa("user@example.org:secret")}`);
  expect(localStorage.getItem("X-CSRF")).toContain("token-1");
  expect(page.assigned).toEqual([`${window.location.origin}/asset/edit/jig-gallery`]);
});

it("shows the email's error only after a submit, and then follows the input; nothing is sent", async () => {
  open("/user/login");
  type(email(), "user");
  expect(pageText()).not.toContain("Invalid email");
  submit();
  await settle();
  expect(pageText()).toContain("Invalid email");
  type(email(), "user@example.org");
  expect(pageText()).not.toContain("Invalid email");
  expect(sent).toHaveLength(0);
});

it("asks for a missing password and sends nothing", async () => {
  open("/user/login");
  type(email(), "user@example.org");
  submit();
  await settle();
  expect(pageText()).toContain("Please enter your password");
  expect(sent).toHaveLength(0);
  type(password(), "x");
  expect(pageText()).not.toContain("Please enter your password");
});

it("marks both fields after a wrong combination, until one of them changes", async () => {
  answer = json(401, {});
  open("/user/login");
  type(email(), "user@example.org");
  type(password(), "wrong");
  submit();
  await settle();
  const message = "Invalid email or password combination";
  expect(pageText().split(message)).toHaveLength(3);
  type(password(), "x");
  expect(pageText()).not.toContain(message);
  expect(page.assigned).toEqual([]);
});

it.each([
  ["the server fails", json(500, {})],
  ["there is no connection", () => Promise.reject(new TypeError("Failed to fetch"))],
])("does not blame the password when %s", async (_name, failure) => {
  answer = json(401, {});
  open("/user/login");
  type(email(), "user@example.org");
  type(password(), "wrong");
  submit();
  await settle();
  expect(pageText()).toContain("Invalid email or password");
  answer = failure;
  submit();
  await settle();
  expect(pageText()).toContain("We couldn’t log you in.");
  expect(pageText()).not.toContain("Invalid email or password");
});

it("sends who has not confirmed the email there", async () => {
  answer = json(200, { register: { csrf: "token-2", needs_email_verification: true } });
  open("/user/login");
  type(email(), "user@example.org");
  type(password(), "secret");
  submit();
  await settle();
  expect(localStorage.getItem("X-CSRF")).toContain("token-2");
  expect(window.location.pathname).toBe("/user/send-email-confirmation/user@example.org");
  expect(page.assigned).toEqual([]);
});

it("asks for Google's URL and goes there; a failure leaves the page", async () => {
  answer = json(200, { url: "https://accounts.example/o" });
  open("/user/login");
  byText("Log in with Google", '[data-component="ButtonGoogle"]').click();
  await settle();
  expect(sent[0]?.path).toBe("/v1/session/oauth/url/google/login");
  expect(page.assigned).toEqual(["https://accounts.example/o"]);
  answer = json(500, {});
  byText("Log in with Google", '[data-component="ButtonGoogle"]').click();
  await settle();
  expect(page.assigned).toHaveLength(1);
  expect(vi.mocked(toastError)).toHaveBeenCalledTimes(1);
});

it("shows the alert only for basic_tried_oauth", () => {
  open("/user/login?basic_tried_oauth=true");
  expect(find('[data-slot="alert"]').textContent).toContain("try logging in with a password");
  dispose?.();
  document.body.innerHTML = "";
  open("/user/no-auth");
  expect(document.querySelector('[data-slot="alert"]')).toBeNull();
  expect(email()).toBeTruthy();
});

it("says so when an account was refused a page", () => {
  setUser(makeProfile({}));
  open("/user/no-auth");
  expect(find('[data-slot="alert"]').textContent).toContain("Your account isn’t allowed to open that page.");
  expect(find('[data-slot="alert"] a').getAttribute("href")).toBe("/");
});

it("Enter in a field logs in, once until the answer comes", async () => {
  open("/user/login");
  type(email(), "user@example.org");
  type(password(), "secret");
  password().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  password().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, repeat: true }));
  password().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  await settle();
  expect(sent).toHaveLength(1);
});

it("mounts the page again on every URL change", () => {
  open("/user/login");
  type(email(), "user@example.org");
  const before = email();
  goToUrl("/user/login?redirect=x");
  flush();
  expect(email()).not.toBe(before);
  expect(email().value).toBe("");
});

it.each(["/user/nothing-here", "/user/send-email-confirmation/x"])("says that %s is no page", (url) => {
  open(url);
  expect(pageText()).toContain("We can’t find this page");
  expect(find("main").querySelector('[data-component="UserLogin"]')).toBeNull();
});

it("sends the reset email, says so, and is empty again when reopened", async () => {
  answer = () => new Response(null, { status: 204 });
  open("/user/login");
  byText("Forgot your password?").click();
  flush();
  await settle();
  const field = () => find<HTMLInputElement>('form input[name="email"]');
  const send = () => byText("Reset password");
  expect(send().hasAttribute("disabled")).toBe(true);
  type(field(), "user@example.org");
  expect(send().hasAttribute("disabled")).toBe(false);
  send().click();
  await settle();
  expect(sent).toHaveLength(1);
  expect(sent[0]?.body).toBe(JSON.stringify({ email: "user@example.org" }));
  expect(pageText()).toContain("Check your inbox");
  byText("Dismiss").click();
  flush();
  expect(pageText()).not.toContain("Check your inbox");
  byText("Forgot your password?").click();
  flush();
  await settle();
  expect(field().value).toBe("");
});

it("closes the reset dialog with Escape and with a click beside it", async () => {
  open("/user/login");
  const reopen = async (): Promise<void> => {
    byText("Forgot your password?").click();
    flush();
    await settle();
    expect(document.querySelectorAll("form")).toHaveLength(1);
  };
  await reopen();
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  flush();
  expect(document.querySelector("form")).toBeNull();
  await reopen();
  find('[data-component="DialogBackdrop"]').click();
  flush();
  expect(document.querySelector("form")).toBeNull();
});

it("says when the reset email could not be sent, and can try again", async () => {
  answer = json(500, {});
  open("/user/login");
  byText("Forgot your password?").click();
  flush();
  await settle();
  type(find<HTMLInputElement>('form input[name="email"]'), "user@example.org");
  // A second press while the first request runs sends nothing.
  byText("Reset password").click();
  byText("Reset password").click();
  await settle();
  expect(sent).toHaveLength(1);
  expect(pageText()).toContain("We couldn’t send the email. Please try again in a moment.");
  answer = () => new Response(null, { status: 204 });
  byText("Reset password").click();
  await settle();
  expect(pageText()).toContain("Check your inbox");
});

it("starts an empty reset dialog when the button is pressed while one is open, also after a sent email", async () => {
  answer = () => new Response(null, { status: 204 });
  open("/user/login");
  const press = async (): Promise<void> => {
    byText("Forgot your password?").click();
    flush();
    await settle();
  };
  await press();
  const field = () => find<HTMLInputElement>('form input[name="email"]');
  const first = field();
  type(first, "user@example.org");
  await press();
  expect(first.isConnected).toBe(false);
  expect(document.querySelectorAll('[data-component="PopupBody"]')).toHaveLength(1);
  expect(field().value).toBe("");
  expect(byText("Reset password").hasAttribute("disabled")).toBe(true);
  type(field(), "user@example.org");
  byText("Reset password").click();
  await settle();
  expect(pageText()).toContain("Check your inbox");
  await press();
  expect(pageText()).not.toContain("Check your inbox");
  expect(field().value).toBe("");
});

it("submits the reset form with Enter without the button's check", async () => {
  answer = () => new Response(null, { status: 204 });
  open("/user/login");
  byText("Forgot your password?").click();
  flush();
  await settle();
  const form = find("form");
  const event = new SubmitEvent("submit", { bubbles: true, cancelable: true });
  form.dispatchEvent(event);
  await settle();
  expect(event.defaultPrevented).toBe(true);
  expect(sent[0]?.body).toBe(JSON.stringify({ email: "" }));
});
