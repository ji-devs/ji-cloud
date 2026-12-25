// The menu of an embed: reorder and delete (components/src/stickers/embed/menu/dom.rs).
// Consumers: ../embed.tsx hands it to the transform box. Cases: embed.test.tsx.
import type { JSX } from "@solidjs/web";
import { deleteIndex, moveBackward, moveForward, moveToBack, moveToFront } from "../../actions";
import type { Stickers } from "../../state";
import { StickerMenuLine } from "../../sticker-menu-line";
import type { EmbedSticker } from "../state";

export interface EmbedMenuProps<T> {
  /** Everything here is read once. */
  stickers: Stickers<T>;
  index: () => number | null;
  embed: EmbedSticker;
}

export function EmbedMenu<T>(props: EmbedMenuProps<T>): JSX.Element {
  const { stickers, index, embed } = props;
  const onPlace = (act: (stickers: Stickers<T>, at: number) => void) => (): void => {
    const at = index();
    if (at !== null) act(stickers, at);
  };
  return (
    <div style={{ display: "flex", "flex-direction": "column", gap: "10px" }}>
      <StickerMenuLine icon="move-to-front" transform={embed.transform} onChoose={onPlace(moveToFront)} />
      <StickerMenuLine icon="move-forward" transform={embed.transform} onChoose={onPlace(moveForward)} />
      <StickerMenuLine icon="move-backward" transform={embed.transform} onChoose={onPlace(moveBackward)} />
      <StickerMenuLine icon="move-to-back" transform={embed.transform} onChoose={onPlace(moveToBack)} />
      <StickerMenuLine icon="delete" transform={embed.transform} onChoose={onPlace(deleteIndex)} />
    </div>
  );
}
