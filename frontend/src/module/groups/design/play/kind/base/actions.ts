// How the Embed and Video players draw a sticker, and what they do when the video reaches its end.
//
// Owns: entry/module/{embed,video}/play/src/base/actions.rs, and the on_ended of base/dom.rs:32-41.
// Consumers: ./base.tsx. Cases: base.test.tsx.
import type { GroupsDesignSticker } from "../../../../../../contract/index";
import { setPlayPhase } from "../../../../../shell/play/entry/state";
import type { StickerRawOptions } from "../../../../../systems/stickers/sticker-raw";
import type { Base } from "./state";

/** The players of these two kinds draw no hide, show or hover effect (BaseRawRenderOptions.effects). */
const NO_EFFECTS: StickerRawOptions = { effects: false };

/**
 * Only a YouTube video that is set to go on moves the student to the next activity.
 * Legacy behavior: entry/module/video/play/src/base/dom.rs:32-35 (PB-Q-video-02): a Vimeo video with the same setting
 * does not.
 */
export function createStickerOptions(base: Pick<Base, "playPhase">, sticker: GroupsDesignSticker): StickerRawOptions {
  if (!("Embed" in sticker)) return NO_EFFECTS;
  const { host } = sticker.Embed;
  if (!("Youtube" in host) || host.Youtube.done_action !== "Next") return NO_EFFECTS;
  return { ...NO_EFFECTS, onEnded: () => setPlayPhase(base.playPhase, { Ending: "Next" }) };
}
