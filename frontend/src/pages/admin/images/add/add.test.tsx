import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { get, mount, stubBrowser } from "../../../../ui/overlay/testing";
import { cleanUp, settle, startServer, takeSent, type FakeServer } from "../../users/testing";
import { bodyOf, chooseFile, isLoading, lastToast, METADATA, partOf, uuid } from "../testing";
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
const STR_NO_ANSWER = "We couldn’t reach Jigzi. Please check your connection and try again.";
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
  expect([takeSent(server), lastToast(), file().value]).toEqual([[], "A GIF can only be added as a sticker.", ""]);
  await choose("image/png");
  expect(bodyOf(takeSent(server)[1])).toMatchObject({ size: "Canvas" });
  kind("sticker").click();
  await choose("image/gif");
  expect(bodyOf(takeSent(server)[1])).toMatchObject({ size: "Sticker" });
});

it("says when the record, the upload or the lists fail, and leaves no image without a picture", async () => {
  upload.answer = { ok: false, error: "Other" };
  await choose("image/png");
  expect([upload.calls.length, window.location.pathname, isLoading()]).toEqual([1, "/admin/image-add", false]);
  expect([takeSent(server).at(-1), lastToast()]).toEqual([`DELETE /v1/image/${uuid(7)}`, "The picture couldn’t be uploaded. Please try again."]);
  delete server.answers["POST /v1/image"];
  await choose("image/png");
  expect([upload.calls.length, window.location.pathname, lastToast()]).toEqual([1, "/admin/image-add", STR_NO_ANSWER]);
  server.answers = {};
  await choose("image/png");
  expect(takeSent(server).filter((line) => line.startsWith("POST")).length).toBe(1);
});

it("a picture dropped on the box is uploaded, another file is not", async () => {
  const drop = async (type: string): Promise<boolean> => {
    const event = new Event("drop", { bubbles: true, cancelable: true });
    Object.defineProperty(event, "dataTransfer", { value: { files: [new File(["x"], "sun", { type })] } });
    partOf("ButtonAdd").dispatchEvent(event);
    await settle();
    return event.defaultPrevented;
  };
  expect([await drop("text/plain"), upload.calls, lastToast()]).toEqual([true, [], "Only a picture can be added here."]);
  expect([await drop("image/png"), upload.calls]).toEqual([true, [[uuid(7), "Global", "sun"]]]);
});

it("the box opens the file dialog, the search goes to the search page", () => {
  const opened = vi.spyOn(file(), "click").mockImplementation(() => undefined);
  partOf("ButtonAdd").click();
  expect(opened).toHaveBeenCalledOnce();
  get('input[type="search"]', HTMLInputElement).value = "moon";
  get("form", HTMLFormElement).requestSubmit();
  expect(window.location.pathname + window.location.search).toMatch(/^\/admin\/image-search.*moon/);
});
