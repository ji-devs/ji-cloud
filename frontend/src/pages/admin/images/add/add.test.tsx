import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { get, mount, stubBrowser } from "../../../../ui/overlay/testing";
import { cleanUp, settle, startServer, takeSent, type FakeServer } from "../../users/testing";
import { bodyOf, chooseFile, hasCrashed, isLoading, METADATA, partOf, uuid } from "../testing";
import { ImageAddPage } from "./add";

const upload = vi.hoisted(() => ({ calls: [] as unknown[][], answer: { ok: true, value: null } as object }));
vi.mock("../../../../lib/image-upload", () => ({
  uploadImage: (id: string, lib: string, file: File) => {
    upload.calls.push([id, lib, file.name]);
    return Promise.resolve(upload.answer);
  },
}));

let server: FakeServer;
beforeEach(() => {
  stubBrowser();
  server = startServer();
  server.answers = { "GET /v1/metadata": METADATA, "POST /v1/image": { id: uuid(7) } };
  upload.calls = [];
  upload.answer = { ok: true, value: null };
  window.history.replaceState(null, "", "/admin/image-add");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  mount(() => <ImageAddPage />);
});
afterEach(() => {
  cleanUp();
  vi.restoreAllMocks();
});

const file = (): HTMLInputElement => get('input[type="file"]', HTMLInputElement);
async function choose(type: string): Promise<void> {
  chooseFile(file(), new File(["x"], "moon", { type }));
  await settle();
}
const kind = (value: string): HTMLInputElement => get(`input[value="${value}"]`, HTMLInputElement);

it("makes the record with every age and stream, uploads the file and opens the new image", async () => {
  await choose("image/png");
  const sent = takeSent(server);
  expect(sent.map((line) => line.split(" {")[0])).toEqual(["GET /v1/metadata", "POST /v1/image"]);
  expect(bodyOf(sent[1])).toEqual({
    name: "",
    description: "",
    is_premium: false,
    publish_at: null,
    tags: [],
    styles: [],
    age_ranges: [uuid(211), uuid(212)],
    affiliations: [uuid(221)],
    categories: [],
    size: "Sticker",
  });
  expect([upload.calls, window.location.pathname]).toEqual([[[uuid(7), "Global", "moon"]], `/admin/image-meta/${uuid(7)}/true`]);
});

it("the kind goes with the file; a GIF is only taken as a sticker", async () => {
  expect([kind("sticker").checked, kind("canvas").checked]).toEqual([true, false]);
  kind("canvas").click();
  await choose("image/gif");
  expect(takeSent(server)).toEqual([]);
  await choose("image/png");
  expect(bodyOf(takeSent(server)[1])).toMatchObject({ size: "Canvas" });
  kind("sticker").click();
  await choose("image/gif");
  expect(bodyOf(takeSent(server)[1])).toMatchObject({ size: "Sticker" });
});

it("stays when the record or the upload fails, and crashes without the lists", async () => {
  upload.answer = { ok: false, error: "Aborted" };
  await choose("image/png");
  expect([upload.calls.length, window.location.pathname, isLoading()]).toEqual([1, "/admin/image-add", false]);
  delete server.answers["POST /v1/image"];
  await choose("image/png");
  expect([upload.calls.length, window.location.pathname, hasCrashed()]).toEqual([1, "/admin/image-add", false]);
  server.answers = {};
  await choose("image/png");
  expect(hasCrashed()).toBe(true);
});

it("the box opens the file dialog, the search goes to the search page", () => {
  const opened = vi.spyOn(file(), "click").mockImplementation(() => undefined);
  partOf("ButtonAdd").click();
  expect(opened).toHaveBeenCalledOnce();
  get('input[type="search"]', HTMLInputElement).value = "moon";
  get("form", HTMLFormElement).requestSubmit();
  expect(window.location.pathname + window.location.search).toMatch(/^\/admin\/image-search.*moon/);
});
