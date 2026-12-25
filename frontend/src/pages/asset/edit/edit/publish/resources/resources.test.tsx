// The additional resources on the publish form in jsdom: adding a file and a link, deleting, and what a resource shows.
// A request cannot carry the File of jsdom, so the uploads use the one of Node
// (its content is JSON, as the stubbed server reads every body).
import { File as NodeFile } from "node:buffer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { AdditionalResource } from "../../../../../../contract/index";
import { resetPortingDefects } from "../../../../../../lib/crash";
import { byText, get, unmountAll } from "../../../../../../ui/overlay/testing";
import { JIG, jigResponse, module, resourceResponse, settle, uuid, type Server } from "../../testing";
import { byTestId, click, editorWithAsset, has, openPublish, optionOf, publishServer, RESOURCE_TYPE, textsOf, type } from "../testing";

const toasts = vi.hoisted(() => new Array<string>());
vi.mock("../../../../../../ui/toasts/toasts", async (original) => {
  const module_ = await original<typeof import("../../../../../../ui/toasts/toasts")>();
  return { ...module_, error: (msg: string) => toasts.push(msg), toastOnErr: (answer: { ok: boolean }) => { if (!answer.ok) toasts.push("refused"); return answer; } };
});

const CREATE = "POST /v1/additional-resource/draft";
const REMOVE = `DELETE /v1/additional-resource/${uuid(40)}/draft`;
const LINK: AdditionalResource = { id: uuid(40), displayName: "The page", resourceTypeId: RESOURCE_TYPE, link: "https://example.org/a" };

