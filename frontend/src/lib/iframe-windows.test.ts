// @vitest-environment node
// Which window a message goes to, and when a page is in a frame. A browser window cannot be replaced, so these tests run
// without one and put a plain object in its place.
import { beforeEach, expect, it, vi } from "vitest";
import { isInIframe, postToAssetEditor, postToJigEditor, postToJigPlayer, postToPlayerPopup } from "./iframe";

const top = { postMessage: vi.fn() };
const parent = { postMessage: vi.fn(), location: {} };
const page = { top, parent, location: parent.location };

beforeEach(() => {
  page.location = parent.location;
  Reflect.set(globalThis, "window", page);
});

it("the editor is the top window, the player and the popup the parent", () => {
  postToJigEditor("Next");
  postToAssetEditor("Publish");
  expect(top.postMessage.mock.calls).toEqual([
    [{ data: "Next" }, "*"],
    [{ data: "Publish" }, "*"],
  ]);
  postToJigPlayer("Next");
  postToPlayerPopup("Close");
  expect(parent.postMessage.mock.calls).toEqual([
    [{ data: "Next" }, "*"],
    [{ data: "Close" }, "*"],
  ]);
});

it("a page is in an iframe when its parent is another page", () => {
  expect(isInIframe()).toBe(false);
  page.location = {};
  expect(isInIframe()).toBe(true);
});
