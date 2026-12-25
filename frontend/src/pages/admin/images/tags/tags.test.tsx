import { afterEach, beforeEach, expect, it } from "vitest";
import { mount, stubBrowser } from "../../../../ui/overlay/testing";
import { buttonOf, cleanUp, press, settle, startServer, takeSent, type FakeServer } from "../../users/testing";
import { hasCrashed, isLoading, TAGS, textsOf } from "../testing";
import { ImageTagsPage } from "./tags";

const LIST = "GET /v1/image/tag/all";
let server: FakeServer;
beforeEach(() => {
  stubBrowser();
  server = startServer();
});
afterEach(cleanUp);

async function open(image_tags: object[]): Promise<void> {
  server.answers = { ...server.answers, [LIST]: { image_tags } };
  mount(() => <ImageTagsPage />);
  await settle();
}

it("lists the tags of the database, and SYNC with the same tags asks for nothing", async () => {
  await open(TAGS.image_tags);
  expect(textsOf("li")).toEqual(TAGS.image_tags.map(({ display_name }) => display_name));
  takeSent(server);
  await press(buttonOf("SYNC"));
  expect([takeSent(server), isLoading()]).toEqual([[], false]);
});

it("SYNC makes the missing tags, corrects names, then deletes the others", async () => {
  server.answers = { "POST /v1/image/tag/2": { index: 2, display_name: "I Spy" }, "PATCH /v1/image/tag/3": null, "DELETE /v1/image/tag/77": null };
  await open([...TAGS.image_tags.filter(({ index }) => index > 3), { index: 77, display_name: "Old" }, ...TAGS.image_tags.slice(0, 2), { index: 3, display_name: "Choices" }]);
  takeSent(server);
  await press(buttonOf("SYNC"));
  expect(takeSent(server)).toEqual(['POST /v1/image/tag/2 {"display_name":"I Spy"}', 'PATCH /v1/image/tag/3 {"display_name":"Multiple Choice","index":null}', "DELETE /v1/image/tag/77"]);
  expect([...textsOf("li")].sort()).toEqual(TAGS.image_tags.map(({ display_name }) => display_name).sort());
});

it("a failed list and a failed step of SYNC are a crash, with the steps before it done", async () => {
  server.answers = { "POST /v1/image/tag/0": TAGS.image_tags[0] };
  await open([]);
  takeSent(server);
  await press(buttonOf("SYNC"));
  expect([takeSent(server).length, hasCrashed()]).toEqual([2, true]);
  cleanUp();
  server.answers = {};
  mount(() => <ImageTagsPage />);
  await settle();
  expect(hasCrashed()).toBe(true);
});
