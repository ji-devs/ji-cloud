import { flush } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Sprite } from "../../../../contract/index";
import { createImageEffect, removeWhitePixels, type ImageEffect } from "../../../../lib/image-effects";
import { EMPTY_RESIZE_INFO, setResizeInfo } from "../../../../lib/stage";
import { click, get, mount, stubBrowser, unmountAll } from "../../../../ui/overlay/testing";
import { getSticker, stickersToRaw } from "../state";
import { createBoard, setStage, sprite } from "../testing";
import { loadAndRender } from "./actions";
import { SpriteMenu } from "./menu/menu";
import { StickerSprite } from "./sprite";

vi.mock("../../../../lib/image-effects", async (original) => ({ ...(await original<typeof import("../../../../lib/image-effects")>()), createImageEffect: vi.fn() }));

const steps: string[] = [];
let made = 0;
beforeEach(() => {
  steps.length = 0;
  made = 0;
  stubBrowser();
  setStage(0.5);
  vi.mocked(createImageEffect).mockImplementation(() =>
    Promise.resolve<ImageEffect>({
      imageElement: document.createElement("img"),
      canvas: document.createElement("canvas"),
      width: 300,
      height: 150,
      removeWhite: () => steps.push("white"),
      finalize: () => steps.push("finalize"),
      toBlobUrl: () => Promise.resolve(`blob:${(made += 1)}`),
    }),
  );
});
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
  setResizeInfo(EMPTY_RESIZE_INFO);
});

function board(change: Partial<Sprite> = {}) {
  const { stickers, calls } = createBoard([{ Sprite: sprite(change) }]);
  const sticker = getSticker(stickers, 0);
  if (sticker?.kind !== "Sprite") throw new Error("no sprite");
  const state = sticker.sprite;
  const saved = (): Sprite => {
    const raw = stickersToRaw(stickers)[0];
    if (raw === undefined || !("Sprite" in raw)) throw new Error("no sprite");
    return raw.Sprite;
  };
  return { stickers, calls, state, saved };
}
const picture = () => document.querySelector<HTMLImageElement>('[data-testid="board.stickerImage"]');

it("makes only pixels that are white in all three colours transparent", () => {
  const pixels = new Uint8ClampedArray([255, 255, 255, 255, 251, 251, 251, 200, 250, 255, 255, 255, 0, 0, 0, 255]);
  removeWhitePixels(pixels);
  expect([pixels[3], pixels[7], pixels[11], pixels[15]]).toEqual([0, 0, 255, 255]);
});

describe("the picture", () => {
  it("goes through the canvas, with the white removed when the effect is on", async () => {
    await expect(loadAndRender(sprite().image, [])).resolves.toEqual({ src: "blob:1", size: [300, 150] });
    expect(steps).toEqual(["finalize"]);
    await loadAndRender(sprite().image, ["remove_white"]);
    expect(steps).toEqual(["finalize", "white", "finalize"]);
  });

  it("keeps the file of a GIF, until an effect freezes it", async () => {
    vi.stubGlobal(
      "Image",
      class {
        naturalWidth = 64;
        naturalHeight = 32;
        onload: (() => void) | undefined;
        set src(_url: string) {
          queueMicrotask(() => this.onload?.());
        }
      },
    );
    const gif = { ...sprite().image, kind: "gif" } as const;
    const shown = await loadAndRender(gif, []);
    expect(shown?.src).toMatch(/animation\.gif$/);
    expect(shown?.size).toEqual([64, 32]);
    expect(createImageEffect).not.toHaveBeenCalled();
    expect((await loadAndRender(gif, ["remove_white"]))?.src).toBe("blob:1");
  });

  it("is drawn one at a time, and of several changes only the last", async () => {
    const { stickers, state } = board();
    mount(() => <StickerSprite stickers={stickers} index={() => 0} sprite={state} />);
    state.effects.set(["remove_white"]);
    flush();
    state.effects.set([]);
    flush();
    expect(createImageEffect).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => { flush(); expect(picture()?.getAttribute("src")).toBe("blob:2"); });
    expect(steps).toEqual(["finalize", "finalize"]);
    expect(picture()?.style.width).toBe("300rem");
  });
});

