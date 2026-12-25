import { expect, it, vi } from "vitest";
import type { Audio, Image } from "../../../../../../../contract/index";
import { ImageTag } from "../../../../../../systems/image-search/tag";
import { createTestBase } from "../../testing";
import { createTab } from "./state";

vi.mock("../../../../../../../lib/audio/mixer");

const IMAGE: Image = { id: "44444444-4444-4444-4444-444444444444", lib: "Global", kind: "png" };
const AUDIO: Audio = { id: "55555555-5555-5555-5555-555555555555", lib: "User" };

it("searches the images of the poster's mode first, also while stickers change, and puts a chosen one on the poster", () => {
  const { base, last } = createTestBase({ mode: "StoryTime" });
  const tab = createTab(base, "image");
  if (tab.kind !== "image") throw new Error("no search");
  expect(tab.images.options).toMatchObject({ kind: "Sticker", tagsPriority: [ImageTag.Book, ImageTag.Stage], keepAlive: true });
  tab.images.callbacks.onSelect?.(IMAGE);
  expect(last()?.base.stickers).toMatchObject([{ Text: {} }, { Sprite: { image: IMAGE } }]);
});

it("saves the audio, and that it is gone", () => {
  const { base, saves } = createTestBase();
  const tab = createTab(base, "audio");
  if (tab.kind !== "audio") throw new Error("no audio");
  tab.audio.options.onAdd?.(AUDIO);
  expect(base.audio.get()).toEqual(AUDIO);
  tab.audio.options.onDelete?.();
  expect([base.audio.get(), saves.map(({ audio }) => audio)]).toEqual([null, [AUDIO, null]]);
});

it("has no other tab", () => {
  expect(() => createTab(createTestBase().base, "video")).toThrow();
});
