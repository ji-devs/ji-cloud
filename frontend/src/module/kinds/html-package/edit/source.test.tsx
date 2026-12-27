import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { HtmlPackageSourceResponse, HtmlPackageStatus } from "../../../../contract/index";
import { downloadUrl } from "../../../../lib/download-url";
import { createMutable } from "../../../../lib/mutable";
import { byText, click, get, mount, stubBrowser, unmountAll } from "../../../../ui/overlay/testing";
import { createSidebarState } from "../../../groups/design/edit/kind/base/sidebar/state";
import { createHistoryState } from "../../../shell/edit/history/state";
import { JIG_ASSET, JIG_ID, MODULE } from "../../../shell/edit/testing";
import { htmlPackageBody, type RawData, type Step } from "../body";
import { HtmlPackageSidebar } from "./base/sidebar/sidebar";
import { createBase } from "./base/state";

vi.mock(import("../../../../lib/download-url"), () => ({ downloadUrl: vi.fn() }));

const PACKAGE = { id: "00000000-0000-4000-8000-00000000006b", name: "Maze" };
const ID = "00000000-0000-4000-8000-00000000006c";
const KEPT = { id: ID, name: "maze-src", fileCount: 2, totalBytes: 1_200_000, createdAt: "2026-12-27T00:00:00Z", isOlder: false, isDisabled: false };
const NOTHING: HtmlPackageSourceResponse = { source: null, upload: null };
const upload = (status: HtmlPackageStatus, reasons: string[] = []): HtmlPackageSourceResponse => ({ source: null, upload: { id: ID, name: "maze-src", status, reasons } });

/** What the API has now; undefined for one that doesn't know sources. */
let now: HtmlPackageSourceResponse | undefined;
let calls: string[];
beforeEach(() => {
  stubBrowser();
  document.body.innerHTML = '<div id="root"></div>';
  vi.useFakeTimers();
  now = NOTHING;
  calls = [];
  vi.stubGlobal("fetch", async (input: Request | string, init: RequestInit = {}) => {
    const { method, url } = input instanceof Request ? input : { method: init.method ?? "GET", url: input };
    const end = new URL(url).pathname.split("/source")[1] ?? "";
    const body = input instanceof Request && method === "DELETE" ? await input.text() : "";
    calls.push(`${method} ${end}${body}`);
    await Promise.resolve();
    if (method === "PUT") return new Response(null, { status: 200 });
    if (method === "DELETE") return new Response(null, { status: 204 });
    if (now === undefined) return Response.json({ message: "" }, { status: 404 });
    if (end === "/download") return Response.json({ url: "https://storage.test/source.zip" });
    if (method === "POST" && end === "") return Response.json({ id: ID, uploads: [{ path: "PROMPT.md", url: "https://storage.test/source/PROMPT.md" }] });
    return Response.json(now);
  });
});
afterEach(() => {
  unmountAll();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function pass(ms = 0): Promise<void> {
  await vi.advanceTimersByTimeAsync(ms);
  flush();
}

async function open({ hasActivity = true, isJig = true } = {}) {
  const raw = htmlPackageBody.newWithModeAndTheme(null, "Chalkboard");
  if (raw.content !== null && hasActivity) raw.content.package = PACKAGE;
  const saves: RawData[] = [];
  const history = createHistoryState<RawData>(raw, (value) => void saves.push(value), () => undefined);
  const base = createBase({
    history,
    step: createMutable<Step>("One"),
    themeId: createMutable("Chalkboard" as const),
    assetId: isJig ? JIG_ID : { playlistId: MODULE },
    moduleId: MODULE,
    asset: JIG_ASSET,
    raw: history.getCurrent(),
    source: "Load",
    stepsCompleted: createMutable<ReadonlySet<Step>>(new Set()),
    moduleKind: "HtmlPackage",
  });
  mount(() => <HtmlPackageSidebar state={createSidebarState(base)} />);
  await pass();
  return { base, saves };
}

const section = (): HTMLElement | null => document.querySelector('[data-testid="htmlPackage.source"]');
const button = (name: string): HTMLElement => get(`[data-testid="htmlPackage.source.${name}"]`, HTMLElement);

async function choose(): Promise<void> {
  const input = get('[data-testid="htmlPackage.source.folder"]', HTMLInputElement);
  const file = new File(["Make a maze"], "PROMPT.md");
  Object.defineProperty(file, "webkitRelativePath", { value: "maze-src/PROMPT.md" });
  Object.defineProperty(input, "files", { configurable: true, value: [file] });
  input.dispatchEvent(new Event("change"));
  await pass();
}

it.each([
  ["the API doesn't know sources", {}, undefined],
  ["there is no activity yet", { hasActivity: false }, NOTHING],
  ["the activity isn't in a JIG", { isJig: false }, NOTHING],
])("isn't offered when %s", async (_why, options, answer) => {
  now = answer;
  await open(options);
  expect(section()).toBeNull();
});

it("is added, checked and kept, and the module's body never has it", async () => {
  const { saves } = await open();
  expect(section()?.textContent).toContain("Optional");
  now = upload("checking");
  await choose();
  expect(section()?.dataset["state"]).toBe("Checking");
  now = { source: KEPT, upload: null };
  await pass(3000);
  expect(calls).toEqual(["GET ", "POST ", "PUT /PROMPT.md", "POST /check", "GET "]);
  expect(section()?.textContent).toContain("maze-src");
  expect(section()?.textContent).toContain("2 files · 1.2 MB");
  expect(section()?.textContent).not.toContain("out of date");
  expect(saves).toEqual([]);
});

it("says why it was refused, also at the next visit, and can be given up", async () => {
  now = { ...upload("rejected", ["“.env” usually holds passwords and keys."]), source: KEPT };
  await open();
  expect(section()?.dataset["state"]).toBe("Refused");
  expect(section()?.textContent).toContain("passwords and keys");
  // The one before it is still there.
  expect(section()?.textContent).toContain("2 files");
  button("forget").click();
  await pass();
  expect(calls.at(-1)).toBe('DELETE {"onlyUpload":true}');
  expect(section()?.dataset["state"]).toBe("Idle");
});

it("is downloaded, and removed after a question", async () => {
  now = { source: KEPT, upload: null };
  await open();
  button("download").click();
  await pass();
  expect(downloadUrl).toHaveBeenCalledWith("maze-src-source.zip", "https://storage.test/source.zip");
  button("remove").click();
  await pass();
  click(byText("Cancel"));
  await pass();
  expect(calls).not.toContain('DELETE {"onlyUpload":false}');
  button("remove").click();
  await pass();
  const inDialog = [...document.querySelectorAll("dialog button")].find((item) => item.textContent === "Remove");
  if (inDialog instanceof HTMLElement) click(inDialog);
  await pass();
  expect(calls.at(-1)).toBe('DELETE {"onlyUpload":false}');
  expect(document.querySelector('[data-testid="htmlPackage.source.kept"]')).toBeNull();
});

it("may be out of date once the activity is changed", async () => {
  now = { source: KEPT, upload: null };
  const { base } = await open();
  expect(section()?.textContent).not.toContain("out of date");
  base.package.set({ id: MODULE, name: "Maze 2" });
  await pass();
  expect(section()?.textContent).toContain("out of date");
});

it("can't be downloaded once Jigzi has switched it off", async () => {
  now = { source: { ...KEPT, isDisabled: true }, upload: null };
  await open();
  expect(section()?.textContent).toContain("switched this source off");
  expect(document.querySelector('[data-testid="htmlPackage.source.download"]')).toBeNull();
});
