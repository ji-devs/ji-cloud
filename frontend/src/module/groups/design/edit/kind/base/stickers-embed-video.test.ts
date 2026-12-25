import { expect, it, vi } from "vitest";
import type { GroupsDesignSticker } from "../../../../../../contract/index";
import { textFromStr } from "../../../../../../lib/module-body/design";
import { createMutable } from "../../../../../../lib/mutable";
import { addEmbed, addText, deleteIndex, moveToBack } from "../../../../../systems/stickers/actions";
import { newEmbed } from "../../../../../systems/stickers/embed/types/types";
import { createTextEditor } from "../../../../../systems/text/state";
import { createStickersWithEmbed } from "./stickers-embed-video";

const quizlet = (url: string): GroupsDesignSticker => ({ Embed: newEmbed({ Quizlet: { url } }) });
const TEXT: GroupsDesignSticker = { Text: textFromStr("a") };

function setup(...saved: GroupsDesignSticker[]) {
  const onChange = vi.fn();
  const { stickers, embed } = createStickersWithEmbed(createTextEditor(createMutable("Blank" as const).signal, null, {}), { onChange }, saved);
  /** The link of the embed. */
  const link = () => {
    const host = embed.get()?.host.get();
    return host === undefined ? null : host.embed.url.get();
  };
  return { stickers, embed, link, onChange };
}

it("starts with the first embed of the saved stickers, and saves nothing for it", () => {
  const { link, stickers, onChange } = setup(TEXT, quizlet("A"), quizlet("B"));
  expect(link()).toBe("A");
  expect(stickers.list.get()).toHaveLength(3);
  expect(onChange).not.toHaveBeenCalled();
  expect(setup(TEXT).link()).toBeNull();
});

it("takes an added embed, keeps it when the order changes, and looks for the first one after a delete", () => {
  const { stickers, link } = setup(quizlet("A"), TEXT);
  addEmbed(stickers, { Quizlet: { url: "B" } });
  expect(link()).toBe("B");
  moveToBack(stickers, 0);
  moveToBack(stickers, 1);
  expect(link()).toBe("B");
  deleteIndex(stickers, stickers.list.get().findIndex((sticker) => sticker.kind === "Text"));
  expect(link()).toBe("A");
  deleteIndex(stickers, 0);
  expect(link()).toBe("B");
  deleteIndex(stickers, 0);
  expect(link()).toBeNull();
});

it("sets the embed anew when another sticker is deleted, but not when one is added", () => {
  const { stickers, embed } = setup(quizlet("A"), TEXT);
  const set = vi.spyOn(embed, "set");
  addText(stickers, "{}");
  expect(set).not.toHaveBeenCalled();
  deleteIndex(stickers, 1);
  expect(set).toHaveBeenCalledExactlyOnceWith(embed.get());
});
