// An embedded page or video while it is edited.
//
// Owns: components/src/stickers/embed/state.rs. Consumers: stickers/state.ts, ./embed.tsx, the design group's embed
// step. Cases: embed.test.tsx.
import type { Embed, Transform } from "../../../../contract/index";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import { createTransformState, type TransformState } from "../../transform/state";
import { YOUTUBE_EMBED_HEIGHT, YOUTUBE_EMBED_WIDTH } from "./config";
import { embedHostFromRaw, embedHostToRaw, type EmbedHostState } from "./types/types";

export interface EmbedSticker {
  readonly host: Mutable<EmbedHostState>;
  readonly transform: TransformState;
  /** The play button was clicked once: the playing element stays in the page from then on. */
  readonly playingStarted: Mutable<boolean>;
  readonly isPlaying: Mutable<boolean>;
}

export function createEmbedSticker(raw: Embed, onTransformFinished?: (transform: Transform) => void, onBlur?: () => void): EmbedSticker {
  return {
    host: createMutable(embedHostFromRaw(raw.host)),
    transform: createTransformState(raw.transform, [YOUTUBE_EMBED_WIDTH, YOUTUBE_EMBED_HEIGHT], true, { onActionFinished: onTransformFinished, onBlur }),
    playingStarted: createMutable(false),
    isPlaying: createMutable(false),
  };
}

export function embedStickerToRaw(embed: EmbedSticker): Embed {
  return { host: embedHostToRaw(embed.host.get()), transform: embed.transform.transform.get() };
}
