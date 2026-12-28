import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { CourseUnitValue } from "../../contract/index";
import { component, get, mount, unmountAll } from "../overlay/testing";
import { UnitThumbnail } from "../unit-thumbnail/unit-thumbnail";
import { jigPlayId, UnitValueView } from "./unit-value-view";

const mock = vi.hoisted(() => ({ noAuth: vi.fn() }));
vi.mock("../../lib/settings", () => ({ SETTINGS: { remoteTarget: "local" } }));
vi.mock("../../lib/async-loader", () => ({
  createAsyncLoader: () => ({
    load: (task: (run: <T>(wait: T) => T, client: object) => Promise<void>) => void task((wait) => wait, { noAuth: mock.noAuth }),
    cancel: () => undefined,
  }),
}));

const JIG = "00000000-0000-4000-8000-000000000001";
const VIDEO = { url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", start_at: 5, end_at: 20, captions: false, muted: false, autoplay: false, loop: false, done_action: null };

beforeEach(() => {
  mock.noAuth.mockReset();
  mock.noAuth.mockResolvedValue({ ok: true, value: { shareUrl: "https://pages.test/share", studentShareUrl: "https://pages.test/student" } });
});
afterEach(unmountAll);

const settle = async (): Promise<void> => {
  await new Promise((resolve) => setTimeout(resolve));
  flush();
};

it.each([
  ["a teacher", false, "https://pages.test/share"],
  ["a student", true, "https://pages.test/student"],
])("opens the link of a JIG as it is, then at the signed address for %s", async (_who, isStudent, signed) => {
  const link = `https://jigzi.org/asset/play/jig/${JIG}`;
  mount(() => <UnitValueView value={{ link }} isStudent={isStudent} />);
  expect(get("iframe", HTMLIFrameElement).getAttribute("src")).toBe(link);
  await settle();
  expect(mock.noAuth.mock.calls).toEqual([["jig.ShareUrl", { jig_id: JIG }, { direction: null, scoring: null }]]);
  expect(get("iframe", HTMLIFrameElement).getAttribute("src")).toBe(signed);
});

it("keeps any other link, and the link of a JIG that has no signed address", async () => {
  mount(() => <UnitValueView value={{ link: "https://example.org/page" }} />);
  await settle();
  expect(mock.noAuth).not.toHaveBeenCalled();
  expect(get("iframe", HTMLIFrameElement).getAttribute("src")).toBe("https://example.org/page");
  unmountAll();
  mock.noAuth.mockResolvedValue({ ok: false, error: {} });
  const link = `https://jigzi.org/asset/play/jig/${JIG}`;
  mount(() => <UnitValueView value={{ link }} />);
  await settle();
  expect(get("iframe", HTMLIFrameElement).getAttribute("src")).toBe(link);
});

it("opens only links to web pages", async () => {
  mount(() => <UnitValueView value={{ link: "data:text/html,a" }} />);
  await settle();
  expect(get("iframe", HTMLIFrameElement).getAttribute("src")).toBe("about:blank");
});

it("shows a sound with controls, a PDF in a frame, an image and a video", () => {
  const show = (value: CourseUnitValue): void => {
    unmountAll();
    mount(() => <UnitValueView value={value} />);
  };
  show({ audioId: JIG });
  expect(get("audio", HTMLAudioElement).controls).toBe(true);
  expect(get("audio", HTMLAudioElement).getAttribute("src")).toContain(JIG);
  show({ pdfId: JIG });
  expect(get("iframe", HTMLIFrameElement).getAttribute("src")).toContain(JIG);
  show({ imageId: JIG });
  expect(component("ImgJi")).toBeDefined();
  show({ video: VIDEO });
  expect(component("VideoYoutubePlayer")).toBeDefined();
});

it("draws the kind of a unit that has no picture of its own", () => {
  const file = (value: CourseUnitValue): string | null => {
    unmountAll();
    mount(() => <UnitThumbnail value={value} slot="thumbnail" />);
    return get('[data-slot="thumbnail"] img', HTMLImageElement).getAttribute("src");
  };
  expect(file({ audioId: JIG })).toMatch(/thumbnail-audio\.svg$/);
  expect(file({ link: "https://example.org/" })).toMatch(/thumbnail-link\.svg$/);
  expect(file({ pdfId: JIG })).toMatch(/thumbnail-pdf\.svg$/);
});

it.each([
  [`https://jigzi.org/asset/play/jig/${JIG}`, JIG],
  [`http://localhost:4211/asset/play/jig/${JIG}/${JIG}?is_student=true`, JIG],
  [`https://jigzi.org/asset/play/playlist/${JIG}`, undefined],
  ["https://jigzi.org/asset/play/jig/debug", undefined],
  ["no address", undefined],
])("reads the JIG of %s", (link, id) => {
  expect(jigPlayId(link)).toBe(id);
});
