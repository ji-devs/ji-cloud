// The lines of a sticker's menu for what a click on it does: the link picker and the sound.
// Consumers: ../sprite/menu/menu.tsx, ../text/menu/menu.tsx. Cases: links.test.tsx.
import type { JSX } from "@solidjs/web";
import type { TransformState } from "../../transform/state";
import { StickerMenuLine } from "../sticker-menu-line";
import { openPicker, type LinkedSticker, type StickerLinks } from "./state";

const STR_GO_TO_ACTIVITY = "Go to activity";
const STR_CHANGE_LINK = "Change link";
const STR_ADD_SOUND = "Add sound";
const STR_CHANGE_SOUND = "Change sound";

export interface LinkMenuLinesProps {
  links: StickerLinks;
  sticker: LinkedSticker;
  /** Of the sticker, whose menu closes. */
  transform: TransformState;
}

export function LinkMenuLines(props: LinkMenuLinesProps): JSX.Element {
  return (
    <>
      <StickerMenuLine
        icon="jig-play"
        label={props.sticker.link.signal() === undefined ? STR_GO_TO_ACTIVITY : STR_CHANGE_LINK}
        transform={props.transform}
        onChoose={() => openPicker(props.links, props.sticker)}
      />
      <StickerMenuLine
        icon="record-sound"
        label={props.sticker.audio.signal() === undefined ? STR_ADD_SOUND : STR_CHANGE_SOUND}
        transform={props.transform}
        onChoose={() => props.links.voicing.set(props.sticker)}
      />
    </>
  );
}
