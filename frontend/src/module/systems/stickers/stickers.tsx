// The stickers of a board while it is edited, lowest first.
//
// Owns: the edit half of components/src/stickers/dom.rs, the Delete key included.
// Consumers: the design kinds' main areas. EDIT ONLY: the text sticker brings React; a player uses ./stickers-raw.tsx.
// Cases: stickers.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import { isDeleteKey, isForField, keyEventFromDom } from "../../../lib/keyboard";
import { onWindowCapture } from "../../../lib/listen";
import { deleteIndex } from "./actions";
import { StickerEmbed } from "./embed/embed";
import type { EmbedTags } from "./embed/tags";
import type { BaseRenderOptions } from "./render-options";
import { StickerSprite } from "./sprite/sprite";
import { getAsText, type Stickers as StickersState } from "./state";
import { StickerText } from "./text/text";

export interface StickersProps<T> {
  /** All are read once. */
  stickers: StickersState<T>;
  /** What the kind can draw of a YouTube embed. */
  embedTags: EmbedTags;
  /** render_stickers_options. Default: no animations. */
  options?: BaseRenderOptions | undefined;
}

export function Stickers<T>(props: StickersProps<T>): JSX.Element {
  const { stickers, embedTags, options } = props;
  return (
    <span>
      <For each={stickers.list.signal()}>{(item, index) => <StickerRow stickers={stickers} index={index} item={item} embedTags={embedTags} options={options} />}</For>
    </span>
  );
}

/** render_sticker. */
function StickerRow<T>(props: { stickers: StickersState<T>; index: () => number; item: T; embedTags: EmbedTags; options: BaseRenderOptions | undefined }): JSX.Element {
  const { stickers, index, embedTags, options } = props;
  const sticker = stickers.as.sticker(props.item);
  const opts = options === undefined ? undefined : { base: options };
  onWindowCapture("keydown", (event) => {
    if (!isDeleteKey(keyEventFromDom(event)) || isForField(event)) return;
    const selected = stickers.selectedIndex.get();
    if (selected === null || stickers.list.get()[selected] !== props.item) return;
    const text = getAsText(stickers, selected);
    if (text !== null && (text.isEditing.get() || !text.canDelete.get())) return;
    // Every sticker listens: without this the one that takes this place would be deleted by the same key press.
    stickers.selectedIndex.set(null);
    deleteIndex(stickers, selected);
  });
  const row = (): JSX.Element => {
    switch (sticker.kind) {
      case "Sprite":
        return <StickerSprite stickers={stickers} index={index} sprite={sticker.sprite} opts={opts} />;
      case "Text":
        return <StickerText stickers={stickers} index={index} text={sticker.text} opts={opts} />;
      case "Embed":
        return <StickerEmbed stickers={stickers} index={index} embed={sticker.embed} embedTags={embedTags} />;
    }
  };
  return <span>{row()}</span>;
}