beforeEach(() => {
  toasts.length = 0;
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(async () => {
  unmountAll();
  await settle();
  resetPortingDefects();
  vi.restoreAllMocks();
});

async function open(additionalResources: AdditionalResource[] = []): Promise<Server> {
  const asset = { jig: jigResponse([module(1, "Cover")], { additionalResources }) };
  const server = publishServer(asset);
  await openPublish(editorWithAsset(asset));
  return server;
}

const lines = (): string[] => textsOf('[data-component="EditPublishResource"]');
const pickType = (): Promise<void> => click(optionOf(get('[data-slot="type"]', HTMLElement), "Worksheet"));

it("a link gets its scheme and is added with its address as its name", async () => {
  const server = await open();
  await click(byTestId("addResource"));
  await click(byTestId("addLink"));
  expect(byTestId("resourceSave")).toHaveProperty("disabled", true);
  await type("resourceLink", " example.com ", "change");
  expect(byTestId("resourceLink")).toHaveProperty("value", "https://example.com/");
  await pickType();
  server.on(CREATE, { status: 201, body: { id: uuid(41) } });
  await click(byTestId("resourceSave"));
  expect(server.sent.at(-1)).toBe(CREATE);
  expect(server.bodies.at(-1)).toEqual({ jigId: JIG, displayName: "https://example.com/", resourceTypeId: RESOURCE_TYPE, link: "https://example.com/" });
  expect(lines()).toHaveLength(1);
  expect(lines()[0]).toContain("Worksheet");
  expect(has('[data-component="EditPublishResourceAddLink"]')).toBe(false);
});

it.each([
  ["a.pdf", "application/pdf", "pdf", "pdfId"],
  ["a.png", "image/png", "image", "imageId"],
  ["a.mp3", "audio/mp3", "audio", "audioId"],
])("%s is uploaded and added under its name", async (name, mime, library, key) => {
  const server = await open();
  await click(byTestId("addResource"));
  await click(byTestId("addFile"));
  const input = get('[data-component="EditPublishResourceAddFile"] input[type="file"]', HTMLInputElement);
  Object.defineProperty(input, "files", { value: [new NodeFile(["1"], name, { type: mime })] });
  input.dispatchEvent(new Event("change", { bubbles: true }));
  await settle();
  await pickType();
  server.on(`POST /v1/user/me/${library}`, { status: 201, body: { id: uuid(50) } });
  const release = server.hold(CREATE, { status: 201, body: { id: uuid(41) } });
  await click(byTestId("resourceSave"));
  expect(has('[data-component="ProgressBar"]')).toBe(true);
  release();
  await settle();
  expect(server.bodies.at(-1)).toEqual({ jigId: JIG, displayName: name, resourceTypeId: RESOURCE_TYPE, [key]: uuid(50) });
  expect(lines()).toHaveLength(1);
  expect(has('[data-component="ProgressBar"]')).toBe(false);
});

it("the popup goes back, closes and is cancelled", async () => {
  await open();
  await click(byTestId("addResource"));
  await click(byTestId("addFile"));
  await click(get('[data-slot="back"]', HTMLElement));
  expect(has('[data-component="EditPublishResourceAdd"]')).toBe(true);
  await click(byTestId("addLink"));
  await click(byText("Cancel"));
  expect(has('[data-component="PopupBody"]')).toBe(false);
  await click(byTestId("addResource"));
  await click(byTestId("addResource"));
  expect(has('[data-component="PopupBody"]')).toBe(false);
});

it("a delete takes the line away once the server agrees", async () => {
  const server = await open([LINK]);
  expect(get('[data-component="EditPublishResource"] a', HTMLAnchorElement).href).toBe("https://example.org/a");
  const release = server.hold(REMOVE, { status: 204 });
  await click(byTestId("resourceDelete"));
  expect(server.sent.at(-1)).toBe(REMOVE);
  expect(server.bodies.at(-1)).toEqual({ jigId: JIG });
  expect(lines()).toHaveLength(1);
  release();
  await settle();
  expect(lines()).toEqual([]);
});

it("a refused delete is told and leaves the line", async () => {
  const server = await open([LINK]);
  server.on(REMOVE, { status: 500 });
  await click(byTestId("resourceDelete"));
  expect(toasts).toEqual(["refused"]);
  expect(lines()).toHaveLength(1);
});

it("a failed upload is told, and the add button comes back", async () => {
  const server = await open();
  await click(byTestId("addResource"));
  await click(byTestId("addFile"));
  const input = get('[data-component="EditPublishResourceAddFile"] input[type="file"]', HTMLInputElement);
  Object.defineProperty(input, "files", { value: [new NodeFile(["1"], "a.pdf", { type: "application/pdf" })] });
  input.dispatchEvent(new Event("change", { bubbles: true }));
  await settle();
  await pickType();
  server.on("POST /v1/user/me/pdf", { status: 500 });
  await click(byTestId("resourceSave"));
  expect(toasts).toEqual(["The file could not be uploaded. Please try again."]);
  expect(has('[data-component="ProgressBar"]')).toBe(false);
  expect(has('[data-testid="publish.addResource"]')).toBe(true);
});

it("an emptied address cannot be saved", async () => {
  await open();
  await click(byTestId("addResource"));
  await click(byTestId("addLink"));
  await pickType();
  await type("resourceLink", "example.com", "change");
  expect(byTestId("resourceSave")).toHaveProperty("disabled", false);
  await type("resourceLink", "", "change");
  expect(byTestId("resourceSave")).toHaveProperty("disabled", true);
});

it("a resource shows its first one only, at the top, and has the add button without any (PB-Q-asset-edit-34)", async () => {
  const resource = resourceResponse();
  const asset = { resource: { ...resource, resourceData: { ...resource.resourceData, additionalResources: [LINK, { ...LINK, id: uuid(42), displayName: "Second" }] } } };
  const server = publishServer(asset);
  await openPublish(editorWithAsset(asset));
  expect(lines()).toHaveLength(1);
  expect(lines()[0]).toContain("The page");
  expect(has('[data-testid="publish.addResource"]')).toBe(false);
  server.on(REMOVE, { status: 204 });
  await click(byTestId("resourceDelete"));
  expect(lines()[0]).toContain("Second");
  server.on(`DELETE /v1/additional-resource/${uuid(42)}/draft`, { status: 204 });
  await click(byTestId("resourceDelete"));
  expect(lines()).toEqual([]);
  expect(has('[data-testid="publish.addResource"]')).toBe(true);
});
