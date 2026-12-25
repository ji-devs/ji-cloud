// The course editor's page in jsdom: making a unit of each kind, changing one, and what goes wrong.
// A request cannot carry the File of jsdom, so the uploads use the one of Node.
import { File as NodeFile } from "node:buffer";
import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { CourseEditRoute, CourseUnit } from "../../../../../../contract/index";
import { event } from "../../../../../../lib/analytics";
import { resetPortingDefects } from "../../../../../../lib/crash";
import { AssetEdit } from "../../asset-edit";
import { courseResponse, JIG, settle, stubServer, unit, uuid, type Server } from "../../testing";
import { readLink } from "./add-unit-value/add-link";

vi.mock("../../../../../../lib/analytics", async (original) => ({ ...(await original<object>()), event: vi.fn() }));
vi.mock("../../../../../../ui/video-youtube-player/video-youtube-player", () => ({ VideoYoutubePlayer: () => null }));

const DRAFT = `GET /v1/course/${JIG}/draft`;
const CREATE = `POST /v1/course/${JIG}/unit`;
const update = (n: number): string => `PATCH /v1/course/${JIG}/unit/${uuid(n)}`;
const VIDEO = "https://youtu.be/dQw4w9WgXcQ";

let server: Server;
let dispose = (): void => undefined;
beforeEach(() => {
  server = stubServer();
  Element.prototype.scrollIntoView = () => undefined;
  vi.stubGlobal("ResizeObserver", class {
    observe(): void { /* jsdom has no layout. */ }
    unobserve(): void { /* the same */ }
    disconnect(): void { /* the same */ }
  });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  localStorage.setItem("onboarding", "hidden");
});
afterEach(async () => {
  dispose();
  document.body.innerHTML = "";
  localStorage.clear();
  await settle();
  resetPortingDefects();
});

async function open(units: CourseUnit[], page: CourseEditRoute = "Landing"): Promise<void> {
  server.on(DRAFT, { body: courseResponse(units) });
  const root = document.body.appendChild(document.createElement("div"));
  dispose = render(() => <AssetEdit assetId={{ CourseId: JIG }} route={{ Course: [JIG, page] }} />, root);
  await settle();
}

const all = (selector: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(selector)];
function one(selector: string): HTMLElement {
  const [element] = all(selector);
  if (element === undefined) throw new Error(`no ${selector}`);
  return element;
}
const field = (name: string): HTMLInputElement | HTMLTextAreaElement => {
  const element = one(`[data-testid="unitEditor.${name}"]`);
  if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) return element;
  throw new Error(`${name} is no field`);
};
async function type(name: string, value: string, event: "input" | "change" = "change"): Promise<void> {
  const element = field(name);
  element.value = value;
  element.dispatchEvent(new Event(event, { bubbles: true }));
  await settle();
}
async function click(selector: string): Promise<void> {
  one(selector).click();
  flush();
  await settle();
}
const saveButton = (): HTMLButtonElement => {
  const element = one('[data-testid="unitEditor.save"]');
  if (element instanceof HTMLButtonElement) return element;
  throw new Error("no button");
};
const rowNames = (): string[] => all('[data-component="SidebarModule"]').map((row) => row.textContent.trim());

it("a unit is made from the add button's empty row: created, placed, shown in the sidebar and open", async () => {
  await open([unit(21), unit(22)]);
  // A mouse click runs the page's updates between the button's listener and the row's.
  one('[data-slot="modules"] [data-slot="add"]').addEventListener("click", () => flush(), { capture: true });
  await click('[data-slot="modules"] [data-slot="add"]');
  expect(one('[data-slot="body-input"] input')).toBeTruthy();
  expect(saveButton().textContent).toBe("Add to course");
  expect(saveButton().disabled).toBe(true);
  await type("name", "New unit");
  await type("description", "About it");
  await type("video", "no address", "input");
  expect(one('[data-slot="body-input"] [data-component="InputWrapper"]').dataset["error"]).toBe("");
  expect(saveButton().disabled).toBe(true);
  await type("video", VIDEO, "input");
  expect(field("video").value).toBe(VIDEO);
  expect(saveButton().disabled).toBe(false);
  server.on(CREATE, { status: 201, body: { id: uuid(23) } });
  server.on(update(23), { status: 204 });
  await click('[data-testid="unitEditor.save"]');
  expect(vi.mocked(event).mock.calls).toEqual([["Add Unit to Course"]]);
  expect(server.sent.slice(-2)).toEqual([CREATE, update(23)]);
  expect(server.bodies.slice(-2)).toEqual([
    { displayName: "New unit", description: "About it", video: { url: VIDEO, start_at: null, end_at: null, captions: false, muted: false, autoplay: false, done_action: null } },
    { index: 1 },
  ]);
  expect(rowNames().map((name) => /New unit|Unit 2\d/.exec(name)?.[0])).toEqual([undefined, "Unit 21", "New unit", "Unit 22"]);
  expect(field("name").value).toBe("New unit");
  expect(saveButton().textContent).toBe(" Update unit ");
});

