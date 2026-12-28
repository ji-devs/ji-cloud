import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { redirectToNoAuth } from "../../../../lib/return-page";
import type { HtmlPackageStatus } from "../../../../contract/index";
import { get, mount, stubBrowser, unmountAll } from "../../../../ui/overlay/testing";
import { createSidebarState } from "../../../groups/design/edit/kind/base/sidebar/state";
import { JIG_ASSET, JIG_ID, MODULE } from "../../../shell/edit/testing";
import { createHistoryState, type HistoryState } from "../../../shell/edit/history/state";
import { setLimits } from "../../../../lib/limits";
import { createMutable } from "../../../../lib/mutable";
import { htmlPackageBody, type RawData, type Step } from "../body";
import { Main } from "./base/main/main";
import { HtmlPackageSidebar } from "./base/sidebar/sidebar";
import { createBase } from "./base/state";

vi.mock(import("../../../../lib/return-page"), async (original) => ({ ...(await original()), redirectToNoAuth: vi.fn() }));

const ID = "00000000-0000-4000-8000-00000000006a";
const OLD = { id: "00000000-0000-4000-8000-00000000006b", name: "Old maze" };

interface Api {
  /** The state that the next question gets. */
  status: HtmlPackageStatus;
  reasons: string[];
  /** The answer to a new folder; the API's own when undefined. */
  refuse: { status: number; message: string } | undefined;
  putStatus: number;
  readonly calls: string[];
}

function fakeApi(): Api {
  const api: Api = { status: "approved", reasons: [], refuse: undefined, putStatus: 200, calls: [] };
  vi.stubGlobal("fetch", async (input: Request | string, init: RequestInit = {}) => {
    const { method, url } = input instanceof Request ? input : { method: init.method ?? "GET", url: input };
    const { pathname } = new URL(url);
    // An API that knows nothing of sources: ../source.test.tsx has one that does.
    if (pathname.endsWith("/source")) return Response.json({ message: "" }, { status: 404 });
    api.calls.push(`${method} ${pathname}`);
    await Promise.resolve();
    if (method === "PUT") return new Response(null, { status: api.putStatus });
    if (pathname === "/v1/html-package") {
      if (api.refuse !== undefined) return Response.json({ message: api.refuse.message }, { status: api.refuse.status });
      return Response.json({ id: ID, uploads: [{ path: "index.html", url: "https://storage.test/index.html" }] }, { status: 201 });
    }
    return Response.json({ id: ID, name: "maze", status: api.status, reasons: api.reasons });
  });
  return api;
}

