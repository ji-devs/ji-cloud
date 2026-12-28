// The pictures of the bundle and their object URLs.
import { beforeEach, expect, it, vi } from "vitest";
import { cardLogoUrl, characterUrl, imageUrl, mascotUrl, stickerUrl } from "./art";
import { FEEDBACK_STICKERS } from "./feedback";

const create = vi.fn((_blob: Blob) => `blob:${String(create.mock.calls.length)}`);
beforeEach(() => {
  URL.createObjectURL = create as typeof URL.createObjectURL;
});

it("makes one object URL for a picture, with its bytes and type", async () => {
  create.mockClear();
  const uri = `data:image/png;base64,${btoa("\u0089PNG")}`;
  expect(imageUrl(uri)).toBe(imageUrl(uri));
  expect(create).toHaveBeenCalledTimes(1);
  const blob = create.mock.calls[0]?.[0];
  expect(blob?.type).toBe("image/png");
  expect([...new Uint8Array((await blob?.arrayBuffer()) ?? new ArrayBuffer(0))]).toEqual([0x89, 0x50, 0x4e, 0x47]);
  expect(() => imageUrl("https://example.org/a.png")).toThrow();
});

it("has a picture of its own for each character, sticker and the rest", () => {
  const all = [0, 1, 2, 3, 4].map(characterUrl).concat(FEEDBACK_STICKERS.map(stickerUrl), mascotUrl(), cardLogoUrl());
  expect(new Set(all).size).toBe(13);
});

it.each([
  [5, 0],
  [14, 4],
  [-1, 4],
  [-5, 0],
])("gives character %i the picture of %i", (character, same) => {
  expect(characterUrl(character)).toBe(characterUrl(same));
});
