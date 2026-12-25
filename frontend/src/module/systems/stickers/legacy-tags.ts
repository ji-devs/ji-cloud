// Old saved stickers name their variant in lower case.
//
// Owns: the serde aliases of shared/rust/src/domain/module/body/_groups/design.rs:58-65 (sprite, text, embed) and
// :178 (youtube), and the serde defaults of a sticker saved before the animations (hover_animation, hidden: None)
// and of an image saved before it had a kind (png).
// The API writes the current names, so this guards data that did not pass through it. Saving writes current names.
// Consumers: state.ts, sticker-raw.tsx. Cases: legacy-tags.test.ts.
import type { Embed, EmbedHost, GroupsDesignSticker, Sprite, Text, YoutubeEmbed } from "../../../contract/index";
import { withImageKind } from "../backgrounds/image-props";

type LegacySticker = { readonly sprite: Sprite } | { readonly text: Text } | { readonly embed: Embed };

function hostWithCurrentTag(host: EmbedHost | { readonly youtube: YoutubeEmbed }): EmbedHost {
  return "youtube" in host ? { Youtube: host.youtube } : host;
}

const withCurrentHost = (embed: Embed): Embed => ({ ...embed, host: hostWithCurrentTag(embed.host) });

const withAnimationDefaults = <T extends Sprite | Text>(content: T): T => ({ ...content, hover_animation: content.hover_animation ?? null, hidden: content.hidden ?? null });

const withSpriteDefaults = (sprite: Sprite): Sprite => ({ ...withAnimationDefaults(sprite), image: withImageKind(sprite.image) });

export function withCurrentTags(saved: GroupsDesignSticker | LegacySticker): GroupsDesignSticker {
  if ("sprite" in saved) return { Sprite: withSpriteDefaults(saved.sprite) };
  if ("text" in saved) return { Text: withAnimationDefaults(saved.text) };
  if ("embed" in saved) return { Embed: withCurrentHost(saved.embed) };
  if ("Sprite" in saved) return { Sprite: withSpriteDefaults(saved.Sprite) };
  if ("Text" in saved) return { Text: withAnimationDefaults(saved.Text) };
  return { Embed: withCurrentHost(saved.Embed) };
}
