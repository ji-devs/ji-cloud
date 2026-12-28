// How the Embed and Video players draw a sticker, and what they do when the video reaches its end.
//
// Owns: entry/module/{embed,video}/play/src/base/actions.rs, and the on_ended of base/dom.rs:32-41.
// Consumers: ./base.tsx. Cases: base.test.tsx.
import type { GroupsDesignSticker } from "../../../../../../contract/index";
import { setPlayPhase } from "../../../../../shell/play/entry/state";
import type { StickerRawOptions } from "../../../../../systems/stickers/sticker-raw";
import type { Base } from "./state";

/**
 * A video that starts by itself waits until the play begins, behind the play button and the instructions. Only a YouTube
 * video that is set to go on moves the student to the next activity.
 * Legacy behavior: entry/module/video/play/src/base/dom.rs:32-35 (PB-Q-video-02): a Vimeo video with the same setting
 * does not.
 */
export function createStickerOptions({ playPhase }: Pick<Base, "playPhase">, sticker: GroupsDesignSticker): StickerRawOptions {
  if (!("Embed" in sticker) || !("Youtube" in sticker.Embed.host)) return {};
  const canAutoplay = (): boolean => playPhase.signal() === "Playing";
  if (sticker.Embed.host.Youtube.done_action !== "Next") return { canAutoplay };
  return { canAutoplay, onEnded: () => setPlayPhase(playPhase, { Ending: "Next" }) };
}
