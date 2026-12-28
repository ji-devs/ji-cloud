// The design group's data: text and embed values, a sticker's transform, the backgrounds and the base content a new
// design body starts with. Traces and sprites have no Rust constructors: their types come from the contract.
//
// Copies shared/rust/src/domain/module/body/_groups/design.rs. Not copied, because no frontend code calls them:
// EmbedHost::get_url_string, VimeoEmbed::new. Transform::identity is identityTransform of body.ts.
// Used by: the design kinds' files here, groups/design, systems/{stickers,text,traces,transform,backgrounds}.
// External contract: Text.value is the saved JSON of the text editor (systems/text parses it).
// Checked by: module-body.test.ts against contract/generated/fixtures/module-body.json; constructors by unit tests there.
import type { Backgrounds, DesignBaseContent, GroupsDesignSticker, StickerLink, Text, ThemeId, Transform, YoutubeEmbed, YoutubeUrl } from "../../contract/index";
import { DEFAULT_THEME_ID, defaultModuleAssist, identityTransform } from "./body";

/** DEFAULT_TEXT_VALUE (design.rs:8): "Shalom" in Latin and Hebrew. Escaped, because the Rust text uses the ready-made
 * letters U+FB2A and U+FB4B, which editors and normalization turn into letter plus points. */
export const DEFAULT_TEXT_VALUE = "Shalom \ufb2a\u05b8\u05dc\ufb4b\u05dd";

/** Text::value_from_str: the editor's JSON around `text`, which goes in unescaped, as in the Rust format string. */
export function textValueFromStr(text: string): string {
  return `{"version":"0.1.0","content":[{"children":[{"text":"${text}","element":"H1"}]}]}`;
}

/** Text::from_value */
export function textFromValue(value: string): Text {
  return { value, transform: identityTransform(), hover_animation: null, hidden: null };
}

/** Text::from_str */
export function textFromStr(text: string): Text {
  return textFromValue(textValueFromStr(text));
}

/** Text::default(): the default text. */
export function defaultText(): Text {
  return textFromStr(DEFAULT_TEXT_VALUE);
}

/** Sticker::transform: the sticker's own transform, not a copy. */
export function stickerTransform(sticker: GroupsDesignSticker): Transform {
  if ("Sprite" in sticker) return sticker.Sprite.transform;
  return "Text" in sticker ? sticker.Text.transform : sticker.Embed.transform;
}

/** BaseContent::has_embed: a Video or Embed activity is about one. */
export function hasEmbed(stickers: readonly GroupsDesignSticker[]): boolean {
  return stickers.some((sticker) => "Embed" in sticker);
}

/** Where a click on a saved sticker takes the student. */
export function stickerLink(sticker: GroupsDesignSticker): StickerLink | undefined {
  if ("Sprite" in sticker) return sticker.Sprite.link;
  return "Text" in sticker ? sticker.Text.link : undefined;
}

/** YoutubeEmbed::new */
export function newYoutubeEmbed(url: YoutubeUrl): YoutubeEmbed {
  return { url, start_at: null, end_at: null, captions: false, muted: false, autoplay: false, done_action: null };
}

/** Backgrounds::default() */
export function defaultBackgrounds(): Backgrounds {
  return { layer_1: null, layer_2: null };
}

/** BaseContent::default() with the given theme (its Default is Blank): one text sticker with the default text. */
export function defaultDesignBaseContent(theme: ThemeId = DEFAULT_THEME_ID): DesignBaseContent {
  return {
    instructions: defaultModuleAssist(),
    feedback: defaultModuleAssist(),
    theme,
    backgrounds: defaultBackgrounds(),
    stickers: [{ Text: defaultText() }],
  };
}
