import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { defaultJigPlayerOptions } from "../../lib/asset";
import { click, component, get, hasComponent, mount, unmountAll } from "../overlay/testing";
import { PlayerPopup } from "./player-popup";
import { iframeSignedUrl } from "./signed-url";

const mock = vi.hoisted(() => ({ noAuth: vi.fn() }));
vi.mock("../../lib/settings", () => ({ SETTINGS: { remoteTarget: "local" } }));
vi.mock("../../lib/async-loader", () => ({
  createAsyncLoader: () => ({
    load: (task: (run: <T>(wait: T) => T, client: object) => Promise<void>) => void task((wait) => wait, { noAuth: mock.noAuth }),
    cancel: () => undefined,
    isLoading: () => false,
  }),
}));

beforeEach(() => {
  vi.clearAllMocks();
});
afterEach(unmountAll);

const settle = async () => {
  await new Promise((resolve) => setTimeout(resolve));
  flush();
};
const post = async (data: unknown) => {
  window.dispatchEvent(new MessageEvent("message", { data: { data }, source: get("iframe", HTMLIFrameElement).contentWindow }));
  await settle();
};
const jigId = "00000000-0000-0000-0000-000000000001";

it("loads the signed URL with the options' settings, and the player closes it and hides the X", async () => {
  mock.noAuth.mockResolvedValue({ ok: true, value: { shareUrl: "/share", studentShareUrl: "/student" } });
  const onClose = vi.fn();
  const playerOptions = { Jig: { ...defaultJigPlayerOptions(), is_student: true, direction: "RightToLeft", scoring: true } } as const;
  mount(() => <PlayerPopup assetId={{ jigId }} playerOptions={playerOptions} onClose={onClose} />);
  await settle();
  expect(mock.noAuth).toHaveBeenCalledWith("jig.ShareUrl", { jig_id: jigId }, { direction: "rtl", scoring: true });
  expect(get("iframe", HTMLIFrameElement).getAttribute("src")).toBe("/student");
  expect(component("PlayerPopup").dataset["size"]).toBe("aspect-ratio");
  await post({ CloseButtonShown: false });
  expect(hasComponent("FaButton")).toBe(false);
  await post({ CloseButtonShown: true });
  click(component("FaButton"));
  await post("Close");
  expect(onClose).toHaveBeenCalledTimes(2);
});

it.each([
  // components/src/player_popup/state.rs:132-141: the student's address only for a student.
  ["the teacher's address of a JIG", { jigId }, undefined, "jig.ShareUrl", { jig_id: jigId }, { direction: null, scoring: null }, "https://api.jigzi.test/share?sig=1"],
  ["the student's address of a JIG", { jigId }, { Jig: { ...defaultJigPlayerOptions(), is_student: true } }, "jig.ShareUrl", { jig_id: jigId }, { direction: null, scoring: null }, "https://api.jigzi.test/student?sig=2"],
  ["a playlist, which has one address", { playlistId: "p" }, undefined, "playlist.ShareUrl", { playlist_id: "p" }, {}, "https://api.jigzi.test/share?sig=1"],
  ["a course, which has one address", { courseId: "c" }, undefined, "course.ShareUrl", { course_id: "c" }, {}, "https://api.jigzi.test/share?sig=1"],
] as const)("a published asset is asked for its signed address, once: %s", async (_what, assetId, playerOptions, endpoint, path, request, signed) => {
  mock.noAuth.mockResolvedValue({ ok: true, value: { shareUrl: "https://api.jigzi.test/share?sig=1", studentShareUrl: "https://api.jigzi.test/student?sig=2" } });
  mount(() => <PlayerPopup assetId={assetId} playerOptions={playerOptions} onClose={() => undefined} />);
  expect(document.querySelector("iframe"), "no frame before the answer").toBeNull();
  await settle();
  expect(mock.noAuth.mock.calls).toEqual([[endpoint, path, request]]);
  // Served from this frontend's own iframe origin, with the path and the signature as the API gave them.
  expect(get("iframe", HTMLIFrameElement).getAttribute("src")).toBe(signed.replace("https://api.jigzi.test", "http://localhost:4104"));
  expect(component("PlayerPopup").textContent).not.toContain("Preview mode");
});

it("without a signed address after an API error no player opens, and the popup can still be closed", async () => {
  mock.noAuth.mockResolvedValue({ ok: false, error: { kind: "status", status: 500 } });
  const onClose = vi.fn();
  mount(() => <PlayerPopup assetId={{ jigId }} onClose={onClose} />);
  await settle();
  expect(document.querySelector("iframe")).toBeNull();
  click(component("FaButton"));
  expect(onClose).toHaveBeenCalledTimes(1);
});

it("opens a draft by its route, with the preview label and without a request", async () => {
  const playerOptions = { Jig: { ...defaultJigPlayerOptions("Draft") } } as const;
  mount(() => <PlayerPopup assetId={{ jigId }} playerOptions={playerOptions} onClose={() => undefined} />);
  await settle();
  expect(mock.noAuth).not.toHaveBeenCalled();
  expect(get("iframe", HTMLIFrameElement).getAttribute("src")).toBe(`http://localhost:4104/asset/play/jig/${jigId}?draft_or_live=draft&is_student=false&quota=false`);
  expect(component("PlayerPopup").textContent).toContain("Preview mode");
});

it.each([
  ["a JIG that a student made", { jigId }, { Jig: { ...defaultJigPlayerOptions("Draft"), is_student: true } }, false],
  ["a playlist", { playlistId: "p" }, { Playlist: { draft_or_live: "Draft", is_student: true } }, true],
] as const)("the preview label on a draft for a student: %s", (_what, assetId, playerOptions, isLabelled) => {
  mount(() => <PlayerPopup assetId={assetId} playerOptions={playerOptions} onClose={() => undefined} />);
  expect(component("PlayerPopup").textContent.includes("Preview mode")).toBe(isLabelled);
});

it("keeps the page from scrolling while it is open", () => {
  const { dispose } = mount(() => <PlayerPopup assetId={{ playlistId: "p" }} signedUrl="/x" onClose={() => undefined} />);
  const rules = () => [...document.head.querySelectorAll("style")].flatMap((style) => [...(style.sheet?.cssRules ?? [])].map((rule) => rule.cssText)).filter((text) => text.includes("overflow: hidden !important"));
  expect(rules()).toHaveLength(1);
  expect(component("PlayerPopup").dataset["size"]).toBe("full-screen");
  dispose();
  expect(rules()).toHaveLength(0);
});

it("serves the signed path from this frontend's iframe origin", () => {
  expect(iframeSignedUrl("/asset/play", "sandbox")).toBe("/asset/play");
  expect(iframeSignedUrl("https://elsewhere.test/asset/play/x?sig=1", "sandbox")).toBe("https://sandbox.jigzi.org/asset/play/x?sig=1");
});
