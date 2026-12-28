import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { get, mount, unmountAll } from "../overlay/testing";
import { ModuleThumbnail } from "./module-thumbnail";

const mock = vi.hoisted(() => ({ call: vi.fn(() => Promise.resolve()), listen: vi.fn(), stop: vi.fn() }));
vi.mock("../../lib/screenshot", () => ({ callScreenshotService: mock.call }));
vi.mock("../../lib/firebase", () => ({ listenForScreenshotUpdates: mock.listen }));

beforeEach(() => {
  vi.clearAllMocks();
  mock.listen.mockReturnValue(mock.stop);
});
afterEach(unmountAll);

const assetId = { jigId: "j" };
const module = (complete: boolean) => ({ id: "m", stable_id: "s", kind: "Memory", is_complete: complete }) as const;

it.each([
  [true, 1],
  [false, 0],
])("asks for a screenshot when the image is missing and is_complete is %s", (complete, calls) => {
  const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
  mount(() => <ModuleThumbnail assetId={assetId} module={module(complete)} fallback="Module" draftOrLive="draft" />);
  get("img", HTMLImageElement).dispatchEvent(new Event("error"));
  expect(mock.call).toHaveBeenCalledTimes(calls);
  expect(info.mock.calls).toEqual(complete ? [] : [["not complete"]]);
  if (complete) expect(mock.call).toHaveBeenCalledWith(assetId, "m", "Memory", "draft");
  expect(mock.listen).not.toHaveBeenCalled();
});

it("a live thumbnail loads the image again on an update and stops listening", () => {
  vi.spyOn(Date, "now").mockReturnValueOnce(1).mockReturnValue(2);
  const { dispose } = mount(() => <ModuleThumbnail assetId={assetId} module={module(true)} fallback="Asset" draftOrLive="live" live />);
  const before = get("img", HTMLImageElement).src;
  mock.listen.mock.lastCall?.[2]();
  flush();
  expect(get("img", HTMLImageElement).src).not.toBe(before);
  dispose();
  expect(mock.stop).toHaveBeenCalledTimes(1);
  vi.restoreAllMocks();
});

// components/src/module/_common/thumbnail/dom.rs: only the fallback Module names the kind, and the placeholder follows it.
it.each([
  ["Module", "module/_common/thumb-placeholder.svg"],
  ["Asset", "jig/thumb-placeholder.svg"],
  ["Unit", "jig/thumb-placeholder.svg"],
] as const)("the placeholder of a missing image with the fallback %s", (fallback, placeholder) => {
  mount(() => <ModuleThumbnail assetId={assetId} module={module(true)} fallback={fallback} draftOrLive="draft" />);
  get("img", HTMLImageElement).dispatchEvent(new Event("error"));
  flush();
  expect(get("img", HTMLImageElement).src).toContain(placeholder);
});

it("without a module only the placeholder shows: nothing is asked for and nothing listened to", () => {
  mount(() => <ModuleThumbnail assetId={assetId} module={undefined} fallback="Asset" draftOrLive="live" live />);
  expect(get("img", HTMLImageElement).src).toContain("jig/thumb-placeholder.svg");
  get("img", HTMLImageElement).dispatchEvent(new Event("error"));
  expect(mock.call).not.toHaveBeenCalled();
  expect(mock.listen).not.toHaveBeenCalled();
});
