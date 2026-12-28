import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { DragDropContent } from "../../../../../../contract/index";
import { index as at } from "../../../../../../lib/crash";
import { getResizeInfo, setResizeInfo } from "../../../../../../lib/stage";
import { click, get, mount, unmountAll } from "../../../../../../ui/overlay/testing";
import { getHitIndex } from "../../../../../systems/collision/stickers-traces/pixels";
import { AUDIO, item, target, TRACE } from "../../../play/base/testing";
import { measure, pointer, stickers } from "../../../testing";
import { createSidebar, setPhases, type StickerPhase, type TracePhase } from "../sidebar/state";
import { createTestBase } from "../testing";
import { createMainDrag } from "./drag/state";
import { Main } from "./main";
import { createMainSelect } from "./select/state";
import { createMain } from "./state";

vi.mock("../../../../../systems/stickers/stickers-raw", () => import("../../../testing"));
vi.mock("../../../../../systems/stickers/stickers", () => ({ Stickers: (props: { embedTags: unknown }) => document.createTextNode(`editable stickers ${JSON.stringify(props.embedTags)}`) }));
vi.mock("../../../../../systems/traces/edit/edit", () => ({ TracesEdit: () => document.createTextNode("editable traces") }));
vi.mock("../../../../../systems/collision/stickers-traces/pixels", () => ({ getHitIndex: vi.fn() }));

beforeEach(() => {
  document.elementFromPoint = () => null;
  vi.stubGlobal("ResizeObserver", class { observe(): void {} disconnect(): void {} });
  setResizeInfo({ ...getResizeInfo(), width: 1000, height: 1000, scale: 0.5 });
  vi.mocked(getHitIndex).mockReset();
});
afterEach(unmountAll);

const CONTENT: Partial<DragDropContent> = {
  items: [item("a", "Interactive"), item("b", "Static")],
  item_targets: [target(0, 0)],
  target_areas: [{ trace: TRACE }],
};
function open(content: Partial<DragDropContent> = CONTENT) {
  const test = createTestBase(content);
  const sidebar = createSidebar(test.base);
  mount(() => <Main state={createMain(test.base, sidebar)} />);
  const show = (stickerPhase: StickerPhase, tracePhase?: TracePhase): void => {
    setPhases(sidebar, stickerPhase, tracePhase);
    flush();
  };
  return { ...test, sidebar, show };
}
const outlines = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-testid="dragDrop.outline"]')];
const clickArea = (): HTMLElement => get('[data-slot="click-area"]', HTMLElement);

it("has the design grid over what the open step shows", () => {
  const { show } = open();
  expect(get('[data-testid="dragDrop.grid"]', HTMLElement).dataset["path"]).toBe("jig/play/design-grid-jig.svg");
  show({ kind: "Scene" });
  expect(document.body.textContent).toContain("editable stickers");
  show({ kind: "Static" }, "Edit");
  expect(document.body.textContent).toContain("editable traces");
  expect(stickers().map(({ textContent }) => textContent)).toEqual(["a", "b"]);
  show({ kind: "Static" });
  expect(document.body.textContent).not.toContain("editable");
});

it("draws no part of a YouTube embed in any step", () => {
  const { base, show } = open();
  show({ kind: "Scene" });
  expect(document.body.textContent).toContain(JSON.stringify({ thumbnail: false, player: false, playButton: false }));
  for (const phase of [{ kind: "Static" }, { kind: "Select", state: createMainSelect(base) }, { kind: "Drag", state: createMainDrag(base) }] as const) {
    show(phase);
    expect(stickers().length).toBeGreaterThan(0);
    expect(new Set(stickers().map(({ dataset }) => dataset["embedtags"]))).toEqual(new Set([""]));
  }
});

it("shows the still stickers in the theme that the editor was opened with", () => {
  const { base, show } = open();
  base.setTheme("HappyBrush");
  show({ kind: "Static" });
  expect(at(stickers(), 0).dataset["theme"]).toBe("Chalkboard");
  show({ kind: "Select", state: createMainSelect(base) });
  expect(at(stickers(), 0).dataset["theme"]).toBe("HappyBrush");
});

it("makes a clicked item one that can be dragged, with a thick outline while it is selected", () => {
  const { base, show, last } = open();
  show({ kind: "Select", state: createMainSelect(base) });
  expect(outlines()).toHaveLength(1);
  click(at(stickers(), 1));
  expect(last()?.items[1]?.kind).toEqual({ Interactive: { audio: null, target_transform: null } });
  expect(outlines().map((outline) => outline.hasAttribute("data-linethick"))).toEqual([false, true]);
  click(at([...document.querySelectorAll<HTMLElement>('[data-testid="dragDrop.deselect"]')], 1));
  expect(last()?.items[1]?.kind).toBe("Static");
  expect(outlines()).toHaveLength(1);
});

