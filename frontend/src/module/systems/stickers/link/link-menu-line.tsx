// The line of a sticker's menu that opens the link picker.
// Consumers: ../sprite/menu/menu.tsx, ../text/menu/menu.tsx. Cases: links.test.tsx.
import type { JSX } from "@solidjs/web";
import type { TransformState } from "../../transform/state";
import { StickerMenuLine } from "../sticker-menu-line";
import { openPicker, type LinkedSticker, type StickerLinks } from "./state";

const STR_GO_TO_ACTIVITY = "Go to activity";
const STR_CHANGE_LINK = "Change link";

export interface LinkMenuLineProps {
  links: StickerLinks;
  sticker: LinkedSticker;
  /** Of the sticker, whose menu closes. */
  transform: TransformState;
}

export function LinkMenuLine(props: LinkMenuLineProps): JSX.Element {
  return (
    <StickerMenuLine
      icon="jig-play"
      label={props.sticker.link.signal() === undefined ? STR_GO_TO_ACTIVITY : STR_CHANGE_LINK}
      transform={props.transform}
      onChoose={() => openPicker(props.links, props.sticker)}
    />
  );
}
