// What makes a saved sticker with a link a button for the student.
//
// Consumers: ../sprite/sprite-raw.tsx, ../text/text-raw.tsx. Cases: ../stickers-raw.test.tsx.
import type { StickerLink } from "../../../../contract/index";
import { pressWithKey } from "../../../../ui/keyboard";
import type { BaseRawRenderOptions } from "../render-options";

const STR_OPEN_ACTIVITY = "Open activity";
const STR_FINISH = "Finish";

/** The attributes of the sticker's positioned element; undefined without a link. `isText`: its own text names it. */
export function linkAttrs(link: StickerLink | undefined, options: BaseRawRenderOptions | undefined, isText: boolean) {
  const follow = options?.onFollowLink;
  if (link === undefined || follow === undefined) return undefined;
  return {
    role: "button",
    tabindex: 0,
    "aria-label": isText ? undefined : link === "Finish" ? STR_FINISH : STR_OPEN_ACTIVITY,
    "data-link": "",
    onKeyDown: pressWithKey,
    // Not a listener in a ref: the attributes are set again when the sticker is drawn again.
    onClick: () => follow(link),
  } as const;
}

/** Its style, which goes after the sticker's own. */
export function linkStyle(link: StickerLink | undefined, options: BaseRawRenderOptions | undefined) {
  return link === undefined || options?.onFollowLink === undefined ? undefined : ({ cursor: "pointer" } as const);
}
