import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setLimits } from "../../../lib/limits";
import { byText, click, mount, stubBrowser, unmountAll } from "../../../ui/overlay/testing";
import { hasCrashed, makeProfile, makeSummary, requests, SCHOOL, settle, signIn, stubApi, uuid, type Answers } from "../testing";
import { SchoolEndPage } from "./school-end";

const mocks = vi.hoisted(() => ({ upload: vi.fn(), toasts: new Array<string>() }));
vi.mock("../../../ui/toasts/toasts", async (original) => (await import("../testing")).recordToasts(await original(), mocks.toasts));
vi.mock("../../../lib/image-upload", () => ({ uploadUserImage: mocks.upload }));

const UPDATE = `PUT /v1/schools/${SCHOOL}`;
const READ = `GET /v1/schools/${SCHOOL}`;
const SAVED = { id: SCHOOL, school_name: "Etz Chaim", email: "a@example.org", website: "old.example", description: "Old", organization_type: "Other", profile_image: uuid(61) };
let answers: Answers;
let sent: ReturnType<typeof stubApi>;

beforeEach(async () => {
  stubBrowser();
  setLimits({});
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:logo");
  mocks.upload.mockReset();
  mocks.toasts.length = 0;
  history.replaceState(null, "", "/user/school-end");
  answers = { [READ]: [200, { school: { id: SCHOOL }, account: null, users: [] }], [UPDATE]: [204] };
  sent = stubApi(answers);
  await signIn(makeProfile({ account_summary: makeSummary({ school_id: SCHOOL }) }));
});
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const field = <T extends HTMLInputElement | HTMLTextAreaElement>(testId: string): T => {
  const element = document.querySelector<T>(`[data-testid="${testId}"]`);
  if (element === null) throw new Error(`no ${testId}`);
  return element;
};
const type = (testId: string, value: string): void => {
  field(testId).value = value;
  field(testId).dispatchEvent(new InputEvent("input", { bubbles: true, composed: true }));
  flush();
};
const pick = (...files: File[]): void => {
  Object.defineProperty(field("schoolEnd.logo"), "files", { configurable: true, value: files });
  field("schoolEnd.logo").dispatchEvent(new Event("change", { bubbles: true }));
  flush();
};
const url = (): string => `${location.pathname}${location.search}`;

it("uploads the logo and saves the four fields, then welcomes the user", async () => {
  mocks.upload.mockResolvedValue({ ok: true, value: uuid(60) });
  mount(() => <SchoolEndPage />);
  await settle();
  type("schoolEnd.website", "www.oak.example");
  type("schoolEnd.description", "We learn");
  const logo = new File(["x"], "logo.png", { type: "image/png" });
  pick(logo);
  click(document.querySelector<HTMLElement>('[data-testid="schoolEnd.organizationType"] [data-slot="anchor"]') ?? document.body);
  click([...document.querySelectorAll<HTMLElement>('[role="option"]')].find((option) => option.textContent.trim() === "Synagogue") ?? document.body);
  click(byText("Done"));
  await settle();
  expect(mocks.upload.mock.calls[0]?.slice(0, 3)).toEqual(["UserProfile", logo, null]);
  expect(sent.map(({ request, body }) => [request, body])).toEqual([
    [READ, ""],
    [UPDATE, `{"description":"We learn","website":"https://www.oak.example","organization_type":"Synagogue","profile_image":"${uuid(60)}"}`],
  ]);
  expect(url()).toBe("/user/welcome");
});

it("shows what is saved, and saves only what was changed", async () => {
  answers[READ] = [200, { school: SAVED, account: null, users: [] }];
  mount(() => <SchoolEndPage />);
  await settle();
  expect([field("schoolEnd.website").value, field("schoolEnd.description").value]).toEqual(["old.example", "Old"]);
  type("schoolEnd.website", " \u0085");
  click(byText("Done"));
  await settle();
  expect(sent.slice(1).map(({ request, body }) => [request, body])).toEqual([[UPDATE, '{"website":null}']]);
});

it("saves nothing when nothing was changed, also when what is saved could not be read", async () => {
  answers[READ] = [500, {}];
  mount(() => <SchoolEndPage />);
  await settle();
  click(byText("Done"));
  await settle();
  expect([requests(sent), url()]).toEqual([[READ], "/user/welcome"]);
});

it("a logo that is refused, or taken out again, takes the first one back", async () => {
  mount(() => <SchoolEndPage />);
  await settle();
  pick(new File(["x"], "logo.png", { type: "image/png" }));
  pick(new File(["x"], "logo.txt", { type: "text/plain" }));
  click(byText("Done"));
  await settle();
  expect(mocks.upload).not.toHaveBeenCalled();
});

it("skips", async () => {
  mount(() => <SchoolEndPage />);
  await settle();
  click(byText("Skip this step"));
  await settle();
  expect([requests(sent), url()]).toEqual([[READ], "/user/welcome"]);
});

it("a failed save stays on the page and can be tried again", async () => {
  answers[UPDATE] = [500, {}];
  mount(() => <SchoolEndPage />);
  await settle();
  type("schoolEnd.website", "new.example");
  click(byText("Done"));
  await settle();
  expect([hasCrashed(), url()]).toEqual([false, "/user/school-end"]);
  expect(mocks.toasts).toHaveLength(1);
  type("schoolEnd.website", "not a url");
  click(byText("Done"));
  await settle();
  expect(mocks.toasts[1]).toContain("Please check the address of the website");
  expect(byText("Done").closest("button")?.disabled).toBe(false);
});

it("a user without a school goes on to the welcome page", async () => {
  await signIn(makeProfile());
  mount(() => <SchoolEndPage />);
  await settle();
  expect([hasCrashed(), url()]).toEqual([false, "/user/welcome"]);
});
