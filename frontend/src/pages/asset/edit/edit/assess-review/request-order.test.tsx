// The order of an Assess & Review JIG's requests where two parts of the editor answer to the same change.
import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import type { Asset } from "../../../../../contract/index";
import { api } from "../../../../../lib/api";
import { initUser } from "../../../../../lib/auth";
import { fillFromAsset } from "../../../../../lib/editable-asset/index";
import { unmountAll } from "../../../../../ui/overlay/testing";
import { AGES, byTestId, click, editorWithAsset, openPublish, publishServer } from "../publish/testing";
import { editorOf, JIG, jigResponse, module, questionBank, settle, stubServer } from "../testing";
import { Sidebar } from "../sidebar/sidebar";

const BANK = `GET /v1/jig/${JIG}/question-bank/draft`;
const PATCH = `PATCH /v1/jig/${JIG}`;
const asset: Asset = { jig: jigResponse([module(1, "Cover")], { ageRanges: [AGES[0]], assessReview: { reshuffle_every_play: true, topic: "Chanukah" } }) };

beforeAll(async () => {
  stubServer();
  await initUser({ client: api });
});
beforeEach(() => vi.spyOn(console, "error").mockImplementation(() => undefined));
afterEach(async () => {
  unmountAll();
  document.body.innerHTML = "";
  await settle();
  vi.restoreAllMocks();
});

it("a draft that comes after the form: the form saves it before the sidebar asks for the bank", async () => {
  const server = publishServer(asset);
  server.on(BANK, { body: questionBank(["CardQuiz"]) });
  const editor = editorOf({ jigId: JIG }, { Jig: [JIG, "Publish"] }, []);
  await openPublish(editor);
  const dispose = render(() => <Sidebar editor={editor} />, document.body.appendChild(document.createElement("div")));
  await settle();
  server.sent.length = 0;
  fillFromAsset(editor.asset, asset);
  flush();
  await settle();
  expect(server.sent).toEqual([PATCH, BANK]);
  dispose();
});

it("after a publication the form saves the fresh draft before the JIG's card asks for the metadata", async () => {
  const server = publishServer(asset);
  await openPublish(editorWithAsset(asset));
  server.sent.length = 0;
  await click(byTestId("submit"));
  expect(server.sent.slice(-4)).toEqual([`GET /v1/jig/${JIG}/draft`, PATCH, "GET /v1/metadata", "GET /v1/category"]);
});