let api: Api;
beforeEach(() => {
  stubBrowser();
  setLimits({});
  vi.useFakeTimers();
  api = fakeApi();
});
afterEach(() => {
  unmountAll();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function open(change: (content: NonNullable<RawData["content"]>) => void = () => undefined) {
  const raw = htmlPackageBody.newWithModeAndTheme(null, "Chalkboard");
  if (raw.content !== null) change(raw.content);
  const saves: RawData[] = [];
  const history = createHistoryState<RawData>(raw, (value) => void saves.push(structuredClone(value)), () => undefined);
  const base = baseOf(history, "Load");
  mount(() => (
    <>
      <Main base={base} />
      <HtmlPackageSidebar state={createSidebarState(base)} />
    </>
  ));
  return { base, history, saves };
}

function baseOf(history: HistoryState<RawData>, source: "Load" | "History") {
  return createBase({
    history,
    step: createMutable<Step>("One"),
    themeId: createMutable("Chalkboard" as const),
    assetId: JIG_ID,
    moduleId: MODULE,
    asset: JIG_ASSET,
    raw: history.getCurrent(),
    source,
    stepsCompleted: createMutable<ReadonlySet<Step>>(new Set()),
    moduleKind: "HtmlPackage",
  });
}

function choose(name = "maze", files: readonly string[] = ["index.html"]): void {
  const input = get('[data-testid="htmlPackage.folder"]', HTMLInputElement);
  const list = files.map((path) => {
    const file = new File(["hello"], path);
    Object.defineProperty(file, "webkitRelativePath", { value: `${name}/${path}` });
    return file;
  });
  Object.defineProperty(input, "files", { configurable: true, value: list });
  input.dispatchEvent(new Event("change"));
}

async function pass(ms = 0): Promise<void> {
  await vi.advanceTimersByTimeAsync(ms);
  flush();
}

const status = (): HTMLElement => get('[data-testid="htmlPackage.status"]', HTMLElement);
const saved = (history: HistoryState<RawData>) => history.getCurrent().content;

it("uploads a folder, waits for its check and plays it once it is approved", async () => {
  const { base, history, saves } = open();
  expect(status().textContent).toContain("Bring your own activity");
  expect(base.canContinueNext()).toBe(false);
  api.status = "checking";
  choose();
  await pass();
  expect(status().dataset["state"]).toBe("Checking");
  // The id is saved at once, so the answer is found after the page was closed.
  expect(saves.at(-1)?.content).toMatchObject({ package: null, upload: ID });
  api.status = "approved";
  await pass(3000);
  expect(api.calls).toEqual(["POST /v1/html-package", "PUT /index.html", `POST /v1/html-package/${ID}/check`, `GET /v1/html-package/${ID}`]);
  expect(saved(history)).toMatchObject({ package: { id: ID, name: "maze" }, upload: null });
  expect(status().textContent).toContain("Your activity is ready");
  expect([base.canContinueNext(), base.allowedStepChange("One", "Three")]).toEqual([true, true]);
});

it("sends a zip as one file", async () => {
  const { history } = open();
  const bodies: unknown[] = [];
  const answer = globalThis.fetch;
  vi.stubGlobal("fetch", async (input: Request | string, init?: RequestInit) => {
    if (input instanceof Request && input.url.endsWith("/v1/html-package")) {
      bodies.push(await input.clone().json());
      return Response.json({ id: ID, uploads: [{ path: "package.zip", url: "https://storage.test/package.zip" }] }, { status: 201 });
    }
    return answer(input, init);
  });
  const input = get('[data-testid="htmlPackage.zip"]', HTMLInputElement);
  Object.defineProperty(input, "files", { configurable: true, value: [new File(["hello"], "Maze.ZIP")] });
  input.dispatchEvent(new Event("change"));
  await pass(10);
  expect(bodies).toEqual([{ name: "Maze", files: [], zipSize: 5 }]);
  expect(api.calls).toContain("PUT /package.zip");
  expect(saved(history)?.package?.id).toBe(ID);
});

it("shows why a folder was rejected, and keeps the activity it had", async () => {
  const { base, history } = open((content) => { content.package = OLD; });
  api.status = "rejected";
  api.reasons = ["It asks for a name.", "It links to a shop."];
  choose();
  await pass();
  expect([...document.querySelectorAll("li")].map((item) => item.textContent)).toEqual(expect.arrayContaining(api.reasons));
  expect(status().textContent).toContain("Old maze");
  expect([saved(history)?.package, base.canContinueNext()]).toEqual([OLD, true]);
  get('[data-testid="htmlPackage.forget"]', HTMLElement).click();
  await pass();
  expect(status().textContent).toContain("Your activity is ready");
  expect(saved(history)?.upload).toBeNull();
});

it("shows every rule that the list of files breaks", async () => {
  open();
  api.refuse = { status: 400, message: "a.mp4 is a video.\nThere is no index.html." };
  choose();
  await pass();
  expect(status().textContent).toContain("There is no index.html.");
  expect(status().dataset["state"]).toBe("Refused");
});

it.each([409, 429, 501])("shows why the API says no with %i", async (code) => {
  open();
  api.refuse = { status: code, message: "Not today." };
  choose();
  await pass();
  expect(status().dataset["state"]).toBe("Refused");
  expect(status().textContent).toContain("Not today.");
});

it("asks to sign in again when the session is over", async () => {
  open();
  api.refuse = { status: 401, message: "Unauthorized" };
  choose();
  await pass();
  expect(redirectToNoAuth).toHaveBeenLastCalledWith(401);
});

it("doesn't show an error that isn't meant for people", async () => {
  open();
  api.refuse = { status: 500, message: "database is down" };
  choose();
  await pass();
  expect(status().dataset["state"]).toBe("Lost");
});

it("says so without asking the API when the folder is empty or has too many files", async () => {
  open();
  choose("maze", [".DS_Store"]);
  await pass();
  expect(status().textContent).toContain("The folder is empty.");
  choose("maze", Array.from({ length: 501 }, (_, i) => `${i}.js`));
  await pass();
  expect(status().textContent).toContain("more than 500 files");
  expect(api.calls).toEqual([]);
});

it("tries a file three times before it gives up", async () => {
  open();
  api.putStatus = 503;
  choose();
  await pass(5000);
  expect(api.calls.filter((call) => call.startsWith("PUT"))).toHaveLength(3);
  expect(status().dataset["state"]).toBe("Lost");
});

it("starts a check again that didn't finish", async () => {
  open();
  api.status = "failed";
  choose();
  await pass();
  expect(status().dataset["state"]).toBe("Unchecked");
  api.status = "approved";
  get('[data-testid="htmlPackage.checkAgain"]', HTMLElement).click();
  await pass();
  expect(status().textContent).toContain("Your activity is ready");
});

it("picks up an upload from the last visit", async () => {
  const { history } = open((content) => { content.upload = ID; });
  await pass();
  expect(saved(history)?.package?.id).toBe(ID);
});

it("forgets a cancelled upload, whose answer changes nothing", async () => {
  const { history } = open();
  api.status = "checking";
  choose();
  await pass();
  get('[data-testid="htmlPackage.forget"]', HTMLElement).click();
  api.status = "approved";
  await pass(10_000);
  expect(saved(history)).toMatchObject({ package: null, upload: null });
  expect(status().dataset["state"]).toBe("Idle");
});

it("goes on with the upload after an undo, for the base that is open then", async () => {
  const { history } = open((content) => { content.package = OLD; });
  api.status = "checking";
  history.pushModify(({ content }) => {
    if (content !== null) content.instructions = { text: "Go", audio: null };
  });
  choose();
  await pass();
  history.undo();
  const base = baseOf(history, "History");
  expect(saved(history)).toMatchObject({ package: OLD, upload: ID });
  api.status = "approved";
  await pass(3000);
  expect([base.package.get()?.id, saved(history)?.package?.id, saved(history)?.instructions.text]).toEqual([ID, ID, null]);
});

it("says so when a browser has no picker for folders", () => {
  const { base } = open();
  const input = get('[data-testid="htmlPackage.folder"]', HTMLInputElement);
  const file = new File(["x"], "index.html");
  Object.defineProperty(file, "webkitRelativePath", { value: "" });
  Object.defineProperty(input, "files", { configurable: true, value: [file] });
  input.dispatchEvent(new Event("change", { bubbles: true }));
  flush();
  expect(base.upload.state.get()).toMatchObject({ kind: "Refused", reasons: [expect.stringContaining("Choose a .zip file")] });
  expect(api.calls).toEqual([]);
});

it("leaves the activity alone when the upload is somebody else's", async () => {
  vi.stubGlobal("fetch", async () => Promise.resolve(Response.json({ code: 404, message: "Not found" }, { status: 404 })));
  const { base } = open((content) => {
    content.package = OLD;
    content.upload = ID;
  });
  await vi.advanceTimersByTimeAsync(10);
  flush();
  expect(base.upload.state.get().kind).toBe("Idle");
});