it("drops a picture that is ready after its sticker was removed", async () => {
  const { stickers, state } = board();
  const { dispose } = mount(() => <StickerSprite stickers={stickers} index={() => 0} sprite={state} />);
  dispose();
  await vi.waitFor(() => expect(made).toBe(1));
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect([state.src.get(), state.transform.size.get()]).toEqual([null, null]);
});

describe("the menu", () => {
  function menu(change: Partial<Sprite> = {}, animations = true) {
    const all = board(change);
    mount(() => <SpriteMenu stickers={all.stickers} index={() => 0} sprite={all.state} animations={animations} />);
    return all;
  }
  const line = (icon: string) => get(`[data-testid="board.menuLine"][data-icon="${icon}"]`, HTMLElement);
  const isTicked = (label: string): boolean => {
    const option = [...document.querySelectorAll("span")].find((span) => span.textContent === label && span.firstElementChild instanceof HTMLInputElement);
    if (!(option?.firstElementChild instanceof HTMLInputElement)) throw new Error(`no option ${label}`);
    return option.firstElementChild.checked;
  };
  const choose = (label: string): void => {
    const option = [...document.querySelectorAll("span")].find((span) => span.textContent === label && span.firstElementChild instanceof HTMLInputElement);
    if (option === undefined) throw new Error(`no option ${label}`);
    click(option);
  };

  it("has its lines in the old order, without animations where the kind has none", () => {
    menu({}, false);
    const lines = [...document.querySelectorAll<HTMLElement>('[data-testid="board.menuLine"]')];
    expect(lines.filter((element) => element.style.display !== "none").map((element) => element.dataset["icon"])).toEqual([
      ...["duplicate", "move-to-front", "move-forward", "move-backward", "move-to-back", "remove-white", "flip-horizontal", "flip-vertical", "delete"],
    ]);
    expect(line("animations").style.display).toBe("none");
  });

  it("closes, changes the picture and saves, each time", () => {
    const { state, calls, saved } = menu();
    state.transform.menuPos.set([1, 2]);
    click(line("remove-white"));
    expect(state.transform.menuPos.get()).toBeNull();
    expect(saved()).toMatchObject({ effects: ["remove_white"] });
    expect(line("remove-white").textContent).toBe("Bring back white");
    click(line("remove-white"));
    click(line("flip-horizontal"));
    click(line("flip-vertical"));
    click(line("flip-vertical"));
    expect(saved()).toMatchObject({ effects: [], flip_horizontal: true, flip_vertical: false });
    expect(calls).toHaveLength(5);
    click(line("delete"));
    expect(calls.slice(5)).toEqual(["save 0", "remove 0"]);
  });

  it("sets the hover effect and the hiding, and shows what is set", () => {
    const { state, saved, calls } = menu({ hidden: { UntilClick: "FadeInTop" } });
    state.transform.menuPos.set([1, 2]);
    click(line("animations"));
    expect(state.transform.menuPos.get()).toEqual([1, 2]);
    expect([isTicked("Hide on click"), isTicked("Show on click"), isTicked("Hover effect")]).toEqual([false, true, false]);
    choose("Hover effect");
    choose("Hover tilt");
    expect([saved().hover_animation, isTicked("Hover tilt"), isTicked("No effect")]).toEqual(["Tilt", true, false]);
    click(get('[data-testid="board.menuBack"]', HTMLElement));
    choose("Hide on click");
    choose("Disappear");
    expect(saved().hidden).toEqual({ OnClick: "Appear" });
    choose("Exit left");
    expect([saved().hidden, isTicked("Exit left"), isTicked("Disappear")]).toEqual([{ OnClick: "FadeInLeft" }, true, false]);
    click(get('[data-testid="board.menuBack"]', HTMLElement));
    choose("Show on click");
    // Showing on a click has no effect already: the hiding on a click stays.
    expect(isTicked("No effect")).toBe(true);
    choose("No effect");
    expect(saved().hidden).toEqual({ OnClick: "FadeInLeft" });
    click(get('[data-testid="board.menuBack"]', HTMLElement));
    choose("Hide on click");
    choose("No effect");
    expect(saved().hidden).toBeNull();
    expect(calls).toHaveLength(4);
  });
});
