// "Scan my card": the dialog, the camera's life and what a QR code may say. The camera and the reader are stood in for.
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { mount, unmountAll } from "../../../ui/overlay/testing";
import { boxes, button, fakeApi, find, keys, makeClass, NOA, padError, paste, press, queryAll, signedIn, stubKidsBrowser, textOf, type FakeApi } from "../testing";
import { KidZonePage } from "./kid-zone-page";
import { parseScanned } from "./scanner";

const reader = vi.hoisted(() => ({ texts: [] as (string | undefined)[] }));
vi.mock("./read-qr-code", () => ({ createQrReader: () => () => reader.texts.shift() }));

let api: FakeApi;
const stop = vi.fn();
const getUserMedia = vi.fn();
const stream = { getTracks: () => [{ stop }, { stop }] };

beforeEach(async () => {
  vi.useFakeTimers();
  stubKidsBrowser();
  api = fakeApi();
  reader.texts = [];
  stop.mockClear();
  getUserMedia.mockReset().mockResolvedValue(stream);
  Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia }, configurable: true });
  Object.defineProperty(HTMLMediaElement.prototype, "srcObject", { value: null, writable: true, configurable: true });
  HTMLMediaElement.prototype.play = () => Promise.reject(new DOMException("no", "AbortError"));
  mount(() => <KidZonePage code={null} takeCard={() => null} />);
  await forward(5);
  api.sent.length = 0;
});
afterEach(() => {
  vi.useRealTimers();
  unmountAll();
  Reflect.deleteProperty(navigator, "mediaDevices");
  Reflect.deleteProperty(HTMLMediaElement.prototype, "srcObject");
});

async function forward(ms: number): Promise<void> {
  await vi.advanceTimersByTimeAsync(ms);
  flush();
}
const message = (): string => textOf('dialog p[role="status"]');
const isOpen = (): boolean => queryAll("dialog").length > 0;
const NOT_A_CARD = "That isn’t a KidZone card. Try the square on your card.";

it("opens over an emptied pad, with the camera on the back, and lets go of it when closed", async () => {
  keys("1", "2");
  press("Scan my card");
  await forward(5);
  expect(getUserMedia.mock.calls).toEqual([[{ video: { facingMode: "environment" } }]]);
  expect([message(), find<HTMLVideoElement>("video").muted, find("dialog").getAttribute("aria-label")]).toEqual(["Hold the square on your card in front of the camera.", true, "Scan my card"]);
  keys("3");
  expect([boxes(), stop.mock.calls.length]).toEqual(["______", 0]);
  press("Close");
  expect([isOpen(), stop.mock.calls.length]).toEqual([false, 2]);
  press("Scan my card");
  await forward(5);
  find("dialog").dispatchEvent(new Event("cancel"));
  flush();
  expect([isOpen(), stop.mock.calls.length]).toEqual([false, 4]);
});

it("says that there is no camera", async () => {
  getUserMedia.mockRejectedValue(new DOMException("no", "NotAllowedError"));
  press("Scan my card");
  await forward(5);
  expect(message()).toBe("The camera isn’t available here. Close this and type your code instead.");
  expect(find<HTMLVideoElement>("video").hidden).toBe(true);
  press("Close");
  Reflect.deleteProperty(navigator, "mediaDevices");
  press("Scan my card");
  await forward(5);
  expect(message()).toBe("The camera isn’t available here. Close this and type your code instead.");
});

it("stops a camera that comes on after the window was closed", async () => {
  let allow: (value: unknown) => void = () => undefined;
  getUserMedia.mockReturnValue(new Promise((resolve) => (allow = resolve)));
  press("Scan my card");
  press("Close");
  allow(stream);
  await forward(1000);
  expect(stop).toHaveBeenCalledTimes(2);
});

it("signs in with a card, five looks a second, and says what is no card", async () => {
  api.replies = { ...signedIn(), "POST /v1/kids/session/card": [201, NOA] };
  reader.texts = [undefined, "https://example.org/", "https://jigzi.org/kids#card=tok-1"];
  press("Scan my card");
  await forward(399);
  expect(message()).toBe("Hold the square on your card in front of the camera.");
  await forward(2);
  expect([message(), api.sent.length]).toEqual([NOT_A_CARD, 0]);
  await vi.advanceTimersByTimeAsync(198);
  flush();
  expect(isOpen()).toBe(true);
  vi.advanceTimersByTime(2);
  await Promise.resolve();
  flush();
  expect([isOpen(), stop.mock.calls.length, button("1").disabled]).toEqual([false, 2, true]);
  await forward(50);
  expect(api.sent[0]).toMatchObject({ to: "POST /v1/kids/session/card", body: { token: "tok-1" } });
  expect(textOf("h1")).toBe("Hi Noa");
});

it("opens the class of a class's own code, and says why a card was refused", async () => {
  api.replies = { "POST /v1/kids/code": [200, { class: makeClass(["Noa"]) }], "POST /v1/kids/session/card": [401, {}] };
  reader.texts = ["https://jigzi.org/kids#card=old"];
  press("Scan my card");
  await forward(250);
  expect(padError()).toBe("This card doesn’t work any more. Ask your teacher for a new one.");
  expect(button("1").disabled).toBe(false);
  reader.texts = ["https://jigzi.org/kids/123456"];
  press("Scan my card");
  await forward(250);
  expect(api.sent.at(-1)).toMatchObject({ to: "POST /v1/kids/code", body: { code: 123456 } });
  expect(textOf("h1")).toBe("Welcome!");
});

it("still takes a pasted code while it is open", async () => {
  api.replies = { "POST /v1/kids/code": [200, { class: makeClass(["Noa"]) }] };
  press("Scan my card");
  paste("123456");
  await forward(5);
  expect([isOpen(), textOf("h1")]).toEqual([false, "Welcome!"]);
});

it("turns the camera off when the page is left with the window open", async () => {
  press("Scan my card");
  await forward(5);
  unmountAll();
  expect(stop).toHaveBeenCalled();
});

it.each([
  ["https://jigzi.org/kids#card=a#b", { kind: "Card", token: "a#b" }],
  ["https://jigzi.org/kids/000123", { kind: "Code", code: 123 }],
  ["https://jigzi.org/kids/12345", undefined],
  ["https://jigzi.org/kids/12345x", undefined],
  ["https://jigzi.org/kids/family#1", undefined],
  ["123456", undefined],
])("reads %s", (text, found) => {
  expect(parseScanned(text)).toEqual(found);
});
