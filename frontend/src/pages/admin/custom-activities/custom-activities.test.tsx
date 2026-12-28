import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { AdminHtmlPackage, HtmlPackageLimitsResponse, HtmlPackagePromptResponse } from "../../../contract/index";
import { get, mount, stubBrowser } from "../../../ui/overlay/testing";
import { Answer, buttonOf, choose, cleanUp, press, settle, startServer, takeSent, toastTexts, type FakeServer } from "../users/testing";
import { CustomActivitiesPage } from "./custom-activities";

const ID = "00000000-0000-4000-8000-0000000000a1";
const PROMPT = "/v1/admin/html-package-prompt";
const LIST = "/v1/admin/html-package";
const LIMITS = "/v1/admin/html-package-limits";
const UNLIMITED: HtmlPackageLimitsResponse = { limits: { maxUploads: null, maxUserDollars: 5, maxTotalDollars: 50 }, recentCostMicroUsd: 1_230_000 };
const CREATED = "2026-12-01T12:00:00Z";
const VERSIONS: HtmlPackagePromptResponse = {
  text: "New rules",
  defaultText: "Original rules",
  versions: [
    { text: "New rules", createdAt: CREATED, authorName: "Dana" },
    { text: "Old rules", createdAt: CREATED, authorName: null },
  ],
};
const MAZE: AdminHtmlPackage = {
  id: ID, name: "Maze", isSource: false, status: "approved", reasons: [], summary: "A maze.", findings: ["Uses WebGL"],
  fileCount: 3, totalBytes: 2_500_000, costMicroUsd: 30_000, authorName: "Dana", createdAt: CREATED,
};

let server: FakeServer;
beforeEach(() => {
  stubBrowser();
  server = startServer();
  server.answers[`GET ${PROMPT}`] = VERSIONS;
  server.answers[`GET ${LIST}`] = { packages: [MAZE], pages: 1 };
  server.answers[`GET ${LIMITS}`] = UNLIMITED;
});
afterEach(() => {
  cleanUp();
  vi.unstubAllGlobals();
});

async function open(): Promise<void> {
  // The question opens there.
  const root = document.createElement("div");
  root.id = "root";
  document.body.appendChild(root);
  mount(() => <CustomActivitiesPage />);
  await settle();
  takeSent(server);
}
const box = (): HTMLTextAreaElement => get("textarea", HTMLTextAreaElement);
const alerts = (): (string | null)[] => [...document.querySelectorAll('[role="alert"]')].map((alert) => alert.textContent);
async function type(text: string): Promise<void> {
  box().value = text;
  box().dispatchEvent(new Event("input", { bubbles: true }));
  await settle();
}

it("saves the Safety Prompt, and only when it changed", async () => {
  await open();
  expect(box().value).toBe("New rules");
  expect(buttonOf("Save").hasAttribute("disabled")).toBe(true);
  await type("Newer rules");
  server.answers[`PUT ${PROMPT}`] = { ...VERSIONS, text: "Newer rules" };
  await press(buttonOf("Save"));
  expect(server.sent).toEqual([`PUT ${PROMPT} {"text":"Newer rules"}`]);
  expect(toastTexts().at(-1)).toBe("Safety Prompt saved");
  expect(buttonOf("Save").hasAttribute("disabled")).toBe(true);
});

it("puts an earlier version or the original in the box, without saving it", async () => {
  await open();
  await press(buttonOf("Put in the box"));
  expect(box().value).toBe("Old rules");
  await press(buttonOf("Go back to the original"));
  expect(box().value).toBe("Original rules");
  expect(server.sent).toEqual([]);
});

it("keeps the text after a failed save", async () => {
  await open();
  await type("Newer rules");
  server.answers[`PUT ${PROMPT}`] = new Answer(500, {});
  await press(buttonOf("Save"));
  expect(alerts()).toEqual([expect.stringContaining("Couldn't save the Safety Prompt: ")]);
  expect(box().value).toBe("Newer rules");
});

