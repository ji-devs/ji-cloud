import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { CourseUnit } from "../../../../contract/index";
import { byText, click, get, mount, stubBrowser, unmountAll } from "../../../../ui/overlay/testing";
import { COURSE_ID, makeCourse, makeUnit } from "../testing";
import { CoursePlayer } from "./course-player";

const mock = vi.hoisted(() => ({ noAuth: vi.fn(), withAuth: vi.fn(), post: vi.fn(), dialog: vi.fn(), can: vi.fn(() => true), inFrame: vi.fn(() => true) }));
vi.mock("../../../../lib/iframe", async (original) => ({ ...(await original<object>()), postToPlayerPopup: mock.post }));
vi.mock("../jig/in-frame", () => ({ isInFrame: mock.inFrame }));
vi.mock("../../../../ui/share-asset/share-asset", () => ({ ShareAsset: () => null }));
vi.mock("../../../../lib/paywall", () => ({ canPlayCourse: mock.can }));
vi.mock("../../../../ui/paywall-dialog/paywall-dialog", () => ({ dialogPlay: mock.dialog }));
vi.mock("../../../../ui/unit-value-view/unit-value-view", () => ({ UnitValueView: (props: { value: CourseUnit }) => <i>{props.value.id}</i> }));
vi.mock("../../../../lib/async-loader", () => ({
  createAsyncLoader: () => ({
    load: (task: (run: <T>(wait: T) => T, client: object) => Promise<void>) => void task((wait) => wait, { noAuth: mock.noAuth, withAuth: mock.withAuth }),
    cancel: () => undefined,
  }),
}));

beforeEach(() => {
  stubBrowser();
  vi.clearAllMocks();
  mock.can.mockReturnValue(true);
});
afterEach(unmountAll);

async function open(units: readonly CourseUnit[], unitId: string | null = null): Promise<void> {
  mock.noAuth.mockResolvedValue({ ok: true, value: makeCourse(units) });
  mount(() => <CoursePlayer courseId={COURSE_ID} unitId={unitId} options={{ draft_or_live: "Live", is_student: false }} />);
  await new Promise((resolve) => setTimeout(resolve));
  flush();
}

const units = (count: number): CourseUnit[] => Array.from({ length: count }, (_, at) => makeUnit(at));
const all = (selector: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(selector)];
const text = (selector: string): string => get(selector, HTMLElement).textContent.replace(/\s+/g, " ").trim();
const play = (at: number): void => click(all('[data-slot="play-button"]')[at] as HTMLElement);
const numbers = (): string[] => all('[data-testid="player.unitButton"]').map((button) => button.textContent + ("active" in button.dataset ? "*" : "") + ("done" in button.dataset ? "+" : ""));

it("opens a unit with the buttons of its page, marks it, and goes back to the landing", async () => {
  await open(units(12));
  play(10);
  expect(numbers()).toEqual(["11*+", "12"]);
  click(all('[data-testid="player.unitButton"]')[1] as HTMLElement);
  expect(numbers()).toEqual(["11+", "12*+"]);
  expect(mock.post.mock.calls).toEqual([[{ CloseButtonShown: false }]]);
  click(all("dialog > main > [data-component=FaButton]")[0] as HTMLElement);
  expect(document.querySelector("dialog")).toBeNull();
  expect(mock.post).toHaveBeenLastCalledWith({ CloseButtonShown: true });
  expect(all('[data-component="PlaylistItem"]').flatMap((item, at) => ("done" in item.dataset ? [at] : []))).toEqual([10, 11]);
});

it("opens the unit of the address at once, over the first page of buttons, unmarked", async () => {
  await open(units(21), makeUnit(14).id);
  expect(get("dialog i", HTMLElement).textContent).toBe(makeUnit(14).id);
  expect(numbers()).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]);
});

it("shows the full description of a unit in the popup and on the landing", async () => {
  const full = "x".repeat(120);
  await open([makeUnit(0, { description: full })]);
  click(get('[data-slot="read-more"]', HTMLElement));
  expect(text('[data-slot="popup-info"]')).toBe(`Unit 1${full}Close`);
  play(0);
  expect(document.querySelector('[data-slot="popup-info"]')).toBeNull();
  expect(text("dialog p")).toBe(`${"x".repeat(100)} Read more`);
  click(get("dialog p [data-component=ButtonEmpty]", HTMLElement));
  expect(text('[data-testid="player.unitInfo"]')).toBe(`Unit 1${full} Close`);
  click(byText("Close"));
  expect(document.querySelector('[data-testid="player.unitInfo"]')).toBeNull();
});

it("shows only the paywall when the person may not play it", async () => {
  mock.can.mockReturnValue(false);
  await open(units(1), makeUnit(0).id);
  expect(mock.dialog).toHaveBeenCalledTimes(1);
  expect(document.querySelector("dialog")).toBeNull();
  expect(document.querySelector('[data-component="PlaylistMain"]')).toBeNull();
});
