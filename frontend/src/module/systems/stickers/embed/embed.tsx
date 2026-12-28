// An embedded page or video on the board of an editor: the page, or a YouTube video's picture with a play button over it,
// or the playing video. Pages and Vimeo videos can be used in the preview: here a click selects the sticker.
//
// Owns: render_sticker_embed of components/src/stickers/embed/dom.rs:47-399. Consumers: stickers/stickers.tsx.
// Cases: embed.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import { emitted, routedMemo } from "../../../../lib/routed";
import { VideoYoutubePlayer, type VideoYoutubePlayerHandle } from "../../../../ui/video-youtube-player/video-youtube-player";
import { VideoYoutubeThumbnail } from "../../../../ui/video-youtube-thumbnail/video-youtube-thumbnail";
import { transformBoxStyle, type ResizeLevel } from "../../transform/state";
import { Transform } from "../../transform/transform";
import { selectIndex } from "../actions";
import { selectedEmission, type Stickers } from "../state";
import { frameUrl, HOST_NAMES, type FrameHostKind } from "./frame-url";
import { EmbedMenu } from "./menu/menu";
import type { EmbedSticker } from "./state";
import type { EmbedTags } from "./tags";
import type { UrlEmbed } from "./types/url";
import type { VideoEmbed } from "./types/video";
import { YOUTUBE_URL } from "./types/youtube";
import { VideoYoutubePlayButton } from "./video-youtube-play-button";

/** How long a pause must last before the still view comes back: a jump in the video pauses it too. */
const PAUSE_DELAY = 300;

export interface StickerEmbedProps<T> {
  /** Everything here but `index` is read once. */
  stickers: Stickers<T>;
  index: () => number | null;
  embed: EmbedSticker;
  /** What the kind can draw of a YouTube embed. */
  embedTags: EmbedTags;
  /** A YouTube video reached its end. */
  onEnded?: (() => void) | undefined;
}

type Rendered = { readonly youtube: VideoEmbed } | { readonly kind: FrameHostKind; readonly page: UrlEmbed };

/** What each new host is drawn as. */
function renderedHost(embed: EmbedSticker): Rendered {
  const host = embed.host.signal();
  return host.kind === "Youtube" ? { youtube: host.embed } : { kind: host.kind, page: host.embed };
}

export function StickerEmbed<T>(props: StickerEmbedProps<T>): JSX.Element {
  const { stickers, index, embed, embedTags, onEnded } = props;
  const selected = routedMemo(() => selectedEmission(stickers, index));
  // Only a video has a shape of its own; a document or a form can fill any.
  const isVideo = routedMemo(() => ["Youtube", "Vimeo"].includes(embed.host.signal().kind));
  const resizeLevel = (): ResizeLevel => (emitted(isVideo) === true ? "keep-aspect-ratio" : "full");
  const select = (): void => {
    const at = index();
    if (at !== null) selectIndex(stickers, at);
  };
  const play = (): void => {
    embed.playingStarted.setNeq(true);
    embed.isPlaying.set(true);
  };
  // Apart from the JSX: Solid writes the constant entries of a style literal first, whatever their place after a spread.
  const overStillView = (): JSX.CSSProperties => ({
    ...transformBoxStyle(embed.transform),
    display: "inline-grid",
    "place-content": "center",
    "pointer-events": "none",
    position: "relative",
    "z-index": "1",
  });
  return (
    <span data-testid="board.embed">
      <Show when={embed.playingStarted.signal()}>
        <PlayingEmbed embed={embed} onEnded={onEnded} />
      </Show>
      <Show when={!embed.isPlaying.signal()}>
        <span>
          <StillEmbed embed={embed} embedTags={embedTags} />
          {/* Over a frame too, which would keep the click for itself. */}
          <div data-testid="board.embedSelect" style={{ ...transformBoxStyle(embed.transform), cursor: "pointer" }} ref={onCapture("click", select)} />
          <Show when={emitted(selected)} keyed>
            {(_emission) => (
              // Another host can be chosen while the sticker is selected.
              <Show when={resizeLevel()} keyed>
                {(level) => <Transform state={embed.transform} resizeLevel={level} menu={() => <EmbedMenu stickers={stickers} index={index} embed={embed} />} />}
              </Show>
            )}
          </Show>
          <div style={overStillView()}>
            {embedTags.playButton && embed.host.signal().kind === "Youtube" ? <VideoYoutubePlayButton host={{ "data-testid": "board.embedPlay", ref: onCapture("click", play) }} /> : <span />}
          </div>
        </span>
      </Show>
    </span>
  );
}

