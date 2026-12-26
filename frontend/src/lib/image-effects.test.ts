import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createImageEffect, createImageEffectFromUrl, removeWhitePixels, WHITE_THRESHOLD } from "./image-effects";

const ID = "00000000-0000-4000-8000-0000000000e1";
type FakeImage = { crossOrigin: string | null; src: string };
let images: FakeImage[] = [];
let loads = true;

beforeEach(() => {
  images = [];
  loads = true;
  vi.stubGlobal(
    "Image",
    class {
      crossOrigin: string | null = null;
      naturalWidth = 2;
      naturalHeight = 1;
      onload: () => void = () => undefined;
      onerror: () => void = () => undefined;
      #src = "";
      constructor() {
        images.push(this);
      }
      get src(): string {
        return this.#src;
      }
      set src(value: string) {
        this.#src = value;
        queueMicrotask(() => (loads ? this.onload() : this.onerror()));
      }
    },
  );
});
afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = "";
});

describe("image effects", () => {
  it("pins the threshold", () => {
    expect(WHITE_THRESHOLD).toBe(250);
  });

  it("only a pixel above the threshold in all three colours turns transparent", () => {
    const data = new Uint8ClampedArray([251, 251, 251, 255, 250, 255, 255, 255, 255, 255, 255, 9]);
    removeWhitePixels(data);
    expect([...data]).toEqual([251, 251, 251, 0, 250, 255, 255, 255, 255, 255, 255, 0]);
  });

  it("draws the resized picture, and finalize writes the changed pixels back", async () => {
    const pixels = { data: new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255]) };
    const ctx = { drawImage: vi.fn(), getImageData: vi.fn(() => pixels), clearRect: vi.fn(), putImageData: vi.fn() };
    const canvas = document.createElement("canvas");
    vi.spyOn(canvas, "getContext").mockReturnValue(ctx as never);
    const effect = await createImageEffect({ id: ID, lib: "Global", kind: "png" } as never, { canvas });
    if (effect === null) throw new Error("no picture");
    expect(images[0]?.src).toBe(`http://localhost:9000/test-bucket/media/global/${ID}/resized.png`);
    expect(images[0]?.crossOrigin).toBe("anonymous");
    expect([effect.width, effect.height, canvas.width, canvas.height]).toEqual([2, 1, 2, 1]);
    effect.removeWhite();
    effect.finalize();
    expect(ctx.clearRect.mock.calls).toEqual([[0, 0, 2, 1]]);
    expect(ctx.putImageData.mock.calls).toEqual([[pixels, 0, 0]]);
    expect([...pixels.data]).toEqual([255, 255, 255, 0, 0, 0, 0, 255]);
  });

  it("a picture that does not load gives nothing", async () => {
    loads = false;
    expect(await createImageEffectFromUrl("/x.png")).toBeNull();
    expect(images[0]?.crossOrigin).toBeNull();
  });
});
