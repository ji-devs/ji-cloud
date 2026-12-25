import { expect, it } from "vitest";
import type { GroupsDesignSticker, Image, Text } from "../../../contract/index";
import { textFromStr } from "../../../lib/module-body/design";
import { withCurrentTags } from "./legacy-tags";
import { createSticker, stickerToRaw } from "./state";
import { createBoard, embed, sprite } from "./testing";

const youtube = { url: "UQosz5VNsjY", start_at: null, end_at: 5, captions: true, muted: false, autoplay: true, done_action: "Loop" } as const;
const CURRENT: readonly GroupsDesignSticker[] = [
  { Sprite: sprite({ effects: ["remove_white"], flip_horizontal: true, hover_animation: "Buzz", hidden: { UntilClick: "FadeInLeft" } }) },
  { Text: { ...textFromStr("a"), hidden: { OnClick: "Appear" } } },
  { Embed: embed({ Youtube: youtube }) },
  { Embed: embed({ Vimeo: { ...youtube, url: "317852618" } }) },
  ...(["GoogleDoc", "GoogleForm", "GoogleSheet", "GoogleSlide", "Edpuzzle", "Puzzel", "Quizlet", "Thinglink", "Sutori"] as const).map(
    // One key of the union; the loop cannot say which.
    (kind) => ({ Embed: embed({ [kind]: { url: "x" } } as never) }),
  ),
];

it.each(CURRENT)("saves what it loaded: %j", (raw) => {
  const { stickers } = createBoard([]);
  expect(stickerToRaw(createSticker(stickers, raw))).toEqual(raw);
});

it("reads the lower-case tags and writes the current ones", () => {
  const [first, second, third] = [sprite(), textFromStr("a"), embed({ Youtube: youtube })];
  expect(withCurrentTags({ sprite: first })).toEqual({ Sprite: first });
  expect(withCurrentTags({ text: second })).toEqual({ Text: second });
  expect(withCurrentTags({ embed: { ...third, host: { youtube } as never } })).toEqual({ Embed: third });
});

it("fills in the animations a sticker was saved without", () => {
  const { value, transform } = textFromStr("a");
  expect(withCurrentTags({ Text: { value, transform } as Text })).toEqual({ Text: { value, transform, hover_animation: null, hidden: null } });
});

it("saves an old picture without a kind as a PNG", () => {
  const { stickers } = createBoard([]);
  const { id, lib } = sprite().image;
  const old = sprite({ image: { id, lib } as Image });
  const expected = { Sprite: { image: { id, lib, kind: "png" } } };
  expect(stickerToRaw(createSticker(stickers, { Sprite: old }))).toMatchObject(expected);
  expect(withCurrentTags({ sprite: old })).toMatchObject(expected);
});
