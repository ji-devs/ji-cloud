// What a YouTube and a Vimeo embed keep: the link and the play options (the Youtube and Vimeo structs of
// components/src/stickers/embed/types/{youtube,vimeo}.rs, which are the same).
// Consumers: youtube.ts, vimeo.ts, types.ts, the design group's embed step. Cases: types.test.ts.
import type { DoneAction, Result, YoutubeEmbed } from "../../../../../contract/index";
import { createMutable, type Mutable } from "../../../../../lib/mutable";

interface VideoOptions {
  /** The teacher set a start or an end. Not saved: read from start_at and end_at. */
  readonly clip: Mutable<boolean>;
  /** seconds */
  readonly startAt: Mutable<number | null>;
  /** seconds */
  readonly endAt: Mutable<number | null>;
  readonly captions: Mutable<boolean>;
  readonly muted: Mutable<boolean>;
  readonly autoplay: Mutable<boolean>;
  readonly doneAction: Mutable<DoneAction | null>;
}

export interface VideoEmbed extends VideoOptions {
  readonly url: Mutable<string>;
}

export interface PartialVideoEmbed extends VideoOptions {
  readonly url: Mutable<string | null>;
}

/** Partial*Embed::default(). */
export function newPartialVideoEmbed(): PartialVideoEmbed {
  return {
    url: createMutable<string | null>(null),
    clip: createMutable(false),
    startAt: createMutable<number | null>(null),
    endAt: createMutable<number | null>(null),
    captions: createMutable(false),
    muted: createMutable(false),
    autoplay: createMutable(false),
    doneAction: createMutable<DoneAction | null>(null),
  };
}

/** partial(): the options are the same Mutables, only the link is a copy. */
export function partialVideoEmbed(video: VideoEmbed): PartialVideoEmbed {
  return { ...video, url: createMutable<string | null>(video.url.get()) };
}

/** full(): an error without a link. The options stay the same Mutables. */
export function fullVideoEmbed(partial: PartialVideoEmbed): Result<VideoEmbed, string> {
  const url = partial.url.get();
  return url === null ? { ok: false, error: "" } : { ok: true, value: { ...partial, url: createMutable(url) } };
}

/**
 * Legacy behavior: the options are taken over before a missing link is noticed
 * (frontend/apps/crates/components/src/stickers/embed/types/youtube.rs:62-72, PB-Q-embed-05).
 */
export function updateVideoFromPartial(video: VideoEmbed, partial: PartialVideoEmbed): Result<void, string> {
  video.clip.setNeq(partial.clip.get());
  video.startAt.setNeq(partial.startAt.get());
  video.endAt.setNeq(partial.endAt.get());
  video.captions.setNeq(partial.captions.get());
  video.muted.setNeq(partial.muted.get());
  video.autoplay.setNeq(partial.autoplay.get());
  video.doneAction.setNeq(partial.doneAction.get());
  const url = partial.url.get();
  if (url === null) return { ok: false, error: "" };
  video.url.setNeq(url);
  return { ok: true, value: undefined };
}

/** VimeoEmbed has the same fields. */
export function videoEmbedFromRaw(raw: YoutubeEmbed): VideoEmbed {
  return {
    url: createMutable(raw.url),
    clip: createMutable(raw.start_at !== null || raw.end_at !== null),
    startAt: createMutable(raw.start_at),
    endAt: createMutable(raw.end_at),
    captions: createMutable(raw.captions),
    muted: createMutable(raw.muted),
    autoplay: createMutable(raw.autoplay),
    doneAction: createMutable(raw.done_action),
  };
}

export function videoEmbedToRaw(video: VideoEmbed): YoutubeEmbed {
  return {
    url: video.url.get(),
    start_at: video.startAt.get(),
    end_at: video.endAt.get(),
    captions: video.captions.get(),
    muted: video.muted.get(),
    autoplay: video.autoplay.get(),
    done_action: video.doneAction.get(),
  };
}
