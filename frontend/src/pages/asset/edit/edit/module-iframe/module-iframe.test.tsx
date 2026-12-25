// The module editor's frame: its URL waits for the module's kind.
import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createAsyncLoader } from "../../../../../lib/async-loader";
import { JIG, moduleDraft, settle, stubServer, uuid, type Server } from "../testing";
import { ModuleIframe } from "./module-iframe";

let server: Server;
let dispose = (): void => undefined;
beforeEach(() => {
  server = stubServer();
});
afterEach(async () => {
  dispose();
  document.body.innerHTML = "";
  await settle();
});

const DRAFT = `GET /v1/jig/module/draft/${uuid(2)}`;

function open(): HTMLIFrameElement {
  const root = document.body.appendChild(document.createElement("div"));
  dispose = render(() => <ModuleIframe assetId={{ jigId: JIG }} moduleId={uuid(2)} createLoader={createAsyncLoader} />, root);
  flush();
  const frame = root.querySelector("iframe");
  if (frame === null) throw new Error("no frame");
  return frame;
}

it("asks for the draft, then opens the editor of its kind", async () => {
  server.on(DRAFT, { body: moduleDraft(2) });
  const frame = open();
  expect(frame.getAttribute("src")).toBe("");
  expect(frame.getAttribute("allow")).toBe("autoplay; fullscreen");
  await settle();
  expect(server.sent).toEqual([DRAFT]);
  expect(new URL(frame.src).pathname).toBe(`/module/memory/edit/jig/${JIG}/${uuid(2)}`);
});

it("gets its empty URL only once it is in the page, which makes the old history entry (PB-T070-edit-frame-back)", () => {
  const writes: [string, boolean][] = [];
  const setAttribute = vi.spyOn(HTMLIFrameElement.prototype, "setAttribute").mockImplementation(function (this: Element, name, value) {
    if (name === "src") writes.push([value, this.isConnected]);
  });
  open();
  setAttribute.mockRestore();
  expect(writes).toEqual([["", true]]);
});

it("says so when the draft cannot be read", async () => {
  const frame = open();
  await settle();
  expect(server.sent).toEqual([DRAFT]);
  expect(frame.getAttribute("src")).toBe("");
  expect(document.querySelector('[data-testid="toast.item"]')?.textContent).toContain("could not be opened");
});

it("lets the request finish when it goes away: the task held the loader", async () => {
  const release = server.hold(DRAFT, { status: 500 });
  open();
  await settle();
  dispose();
  release();
  await settle();
  expect(server.aborted).toEqual([]);
});