it("puts the outline around the measured item, in the pixels of the stage", () => {
  const { base, show } = open();
  show({ kind: "Select", state: createMainSelect(base) });
  measure(at(stickers(), 0));
  expect(at(outlines(), 0).style).toMatchObject({ width: "50px", height: "25px" });
});

it("has a player for the audio of an item, when it has one", () => {
  const { base, show } = open({ items: [item("a", { Interactive: { audio: AUDIO, target_transform: null } }), item("b", "Interactive")] });
  show({ kind: "Select", state: createMainSelect(base) });
  expect(document.querySelectorAll('[data-testid="dragDrop.itemAudio"]')).toHaveLength(1);
});

it("moves the sticker itself with the primary pointer in Select, and saves it at the end", () => {
  const { base, show, saves } = open();
  show({ kind: "Select", state: createMainSelect(base) });
  pointer("pointerdown", 0, 0, clickArea(), false);
  expect(base.dragItemSelectedIndex.get()).toBeNull();
  pointer("pointerdown", 0, 0, clickArea());
  expect(base.dragItemSelectedIndex.get()).toBe(0);
  pointer("pointermove", 400, 0, window, false);
  for (const x of [50, 100, 150]) pointer("pointermove", x, 0);
  expect(saves).toHaveLength(0);
  pointer("pointerup", 150, 0);
  expect(saves).toHaveLength(1);
  const { sticker } = at(saves, 0).items[0] ?? {};
  expect(sticker !== undefined && "Text" in sticker && sticker.Text.transform.translation[0]).toBeCloseTo(0.15);
  expect(at(saves, 0).item_targets).toEqual([target(0, 0)]);
});

it("a click makes an item one that can be dragged in the Select tab only", () => {
  const { base, show } = open();
  show({ kind: "Select", state: createMainSelect(base) });
  base.choosesItems.set(false);
  flush();
  at(stickers(), 1).click();
  expect(base.stickers.list.get()[1]?.kind.get()).toBe("Static");
  base.choosesItems.set(true);
  at(stickers(), 1).click();
  expect(base.stickers.list.get()[1]?.kind.get()).not.toBe("Static");
});

it("saves nothing for a press on an item that can be dragged already", () => {
  const { base, show, saves } = open();
  show({ kind: "Select", state: createMainSelect(base) });
  pointer("pointerdown", 0, 0, clickArea());
  pointer("pointerup", 0, 0);
  expect(saves).toEqual([]);
});

it("draws every item in Place, a faint copy of one that is dragged away, then the copies that are placed", () => {
  const { base, show } = open();
  show({ kind: "Drag", state: createMainDrag(base) }, "Show");
  expect(stickers(get('[data-testid="dragDrop.ghosts"]', HTMLElement)).map(({ style }) => style.visibility)).toEqual(["hidden"]);
  expect(stickers().map(({ textContent, style }) => [textContent, style.cursor])).toEqual([["a", ""], ["a", "pointer"], ["b", ""], ["a", "pointer"]]);
  expect(at(stickers(), 3).dataset["at"]).toBe("0.4 0.3");
});

it("places an item with the primary pointer, and saves the target when it is let go", () => {
  const { base, show, saves } = open({ ...CONTENT, item_targets: [] });
  show({ kind: "Drag", state: createMainDrag(base) }, "Show");
  const [ghost, origin] = [at(stickers(), 0), at(stickers(), 1)];
  measure(origin);
  vi.mocked(getHitIndex).mockReturnValue(0);
  pointer("pointerdown", 0, 0, origin, false);
  pointer("pointermove", 100, 0);
  expect(origin.dataset["at"]).toBe("0 0");
  pointer("pointerdown", 0, 0, origin);
  pointer("pointermove", 100, 0);
  expect([origin.dataset["at"], ghost.style.visibility]).toEqual(["0.1 0", "visible"]);
  pointer("pointerup", 100, 0);
  expect(saves.map(({ item_targets }) => item_targets?.length)).toEqual([1]);
  expect(origin.dataset["at"]).toBe("0 0");
  expect(stickers()).toHaveLength(4);
  // The copy, off the area again.
  const copy = at(stickers(), 3);
  measure(copy);
  vi.mocked(getHitIndex).mockReturnValue(undefined);
  pointer("pointerdown", 0, 0, copy);
  pointer("pointerup", 0, 0);
  expect([stickers().length, saves.length]).toEqual([4, 1]);
  pointer("pointerdown", 0, 0, copy);
  pointer("pointermove", 200, 0);
  pointer("pointercancel", 200, 0);
  expect(stickers()).toHaveLength(3);
  expect(at(saves, 1)).not.toHaveProperty("item_targets");
});

it("selects no text of the page from an item's outline", () => {
  const { base, show } = open();
  show({ kind: "Select", state: createMainSelect(base) });
  const start = new Event("selectstart", { bubbles: true, cancelable: true });
  clickArea().dispatchEvent(start);
  expect(start.defaultPrevented).toBe(true);
});
