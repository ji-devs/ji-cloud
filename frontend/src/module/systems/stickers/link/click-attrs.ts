// What makes a saved sticker with a link or a sound a button for the student.
//
// Consumers: ../sprite/sprite-raw.tsx, ../text/text-raw.tsx. Cases: ../stickers-raw.test.tsx.
import type { JSX } from "@solidjs/web";
import { pressWithKey } from "../../../../ui/keyboard";
import type { BaseRawRenderOptions, ClickedSticker } from "../render-options";

const STR_OPEN_ACTIVITY = "Open activity";
const STR_FINISH = "Finish";
const STR_PLAY_SOUND = "Play sound";

const isButton = ({ link, audio }: ClickedSticker, options: BaseRawRenderOptions | undefined): boolean =>
  options?.onStickerClick !== undefined && (link !== undefined || audio !== undefined);

function buttonName({ link }: ClickedSticker): string {
  if (link === undefined) return STR_PLAY_SOUND;
  return link === "Finish" ? STR_FINISH : STR_OPEN_ACTIVITY;
}

/** The attributes of the sticker's positioned element; undefined when a click does nothing. `isText`: its own text names it. */
export function clickAttrs(sticker: ClickedSticker, options: BaseRawRenderOptions | undefined, isText: boolean) {
  if (!isButton(sticker, options)) return undefined;
  return {
    role: "button",
    tabindex: 0,
    "aria-label": isText ? undefined : buttonName(sticker),
    onKeyDown: pressWithKey,
    // Not a listener in a ref: the attributes are set again when the sticker is drawn again.
    onClick: () => options?.onStickerClick?.(sticker),
  } as const;
}

/** Its style, which goes after the sticker's own. */
export function clickStyle(sticker: ClickedSticker, options: BaseRawRenderOptions | undefined): JSX.CSSProperties | undefined {
  return isButton(sticker, options) ? { cursor: "pointer" } : undefined;
}
