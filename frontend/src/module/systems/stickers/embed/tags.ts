// Which parts of a YouTube embed a kind's page can draw. Every kind gives one of these to its stickers.
//
// Owns: which of video-youtube-{play-button,thumbnail,player} each old elements bundle defined
// (elements/src/_bundles/module/<kind>/{edit,play}/imports.ts and _bundles/_sub-bundles/module/{edit,play}.ts).
// Legacy behavior: elements/src/_bundles/module/drag-drop/{edit,play}/imports.ts:1 (PB-C3-drag-drop-embed-tags): the page of
// a kind that lacks one of these elements shows an empty box in its place. An editor without the play button cannot play
// any embed, so also the frames of the other hosts keep their still view.
// Consumers: ./embed.tsx, ./embed-raw.tsx, every design kind. Cases: embed.test.tsx.

export interface EmbedTags {
  readonly thumbnail: boolean;
  readonly player: boolean;
  /** Only read by an editor; with it comes the player. */
  readonly playButton: boolean;
}

/** The editors of the design kinds, but not of video and embed. */
export const EDITOR_EMBED_TAGS: EmbedTags = { thumbnail: false, player: false, playButton: false };
/** The players of the design kinds, but not of video and embed. A screenshot shows the thumbnail, a player nothing. */
export const PLAYER_EMBED_TAGS: EmbedTags = { thumbnail: true, player: false, playButton: false };
/** The players of video and embed. */
export const VIDEO_PLAYER_EMBED_TAGS: EmbedTags = { thumbnail: true, player: true, playButton: false };
/** The editors of video and embed. */
export const VIDEO_EDITOR_EMBED_TAGS: EmbedTags = { thumbnail: true, player: true, playButton: true };
