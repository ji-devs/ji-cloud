// The module editor's frame: its URL waits for the module's kind.
import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it } from "vitest";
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

const frame = (): HTMLIFrameElement | null => document.querySelector("iframe");

function open(): void {
  const root = document.body.appendChild(document.createElement("div"));
  dispose = render(() => <ModuleIframe assetId={{ jigId: JIG }} moduleId={uuid(2)} createLoader={createAsyncLoader} />, root);
  flush();
}

it("asks for the draft, then opens the editor of its kind in a frame that has its URL from the start", async () => {
  server.on(DRAFT, { body: moduleDraft(2) });
  open();
  expect(frame()).toBeNull();
  await settle();
  expect(server.sent).toEqual([DRAFT]);
  expect(frame()?.getAttribute("allow")).toBe("autoplay; fullscreen; microphone");
  expect(new URL(frame()?.src ?? "").pathname).toBe(`/module/memory/edit/jig/${JIG}/${uuid(2)}`);
});

it("says so when the draft cannot be read", async () => {
  open();
  await settle();
  expect(server.sent).toEqual([DRAFT]);
  expect(frame()).toBeNull();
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
