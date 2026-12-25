// A board with an embed that follows the sticker list, simpler than the editors' (groups/design/edit/kind/base/
// stickers-embed-video.ts): it takes the last embed after every save, theirs the first one after a delete. What a delete
// does with two embeds on the board is tested there.
// Consumers: the tests of groups/design/edit/embed.
import type { Embed, EmbedHost, YoutubeEmbed } from "../../../../../contract/index";
import { createMutable } from "../../../../../lib/mutable";
import { identityTransform } from "../../../../../lib/module-body/body";
import type { EmbedSticker } from "../../../../systems/stickers/embed/state";
import { createPlainStickers, createSticker, replaceAll, stickersToRaw, type Stickers } from "../../../../systems/stickers/state";
import { createTextEditor } from "../../../../systems/text/state";

export const VIDEO_ID = "UQosz5VNsjY";
export const youtube = (change: Partial<YoutubeEmbed> = {}): EmbedHost => ({
  Youtube: { url: VIDEO_ID, start_at: null, end_at: null, captions: false, muted: false, autoplay: false, done_action: null, ...change },
});

export function createEmbedBoard(...hosts: readonly EmbedHost[]) {
  const embed = createMutable<EmbedSticker | null>(null);
  const saves: EmbedHost[][] = [];
  const stickers: Stickers = createPlainStickers(createTextEditor(() => "Chalkboard", null, {}), {
    onChange: (list) => {
      saves.push(stickersToRaw(stickers).flatMap((sticker) => ("Embed" in sticker ? [sticker.Embed.host] : [])));
      const last = list.findLast((sticker) => sticker.kind === "Embed");
      embed.set(last?.kind === "Embed" ? last.embed : null);
    },
  });
  replaceAll(stickers, hosts.map((host) => createSticker(stickers, { Embed: { host, transform: identityTransform() } satisfies Embed })));
  const last = stickers.list.get().at(-1);
  if (last?.kind === "Embed") embed.set(last.embed);
  return { stickers, embed, saves };
}
