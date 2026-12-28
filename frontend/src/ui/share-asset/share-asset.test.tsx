import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Asset } from "../../contract/index";
import { OverlayContainer } from "../overlay-container/overlay-container";
import { byText, click, component, get, hasComponent, mount, mouseDown, stubBrowser, unmountAll } from "../overlay/testing";
import { ShareAsset } from "./share-asset";
import { codeString, COPIED_TIMEOUT_MS } from "./state";

const mock = vi.hoisted(() => ({
  noAuth: vi.fn(),
  withAuth: vi.fn(),
  cancel: vi.fn(),
  copied: vi.fn(),
  limit: vi.fn(),
  post: vi.fn(),
  canShare: vi.fn(() => true),
  canPlay: vi.fn(() => true),
}));
vi.mock("../../lib/clipboard", () => ({ writeText: mock.copied }));
vi.mock("../../lib/paywall", () => ({ canPlayAsset: mock.canPlay, canShareAsset: mock.canShare }));
vi.mock("../../lib/iframe", () => ({ isInIframe: () => true, postToPlayerPopup: mock.post }));
vi.mock("../paywall-dialog/paywall-dialog", () => ({ dialogLimit: mock.limit }));
vi.mock("../toasts/toasts", () => ({ toastOnErr: (answer: unknown) => answer }));
vi.mock("../../lib/async-loader", () => ({
  createAsyncLoader: () => ({
    load: (task: (run: <T>(wait: T) => T, client: object) => Promise<void>) => void task((wait) => wait, { noAuth: mock.noAuth, withAuth: mock.withAuth }),
    cancel: mock.cancel,
    isLoading: () => false,
  }),
}));