function StillEmbed(props: { embed: EmbedSticker; embedTags: EmbedTags }): JSX.Element {
  const { embed, embedTags } = props;
  const host = routedMemo<Rendered>(() => renderedHost(embed));
  return (
    <Show when={emitted(host)} keyed>
      {(shown) => ("youtube" in shown ? <StillYoutube youtube={shown.youtube} embed={embed} isDrawn={embedTags.thumbnail} /> : <StillFrame kind={shown.kind} page={shown.page} embed={embed} />)}
    </Show>
  );
}

function StillYoutube(props: { youtube: VideoEmbed; embed: EmbedSticker; isDrawn: boolean }): JSX.Element {
  const videoId = routedMemo(() => YOUTUBE_URL.findId(props.youtube.url.signal()));
  if (!props.isDrawn) return <span data-testid="board.embedThumbnail" data-host={HOST_NAMES.Youtube} style={transformBoxStyle(props.embed.transform)} />;
  return (
    <VideoYoutubeThumbnail
      videoId={emitted(videoId)}
      host={{
        "data-testid": "board.embedThumbnail",
        "data-host": HOST_NAMES.Youtube,
        get style() {
          return transformBoxStyle(props.embed.transform);
        },
      }}
    />
  );
}

function StillFrame(props: { kind: FrameHostKind; page: UrlEmbed; embed: EmbedSticker }): JSX.Element {
  const src = routedMemo(() => frameUrl(props.kind, props.page.url.signal()));
  return <iframe data-testid="board.embedThumbnail" data-host={HOST_NAMES[props.kind]} src={emitted(src)} style={transformBoxStyle(props.embed.transform)} />;
}

function PlayingEmbed(props: { embed: EmbedSticker; onEnded: (() => void) | undefined }): JSX.Element {
  const { embed } = props;
  const host = routedMemo<Rendered>(() => renderedHost(embed));
  return (
    <span>
      <Show when={emitted(host)} keyed>
        {(shown) => ("youtube" in shown ? <PlayingYoutube youtube={shown.youtube} embed={embed} onEnded={props.onEnded} /> : null)}
      </Show>
    </span>
  );
}

function PlayingYoutube(props: { youtube: VideoEmbed; embed: EmbedSticker; onEnded: (() => void) | undefined }): JSX.Element {
  const { youtube, embed } = props;
  let player: VideoYoutubePlayerHandle | undefined;
  const videoId = routedMemo(() => YOUTUBE_URL.findId(youtube.url.signal()));
  const onPaused = (): void => {
    setTimeout(() => {
      if (player?.playerState() === "paused") embed.isPlaying.setNeq(false);
    }, PAUSE_DELAY);
  };
  return (
    <VideoYoutubePlayer
      videoId={emitted(videoId)}
      // Also when it is made anew for another step of the editor: a paused video stays paused.
      autoplay={embed.isPlaying.signal()}
      captions={youtube.captions.signal()}
      muted={youtube.muted.signal()}
      loop={youtube.doneAction.signal() === "Loop"}
      start={youtube.startAt.signal()}
      end={youtube.endAt.signal()}
      handle={(api) => { player = api; }}
      onYoutubeEnded={() => {
        embed.isPlaying.setNeq(false);
        props.onEnded?.();
      }}
      onYoutubePaused={onPaused}
      onYoutubePlaying={() => embed.isPlaying.setNeq(true)}
      host={{
        "data-testid": "board.embedPlayer",
        "data-host": HOST_NAMES.Youtube,
        get style() {
          return { ...transformBoxStyle(embed.transform), display: embed.isPlaying.signal() ? "block" : "none" };
        },
      }}
    />
  );
}
