// The text of a player: ./text-raw.tsx, and that no player reaches React through the text files.
import fs from "node:fs";
import path from "node:path";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Text as RawText, Transform } from "../../../../contract/index";
import { createMutable } from "../../../../lib/mutable";
import { rotationMatrixString } from "../../../../lib/math/transform";
import { computeResizeInfo, EMPTY_RESIZE_INFO, setResizeInfo, STAGE_PLAYER, type Pair } from "../../../../lib/stage";
import { get, mount, unmountAll } from "../../../../ui/overlay/testing";
import type { WysiwygOutputRendererHandle } from "../../text/wysiwyg-output-renderer";
import { StickerTextRaw } from "./text-raw";

const observers: (() => void)[] = [];
beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class {
    constructor(callback: () => void) { observers.push(callback); }
    observe(): void {}
    disconnect(): void {}
  });
});
afterEach(() => {
  unmountAll();
  observers.length = 0;
  setResizeInfo(EMPTY_RESIZE_INFO);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const TRANSFORM: Transform = { translation: [0.1, 0.2, 0], rotation: [0, 0, 0.7071068, 0.7071068], scale: [2, 2, 1], origin: [0, 0, 0] };
const raw = (over: Partial<RawText> = {}): RawText => ({
  value: JSON.stringify({ version: "0.1.0", content: [{ children: [{ text: "Hi", element: "H1" }] }] }),
  transform: TRANSFORM, hover_animation: null, hidden: null, ...over,
});

/** The saved rotation as jsdom writes it. */
function rotated(): string {
  const { style } = document.createElement("div");
  style.transform = rotationMatrixString(TRANSFORM);
  return style.transform;
}

test("the text is shown and measured, turned by the saved rotation and not scaled", () => {
  const handles: WysiwygOutputRendererHandle[] = [];
  mount(() => <StickerTextRaw text={raw()} themeId="Blank" opts={{ handle: (api) => handles.push(api), measurerHandle: (api) => handles.push(api) }} />);
  const sticker = get('[data-testid="board.sticker"][data-sticker="text"]', HTMLElement);
  expect(sticker.style.transform).toBe(rotated());
  expect(get('[data-testid="board.stickerText"]', HTMLElement, sticker).textContent).toBe("Hi");
  const measurer = get('[data-testid="board.textMeasurer"]', HTMLElement);
  expect(measurer.style.visibility).toBe("hidden");
  expect(sticker.contains(measurer)).toBe(false);
  expect(handles.map((handle) => handle.getTextValue())).toEqual(["Hi", "Hi"]);
});

test("the caller's size takes the measured one in design px, and none for a text without an area", () => {
  setResizeInfo({ ...EMPTY_RESIZE_INFO, scale: 0.5 });
  const size = createMutable<Pair | null>(null);
  mount(() => <StickerTextRaw text={raw()} themeId="Blank" opts={{ base: { size } }} />);
  const measurer = get('[data-testid="board.textMeasurer"]', HTMLElement);
  const rect = vi.spyOn(measurer, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 100, 40));
  for (const report of observers) report();
  flush();
  expect(size.get()).toEqual([200, 80]);
  rect.mockReturnValue(new DOMRect(0, 0, 0, 0));
  for (const report of observers) report();
  flush();
  expect(size.get()).toBeNull();
});

test("a caller's transform moves the text and does not turn it (PB-Q-shared-board-516)", () => {
  setResizeInfo(computeResizeInfo({ x: 0, y: 0, width: 960, height: 540 }, STAGE_PLAYER));
  const override = createMutable<Transform | null>(null);
  const size = createMutable<Pair | null>(null);
  mount(() => <StickerTextRaw text={raw()} themeId="Blank" opts={{ base: { size, transformOverride: override.signal } }} />);
  const sticker = get('[data-testid="board.sticker"]', HTMLElement);
  // The measurer has no layout here.
  size.set([10, 10]);
  flush();
  const left = sticker.style.left;
  override.set({ ...TRANSFORM, translation: [0.4, 0.2, 0], rotation: [0, 0, 0, 1] });
  flush();
  expect(sticker.style.left).not.toBe(left);
  expect(sticker.style.transform).toBe(rotated());
});

test("the caller's mixin is on the text itself", () => {
  const clicked = vi.fn();
  mount(() => <StickerTextRaw text={raw()} themeId="Blank" opts={{ base: { mixin: { style: { cursor: "pointer" }, ref: (element: HTMLElement) => element.addEventListener("click", clicked) } } }} />);
  const text = get('[data-testid="board.stickerText"]', HTMLElement);
  expect(text.style.cursor).toBe("pointer");
  expect(text.style.userSelect).toBe("none");
  text.click();
  expect(clicked).toHaveBeenCalledOnce();
});

const SRC = path.resolve(__dirname, "../../../..");
/** Every file and package reached from `entry` by imports that stay in the bundle. */
function reached(entry: string): Set<string> {
  const seen = new Set<string>();
  const visit = (file: string): void => {
    if (seen.has(file)) return;
    seen.add(file);
    if (!/\.tsx?$/.test(file)) return;
    const source = fs.readFileSync(file, "utf8");
    for (const [, clause, from] of source.matchAll(/^(?:import|export)\s+(?!type\b)([^;]*?from\s+)?"([^"]+)"/gm)) {
      if (from === undefined || (clause !== undefined && /^\{(?:\s*type\s+[^,}]+,?)+\s*\}\s*from/.test(clause))) continue;
      if (!from.startsWith(".")) {
        seen.add(from);
        continue;
      }
      const base = path.resolve(path.dirname(file), from);
      const found = [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`].find((candidate) => fs.statSync(candidate, { throwIfNoEntry: false })?.isFile());
      if (found === undefined) throw new Error(`${file} imports ${from}`);
      visit(found);
    }
  };
  visit(path.join(SRC, entry));
  return seen;
}
const editorParts = (entry: string): string[] => [...reached(entry)].filter((name) => /^(?:react|slate)/.test(name) || name.includes("/systems/text/slate/"));

test.each([
  "module/systems/stickers/text/text-raw.tsx",
  "module/systems/stickers/text/state.ts",
  "module/systems/stickers/state.ts",
  "module/systems/stickers/actions.ts",
  "module/systems/text/state.ts",
  "module/systems/text/wysiwyg-output-renderer.tsx",
  "module/systems/text/text-editor-controls/controls.tsx",
])("%s does not reach React or Slate", (entry) => {
  expect(editorParts(entry)).toEqual([]);
});

test("the text sticker of an editor does reach them, so the walk sees what it should", () => {
  expect(editorParts("module/systems/stickers/text/text.tsx")).toEqual(expect.arrayContaining(["react", "react-dom", "slate", "slate-react"]));
});
