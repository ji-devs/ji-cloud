import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Transform } from "../../../contract/index";
import { onCapture } from "../../../lib/listen";
import { createMutable } from "../../../lib/mutable";
import { EMPTY_RESIZE_INFO, setResizeInfo, type Pair } from "../../../lib/stage";
import { click, get, mount, stubBrowser, unmountAll } from "../../../ui/overlay/testing";
import { PLAYER_EMBED_TAGS } from "./embed/tags";
import { stickerButtonStyle } from "./render-options";
import { loadAndRender } from "./sprite/actions";
import { StickerRaw, StickersRaw } from "./stickers-raw";
import { at, embed, setStage, sprite, text } from "./testing";

vi.mock("./sprite/actions", async (original) => ({ ...(await original<typeof import("./sprite/actions")>()), loadAndRender: vi.fn() }));

beforeEach(() => {
  stubBrowser();
  setStage(0.5);
  vi.mocked(loadAndRender).mockResolvedValue({ src: "a.png", size: [200, 100] });
});
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
  setResizeInfo(EMPTY_RESIZE_INFO);
});
const test = (id: string) => get(`[data-testid="${id}"]`, HTMLElement);
const loaded = () => vi.waitFor(() => { flush(); expect(document.querySelector('[data-testid="board.stickerImage"]')).not.toBeNull(); });

it("draws every kind in order", () => {
  mount(() => <StickersRaw themeId="Chalkboard" embedTags={PLAYER_EMBED_TAGS} stickers={[text("a"), { Sprite: sprite() }, { Embed: embed({ Quizlet: { url: "603057919" } }) }]} />);
  expect([...document.querySelectorAll<HTMLElement>('[data-testid="board.sticker"]')].map((sticker) => sticker.dataset["sticker"])).toEqual(["text", "sprite", "embed"]);
});

it("reads a sticker with the old lower-case tag", async () => {
  // The type names only the current tags.
  mount(() => <StickerRaw themeId="Chalkboard" embedTags={PLAYER_EMBED_TAGS} sticker={{ sprite: sprite({ flip_horizontal: true }) } as never} />);
  await loaded();
  expect(test("board.stickerImage").style.transform).toBe("scaleX(-1) scaleY(1)");
});

it("hides on a click and shows on the next, with its own effect", async () => {
  mount(() => <StickerRaw themeId="Chalkboard" embedTags={PLAYER_EMBED_TAGS} sticker={{ Sprite: sprite({ hidden: { OnClick: "FadeInTop" }, hover_animation: "Buzz" }) }} />);
  await loaded();
  const hide = test("board.stickerHide");
  expect(hide.dataset).toMatchObject({ visible: "", effect: "fade-in-top" });
  expect(test("board.stickerHover").dataset["effect"]).toBe("buzz");
  click(hide);
  expect(hide.dataset["visible"]).toBeUndefined();
  click(hide);
  expect(hide.dataset["visible"]).toBeUndefined();
});

it("waits hidden for a click, and stays put without an effect", async () => {
  mount(() => <StickerRaw themeId="Chalkboard" embedTags={PLAYER_EMBED_TAGS} sticker={{ Sprite: sprite({ hidden: { UntilClick: "Appear" } }) }} />);
  await loaded();
  expect(test("board.stickerHide").dataset["visible"]).toBeUndefined();
  click(test("board.stickerHide"));
  expect(test("board.stickerHide").dataset["visible"]).toBe("");
  unmountAll();
  mount(() => <StickerRaw themeId="Chalkboard" embedTags={PLAYER_EMBED_TAGS} sticker={{ Sprite: sprite() }} />);
  click(test("board.stickerHide"));
  expect(test("board.stickerHide").dataset["visible"]).toBe("");
  expect(test("board.stickerHover").dataset["effect"]).toBeUndefined();
});

it("without effects a saved hide, show or hover does nothing, for a picture and a text", async () => {
  const effects = { hidden: { UntilClick: "Appear" }, hover_animation: "Buzz" } as const;
  const words = text("a");
  if (!("Text" in words)) throw new Error("no text");
  const both = [{ Sprite: sprite(effects) }, { Text: { ...words.Text, ...effects } }];
  const wrappers = (): number => document.querySelectorAll('[data-testid="board.stickerHide"], [data-testid="board.stickerHover"]').length;
  for (const [option, count] of [[false, 0], [undefined, 4], [true, 4]] as const) {
    mount(() => both.map((sticker) => <StickerRaw themeId="Chalkboard" embedTags={PLAYER_EMBED_TAGS} sticker={sticker} opts={{ effects: option }} />));
    await loaded();
    expect(document.querySelector('[data-testid="board.stickerText"]')).not.toBeNull();
    expect(wrappers()).toBe(count);
    unmountAll();
  }
});

it("follows the caller's transform, size and mixin", async () => {
  const transform = createMutable<Transform | null>(null);
  const size = createMutable<Pair | null>(null);
  const isButton = createMutable(true);
  const onDown = vi.fn();
  mount(() => (
    <StickerRaw
      themeId="Chalkboard" embedTags={PLAYER_EMBED_TAGS}
      sticker={{ Sprite: sprite({ transform: at(0.1, 0) }) }}
      opts={{
        size,
        transformOverride: transform.signal,
        mixin: {
          ref: onCapture("pointerdown", onDown),
          get style() {
            return stickerButtonStyle(isButton.signal());
          },
        },
      }}
    />
  ));
  await loaded();
  expect(size.get()).toEqual([200, 100]);
  const box = test("board.sticker");
  expect(box.style.transform).toContain(", 96, 0, 0, 1)");
  expect(box.style.cursor).toBe("pointer");
  transform.set(at(0.5, 0));
  isButton.set(false);
  flush();
  expect(box.style.transform).toContain(", 480, 0, 0, 1)");
  expect(box.style.cursor).toBe("initial");
  expect(box.style.position).toBe("absolute");
  box.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
  expect(onDown).toHaveBeenCalledTimes(1);
});

it("reaches no React and no editor code", () => {
  const sources = import.meta.glob<string>("/src/**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true });
  const seen = new Set<string>();
  const packages = new Set<string>();
  const visit = (path: string): void => {
    if (seen.has(path)) return;
    seen.add(path);
    const source = sources[path];
    if (source === undefined) throw new Error(`no source ${path}`);
    for (const [, name] of source.matchAll(/^(?:import(?! type)|export)[^;]*?\bfrom "([^"]+)"/gms)) {
      if (name === undefined || /\.(css|svg|json)$/.test(name)) continue;
      if (!name.startsWith(".")) {
        packages.add(name);
        continue;
      }
      const base = new URL(name, `http://x${path}`).pathname;
      const file = [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`].find((candidate) => candidate in sources);
      if (file === undefined) throw new Error(`${path} imports ${name}`);
      visit(file);
    }
  };
  visit("/src/module/systems/stickers/stickers-raw.tsx");
  expect(seen).toContain("/src/module/systems/stickers/text/text-raw.tsx");
  expect([...packages].filter((name) => /react|slate/.test(name))).toEqual([]);
  expect([...seen].filter((path) => /stickers\/(stickers|text\/text)\.tsx$/.test(path))).toEqual([]);
});