const limits = (): HTMLElement => get('[data-testid="customActivities.limits"]', HTMLElement);
const limitFields = (): HTMLInputElement[] => [...limits().querySelectorAll("input")];
async function typeLimit(index: number, text: string): Promise<void> {
  const field = limitFields()[index];
  if (field === undefined) throw new Error("no such field");
  field.value = text;
  field.dispatchEvent(new Event("input", { bubbles: true }));
  await settle();
}

it("sets a limit on uploads, and takes it away with an empty field", async () => {
  await open();
  expect(limitFields().map(({ value }) => value)).toEqual(["", "5", "50"]);
  expect(limitFields()[0]?.placeholder).toBe("No limit");
  expect(limits().textContent).toContain("Spent in the last 24 hours: about $1.23");
  expect(buttonOf("Save", limits()).hasAttribute("disabled")).toBe(true);
  await typeLimit(0, "1,000");
  server.answers[`PUT ${LIMITS}`] = { ...UNLIMITED, limits: { ...UNLIMITED.limits, maxUploads: 1000 } };
  await press(buttonOf("Save", limits()));
  expect(toastTexts().at(-1)).toBe("Daily limits saved");
  await typeLimit(0, "");
  server.answers[`PUT ${LIMITS}`] = UNLIMITED;
  await press(buttonOf("Save", limits()));
  expect(server.sent).toEqual([
    `PUT ${LIMITS} {"maxUploads":1000,"maxUserDollars":5,"maxTotalDollars":50}`,
    `PUT ${LIMITS} {"maxUploads":null,"maxUserDollars":5,"maxTotalDollars":50}`,
  ]);
});

it.each([[0, "many"], [0, "100001"], [1, ""], [2, "-1"], [2, "2.5"]])("saves no limit that can't be: field %i, %s", async (index, text) => {
  await open();
  await typeLimit(index, text);
  expect(limits().textContent).toContain("Use whole numbers");
  expect(buttonOf("Save", limits()).hasAttribute("disabled")).toBe(true);
});

it("says which one is a source", async () => {
  server.answers[`GET ${LIST}`] = { packages: [{ ...MAZE, isSource: true }], pages: 1 };
  await open();
  expect(get('[data-testid="customActivities.package"]', HTMLElement).textContent).toContain("Source of an activity · 3 files");
});

it("switches an activity off after a question", async () => {
  await open();
  const row = get('[data-testid="customActivities.package"]', HTMLElement);
  expect(row.textContent).toContain("3 files · 2.5 MB · checks $0.03 · Dec 1, 2026");
  server.answers[`PATCH ${LIST}/${ID}`] = new Answer(200, null);
  await press(buttonOf("Switch off", row));
  expect(server.sent).toEqual([]);
  server.answers[`GET ${LIST}`] = { packages: [{ ...MAZE, status: "disabled" }], pages: 1 };
  await press(buttonOf("Switch off", get("#root", HTMLElement)));
  expect(server.sent).toEqual([`PATCH ${LIST}/${ID} {"disabled":true}`, `GET ${LIST}?page=0`]);
  expect(buttonOf("Switch on")).toBeDefined();
});

it("shows the folders of one status, and checks a rejected one again", async () => {
  await open();
  server.answers[`GET ${LIST}`] = { packages: [{ ...MAZE, status: "rejected", reasons: ["It asks for a name."] }], pages: 1 };
  await choose(get("select", HTMLSelectElement), "rejected");
  expect(takeSent(server)).toEqual([`GET ${LIST}?status=rejected&page=0`]);
  expect(document.body.textContent).toContain("It asks for a name.");
  server.answers[`POST ${LIST}/${ID}/recheck`] = new Answer(409, { code: 409, message: "gone" });
  await press(buttonOf("Check again"));
  expect(toastTexts().at(-1)).toContain("That didn't work: ");
});

it("says why nothing loaded", async () => {
  server.answers[`GET ${LIST}`] = new Answer(500, {});
  server.answers[`GET ${PROMPT}`] = new Answer(500, {});
  server.answers[`GET ${LIMITS}`] = new Answer(500, {});
  await open();
  expect(alerts()).toHaveLength(3);
});