it("a unit made on the landing page gets no row, and the form is empty (PB-Q-asset-edit-16)", async () => {
  await open([unit(21)]);
  await type("name", "New unit");
  await type("description", "About it");
  await click('input[value="input-link"]');
  await type("link", " example.org/x ");
  expect(field("link").value).toBe("https://example.org/x");
  server.on(CREATE, { status: 201, body: { id: uuid(23) } });
  server.on(update(23), { status: 204 });
  await click('[data-testid="unitEditor.save"]');
  expect(server.bodies.slice(-2)).toEqual([{ displayName: "New unit", description: "About it", link: "https://example.org/x" }, { index: null }]);
  expect(rowNames()).toHaveLength(2);
  expect(field("name").value).toBe("");
  expect(saveButton().textContent).toBe(" Update unit ");
});

it("a unit opened by its URL fills the form once the course is there, and an update changes its row", async () => {
  await open([unit(21)], { Unit: uuid(21) });
  expect(field("name").value).toBe("Unit 21");
  expect(field("description").value).toBe("About 21");
  expect(field("link").value).toBe("https://example.org/21");
  expect(one('input[value="input-link"]')).toHaveProperty("checked", true);
  await type("name", "Renamed");
  server.on(update(21), { status: 204 });
  await click('[data-testid="unitEditor.save"]');
  expect(server.bodies.at(-1)).toEqual({ displayName: "Renamed", description: "About 21", link: "https://example.org/21", index: null });
  expect(rowNames().at(-1)).toContain("Renamed");
  expect(field("name").value).toBe("Renamed");
});

it("a failed save shows nothing (PB-T108-course-unit-save-silent)", async () => {
  await open([unit(21)], { Unit: uuid(21) });
  await type("name", "Renamed");
  await click('[data-testid="unitEditor.save"]');
  expect(server.sent.at(-1)).toBe(update(21));
  expect(document.body.innerHTML).not.toContain("panic-message");
  expect(rowNames().at(-1)).toContain("Unit 21");
  expect(field("name").value).toBe("Renamed");
});

it.each([
  ["a.pdf", "application/pdf", "POST /v1/user/me/pdf", "pdfId", "document.pdf"],
  ["a.png", "image/png", "POST /v1/user/me/image", "imageId", "original.png"],
  ["a.mp3", "audio/mp3", "POST /v1/user/me/audio", "audioId", "audio.mp3"],
])("%s is uploaded and can be removed again", async (name, mime, request, key, shown) => {
  await open([unit(21)]);
  await click('input[value="input-file"]');
  const release = server.hold(request, { status: 201, body: { id: uuid(31) } });
  const input = field("file");
  Object.defineProperty(input, "files", { value: [new NodeFile(["1"], name, { type: mime })] });
  input.dispatchEvent(new Event("change", { bubbles: true }));
  await settle();
  expect(server.sent.at(-1)).toBe(request);
  expect(one('[data-component="ProgressBar"]').dataset["progress"]).toBe("infinite");
  release();
  await settle();
  expect(one('[data-component="UnitEditValueFile"]').textContent.trim()).toBe(shown);
  await type("name", "New");
  await type("description", "About");
  await click('[data-testid="unitEditor.save"]');
  expect(server.bodies.at(-1)).toEqual({ displayName: "New", description: "About", [key]: uuid(31) });
  await click('[data-component="UnitEditValueFile"] [data-slot="delete"]');
  expect(all('[data-component="FileInput"]')).toHaveLength(1);
  expect(saveButton().disabled).toBe(true);
});

it("a click on the chosen kind starts again without content", async () => {
  await open([unit(21)], { Unit: uuid(21) });
  await click('input[value="input-link"]');
  expect(field("link").value).toBe("");
  expect(saveButton().disabled).toBe(true);
});

it("reads links", () => {
  expect(readLink("example.org")).toBe("https://example.org/");
  expect(readLink("http://example.org/a b")).toBe("http://example.org/a%20b");
  expect(readLink("https://")).toBeUndefined();
  // PB-T108-unit-link-empty-crash
  expect(() => readLink("")).toThrow();
  expect(() => readLink("two words")).toThrow();
  // As Chromium reads them (jsdom refuses them itself).
  vi.stubGlobal("URL", class { static canParse = () => true; protocol = "https:"; hostname = "my%20page"; href = "https://my%20page/"; });
  try {
    expect(readLink("https://my page")).toBeUndefined();
    expect(() => readLink("my page")).toThrow();
  } finally {
    vi.unstubAllGlobals();
  }
});
