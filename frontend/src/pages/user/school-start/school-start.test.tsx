import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getUser } from "../../../lib/auth";
import { byText, click, mount, stubBrowser, unmountAll } from "../../../ui/overlay/testing";
import { makeProfile, requests, settle, signIn, stubApi, type Answers } from "../testing";
import { SchoolStartPage } from "./school-start";

const mocks = vi.hoisted(() => ({ toasts: new Array<string>(), redirected: new Array<unknown>() }));
vi.mock("../../../ui/toasts/toasts", async (original) => (await import("../testing")).recordToasts(await original(), mocks.toasts));
vi.mock("../../../lib/routes", async (original) => ({
  ...(await original<typeof import("../../../lib/routes")>()),
  redirect: (route: unknown) => mocks.redirected.push(route),
}));

const CREATE = "POST /v1/schools";
const PROFILE = "GET /v1/user/me/profile";
let answers: Answers;
let sent: ReturnType<typeof stubApi>;

beforeEach(() => {
  stubBrowser();
  mocks.toasts.length = 0;
  mocks.redirected.length = 0;
  history.replaceState(null, "", "/user/school-start/school-level-1-monthly");
  answers = { [CREATE]: [201, null], [PROFILE]: [200, makeProfile({ given_name: "Fresh" })] };
  sent = stubApi(answers);
});
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

const open = (): void => void mount(() => <SchoolStartPage planType="SchoolLevel1Monthly" promo="SPRING" />);
const name = (): HTMLInputElement => {
  const input = document.querySelector<HTMLInputElement>('[data-testid="schoolStart.name"]');
  if (input === null) throw new Error("no name");
  return input;
};
const url = (): string => `${location.pathname}${location.search}`;

it("creates the school with the user's email and goes on to the payment", async () => {
  await signIn(makeProfile({ organization: "Oak", location: '{"input":"Haifa"}' }));
  open();
  expect(name().value).toBe("Oak");
  expect(document.querySelector<HTMLInputElement>('[data-testid="schoolStart.location"]')?.value).toBe("Haifa");
  name().value = "Oak School";
  name().dispatchEvent(new InputEvent("input", { bubbles: true, composed: true }));
  flush();
  click(byText("Continue"));
  await settle();
  expect(sent.map(({ request, body }) => [request, body])).toEqual([
    [CREATE, '{"name":"Oak School","email":"uma@example.org","location":"{\\"input\\":\\"Haifa\\"}"}'],
    [PROFILE, ""],
  ]);
  expect([getUser()?.given_name, url()]).toEqual(["Fresh", "/user/subscribe-1/school-level-1-monthly?promo=SPRING"]);
});

it("needs a name, sends one request, and leaves an unknown location out", async () => {
  await signIn(makeProfile());
  open();
  click(byText("Continue"));
  await settle();
  expect(sent).toEqual([]);
  name().value = "Oak";
  name().dispatchEvent(new InputEvent("input", { bubbles: true, composed: true }));
  flush();
  click(byText("Continue"));
  flush();
  click(byText("Continue"));
  await settle();
  expect(requests(sent)).toEqual([CREATE, PROFILE]);
  expect(sent[0]?.body).toBe('{"name":"Oak","email":"uma@example.org"}');
});

it("a refusal is a toast, and the page stays", async () => {
  answers[CREATE] = [400, "UserHasAccount"];
  await signIn(makeProfile({ organization: "Oak" }));
  open();
  click(byText("Continue"));
  await settle();
  expect([requests(sent), mocks.toasts, url()]).toEqual([[CREATE], ["error: Error: User already has an existing account"], "/user/school-start/school-level-1-monthly"]);
});

it("signed out, shows nothing and goes to the sign-in page", async () => {
  await signIn(null);
  open();
  expect([mocks.redirected, document.querySelector("h1")]).toEqual([[{ User: "NoAuth" }], null]);
});