beforeEach(() => {
  stubBrowser();
  vi.clearAllMocks();
  mock.canShare.mockReturnValue(true);
  mock.canPlay.mockReturnValue(true);
});
afterEach(() => {
  unmountAll();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

// Only the fields the popup reads; the rest of a response is not relevant here.
function asset(kind: "jig" | "playlist" | "resource", fields: object): Asset {
  const value: unknown = { [kind]: { id: "j", adminData: { premium: false }, shareUrl: "/share", studentShareUrl: "/student", ...fields } };
  return value as Asset;
}
const jig = () => asset("jig", { jigData: { displayName: "J", defaultPlayerSettings: { direction: "ltr", scoring: false, dragAssist: false } } });

function show(value: Asset, onActiveChange?: (active: boolean) => void) {
  return mount(() => (
    <>
      <ShareAsset asset={value} anchor={<b>share</b>} onActiveChange={onActiveChange} />
      <OverlayContainer />
    </>
  ));
}
const open = () => click(get("b", HTMLElement));
const settle = async () => {
  await new Promise((resolve) => setTimeout(resolve));
  flush();
};

it("the anchor toggles the popup, by mouse too", () => {
  const active: boolean[] = [];
  const { dispose } = show(jig(), (value) => active.push(value));
  open();
  expect(hasComponent("ShareMain")).toBe(true);
  open();
  expect(hasComponent("ShareMain")).toBe(false);
  open();
  mouseDown(get("b", HTMLElement));
  expect(hasComponent("ShareMain")).toBe(false);
  open();
  expect(hasComponent("ShareMain")).toBe(false);
  expect(active).toEqual([false, true, false, true, false]);
  dispose();
  expect(mock.post.mock.calls.map(([message]) => message.CloseButtonShown)).toEqual([true, false, true, false, true, true]);
});

it("a mousedown inside the popup does not close it", () => {
  show(jig());
  open();
  mouseDown(byText("Sharing Options"));
  expect(hasComponent("ShareMain")).toBe(true);
});

it("a mousedown in the popup reaches no listener inside it and none that bubbles to the window", () => {
  show(jig());
  open();
  const inside = vi.fn();
  const bubble = vi.fn();
  const capture = vi.fn();
  const heading = byText("Sharing Options");
  heading.addEventListener("mousedown", inside, true);
  window.addEventListener("mousedown", bubble);
  window.addEventListener("mousedown", capture, true);
  mouseDown(heading);
  window.removeEventListener("mousedown", bubble);
  window.removeEventListener("mousedown", capture, true);
  expect([inside, bubble, capture].map((listener) => listener.mock.calls.length)).toEqual([0, 0, 1]);
});

it("the anchor's own stopPropagation does not keep the popup closed", () => {
  mount(() => <><ShareAsset asset={jig()} anchor={<b ref={(b) => b.addEventListener("click", (event) => event.stopPropagation())}>share</b>} /><OverlayContainer /></>);
  open();
  expect(hasComponent("ShareMain")).toBe(true);
});

it("the embed copy button copies, and its click goes no further", () => {
  show(jig());
  open();
  click(byText("Embed this JIG"));
  const bubble = vi.fn();
  window.addEventListener("click", bubble);
  click(byText("Copy code"));
  expect(mock.copied).toHaveBeenCalledTimes(1);
  expect(bubble).not.toHaveBeenCalled();
  click(byText("< Back"));
  expect(bubble).toHaveBeenCalledTimes(1);
  window.removeEventListener("click", bubble);
});

it("lets a running request finish after it is removed", () => {
  mock.noAuth.mockReturnValue(new Promise(() => undefined));
  const { dispose } = show(jig());
  open();
  click(byText("Left to right"));
  dispose();
  expect(mock.noAuth).toHaveBeenCalledTimes(1);
  expect(mock.cancel).not.toHaveBeenCalled();
});

it("signs new URLs for a changed setting and disables the options meanwhile", async () => {
  let answer: (value: unknown) => void = () => undefined;
  mock.noAuth.mockReturnValue(new Promise((resolve) => (answer = resolve)));
  show(jig());
  open();
  click(byText("Left to right"));
  const option = () => byText("Share with code").parentElement?.hasAttribute("data-disabled");
  expect(mock.noAuth).toHaveBeenCalledWith("jig.ShareUrl", { jig_id: "j" }, { direction: "rtl", scoring: false });
  expect(option()).toBe(true);
  answer({ ok: true, value: { shareUrl: "/new", studentShareUrl: "/new-student" } });
  await settle();
  expect(option()).toBe(false);
  click(byText("Copy JIG link"));
  expect(mock.copied).toHaveBeenCalledWith("/new");
});

it("copies the link and shows it for three seconds", () => {
  vi.useFakeTimers();
  show(jig());
  open();
  click(byText("Copy JIG link"));
  expect(mock.copied).toHaveBeenCalledWith("/share");
  expect(byText("JIG link copied").hasAttribute("data-copied")).toBe(true);
  vi.advanceTimersByTime(COPIED_TIMEOUT_MS);
  flush();
  expect(byText("Copy JIG link").hasAttribute("data-copied")).toBe(false);
});

it("shows the limit dialog instead of sharing on a free plan", () => {
  mock.canShare.mockReturnValue(false);
  mock.canPlay.mockReturnValue(false);
  show(jig());
  open();
  click(byText("Share with code"));
  click(byText("Copy JIG link"));
  expect(mock.limit).toHaveBeenCalledTimes(2);
  expect(mock.copied).not.toHaveBeenCalled();
  expect(hasComponent("ShareMain")).toBe(true);
});

it("makes a student code with the settings and the name", async () => {
  mock.withAuth.mockResolvedValue({ ok: true, value: { index: 42, expires_at: "2027-02-03T12:00:00Z" } });
  show(jig());
  open();
  click(byText("Share with code"));
  const name = get("input", HTMLInputElement);
  name.value = "Class 1";
  name.dispatchEvent(new InputEvent("input", { bubbles: true }));
  click(get('[data-component="ShareGenCodeButton"] button', HTMLButtonElement));
  await settle();
  expect(mock.withAuth).toHaveBeenCalledWith("jig.codes.Create", {}, { jigId: "j", name: "Class 1", settings: { direction: "ltr", scoring: false, dragAssist: false } });
  const [code, url] = [...document.querySelectorAll("input")].map((input) => input.value);
  expect(code).toBe("000042");
  expect(url).toMatch(/\/kids\/000042$/);
  expect(document.body.textContent).toMatch(/Valid until .*2027/);
  click(byText("Copy code"));
  expect(mock.copied).toHaveBeenCalledWith("000042");
});

it("shows the QR code of a student code in place of the popup, until its X is clicked", async () => {
  const createObjectURL = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:qr");
  mock.withAuth.mockResolvedValue({ ok: true, value: { index: 42, expires_at: "2027-02-03T12:00:00Z" } });
  show(jig());
  open();
  click(byText("Share with code"));
  click(get('[data-component="ShareGenCodeButton"] button', HTMLButtonElement));
  await settle();
  click(byText("Show QR code"));
  expect(createObjectURL).toHaveBeenCalledTimes(1);
  expect(hasComponent("ShareCode")).toBe(false);
  expect(get("dialog img", HTMLImageElement).src).toBe("blob:qr");
  click(component("FaButton"));
  expect(document.querySelector("dialog")).toBeNull();
  expect(hasComponent("ShareMain")).toBe(false);
});

it("embeds the student URL", () => {
  show(jig());
  open();
  click(byText("Embed this JIG"));
  const code = '<iframe src="/student" width="960" height="540" allow="autoplay; fullscreen; microphone" frameborder="0"></iframe>';
  expect(get("textarea", HTMLTextAreaElement).value).toBe(code);
  click(byText("Copy code"));
  expect(mock.copied).toHaveBeenCalledWith(code);
  click(byText("< Back"));
  expect(hasComponent("ShareMain")).toBe(true);
});

it("a playlist copies its student link in place of a code, a resource without items an empty link", () => {
  const { dispose } = show(asset("playlist", {}));
  open();
  click(byText("Share with students"));
  expect(mock.copied).toHaveBeenLastCalledWith("/student");
  expect(byText("Playlist link copied")).toBeInstanceOf(HTMLElement);
  dispose();
  document.body.innerHTML = "";
  show(asset("resource", { resourceData: { additionalResources: [] } }));
  open();
  expect(component("ShareMain").textContent).not.toContain("Embed");
  click(byText("Copy resource link"));
  expect(mock.copied).toHaveBeenLastCalledWith("");
});

it("pads a code to six digits", () => {
  expect(codeString(7)).toBe("000007");
});
