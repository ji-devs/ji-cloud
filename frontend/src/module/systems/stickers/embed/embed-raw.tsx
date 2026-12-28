// A saved embed, in a player, a preview or a thumbnail.
//
// Owns: render_sticker_embed_raw and render_vimeo of components/src/stickers/embed/dom.rs:404-697. A video tells the JIG
// player when it plays, so that the background music pauses; the other pages tell nothing.
// Consumers: stickers/sticker-raw.tsx, the video and embed players.
// Cases: embed.test.tsx, vimeo-protocol.test.ts.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { Embed, YoutubeEmbed } from "../../../../contract/index";
import { followPlayerPause, VideoPlaybackReporter } from "../../../../lib/iframe";
import { onCapture, onWindowCapture } from "../../../../lib/listen";
import { aabbNoRotationTransformPx } from "../../../../lib/math/bounds";
import { rotationMatrixString } from "../../../../lib/math/transform";
import { createMutable } from "../../../../lib/mutable";
import { emitted, routedMemo, routedOnCleanup, routedOnSettled } from "../../../../lib/routed";
import { isScreenshotUrl } from "../../../../lib/screenshot";
import { resizeInfo, type Pair } from "../../../../lib/stage";
import { VideoYoutubePlayer, type VideoYoutubePlayerHandle } from "../../../../ui/video-youtube-player/video-youtube-player";
import { VideoYoutubeThumbnail } from "../../../../ui/video-youtube-thumbnail/video-youtube-thumbnail";
import { px } from "../../transform/state";
import { effectiveTransform, stickerLevel, type BaseRawRenderOptions } from "../render-options";
import { YOUTUBE_EMBED_HEIGHT, YOUTUBE_EMBED_WIDTH } from "./config";
import { HOST_NAMES } from "./frame-url";
import { shownHost, type ShownHost } from "./shown-host";
import type { EmbedTags } from "./tags";
import { connectVimeo } from "./vimeo-protocol";

const COORDS_IN_CENTER = true;
const FILL = { display: "block", width: "100%", height: "100%" } as const;

export interface EmbedRawRenderOptions {
  readonly base?: BaseRawRenderOptions | undefined;
  /** Whether a video that starts by itself may do so now, read reactively. Default: at once. */
  readonly canAutoplay?: (() => boolean) | undefined;
  /** A YouTube video reached its end; also at each round of a loop. */
  readonly onEnded?: (() => void) | undefined;
}

export interface StickerEmbedRawProps {
  /** This and `opts` are read once; the option's transformOverride and mixin style are reactive. */
  embed: Embed;
  /** What the kind can draw of a YouTube embed. Read once. */
  embedTags: EmbedTags;
  opts?: EmbedRawRenderOptions | undefined;
}

export function StickerEmbedRaw(props: StickerEmbedRawProps): JSX.Element {
  const { embed, embedTags } = props;
  const base = props.opts?.base;
  const size = base?.size ?? createMutable<Pair | null>(null);
  size.set([YOUTUBE_EMBED_WIDTH, YOUTUBE_EMBED_HEIGHT]);
  const transform = () => effectiveTransform(embed.transform, base);
  const box = () => aabbNoRotationTransformPx(COORDS_IN_CENTER, transform(), size.signal(), resizeInfo());
  const host = routedMemo<ShownHost>(() => shownHost(embed.host));
  return (
    <Show when={emitted(host)} keyed>
      {(shown) => (
        <span
          {...base?.mixin}
          data-testid="board.sticker"
          data-sticker="embed"
          style={{
            position: "absolute",
            "z-index": stickerLevel(base),
            transform: rotationMatrixString(transform()),
            left: px(box().x),
            top: px(box().y),
            width: px(box().width),
            height: px(box().height),
            ...base?.mixin?.style,
          }}
        >
          <Host shown={shown} embedTags={embedTags} opts={props.opts} />
        </span>
      )}
    </Show>
  );
}

function Host(props: { shown: ShownHost; embedTags: EmbedTags; opts: EmbedRawRenderOptions | undefined }): JSX.Element {
  const { shown, embedTags } = props;
  if ("youtube" in shown) {
    if (isScreenshotUrl()) return <Thumbnail videoId={shown.videoId} isDrawn={embedTags.thumbnail} />;
    if (!embedTags.player || shown.videoId === undefined) return <span data-testid="board.embedPlayer" data-host={HOST_NAMES.Youtube} style={FILL} />;
    return <Youtube youtube={shown.youtube} videoId={shown.videoId} opts={props.opts} />;
  }
  if (shown.kind === "Vimeo") return <Vimeo src={shown.src} />;
  return <iframe data-testid="board.embedPlayer" data-host={HOST_NAMES[shown.kind]} src={shown.src} style={FILL} />;
}

/** A screenshot does not wait for YouTube. */
function Thumbnail(props: { videoId: string | undefined; isDrawn: boolean }): JSX.Element {
  const host = { "data-testid": "board.embedThumbnail", "data-host": HOST_NAMES.Youtube, style: { width: "100%", height: "100%" } } as const;
  return props.isDrawn && props.videoId !== undefined ? <VideoYoutubeThumbnail videoId={props.videoId} host={host} /> : <span {...host} />;
}

function Youtube(props: { youtube: YoutubeEmbed; videoId: string; opts: EmbedRawRenderOptions | undefined }): JSX.Element {
  const { youtube } = props;
  const playback = new VideoPlaybackReporter();
  let player: VideoYoutubePlayerHandle | undefined;
  followPlayerPause(playback, { pause: () => player?.pause(), play: () => player?.play() });
  const isLooping = youtube.done_action === "Loop";
  routedOnCleanup(() => playback.setPlaying(false));
  return (
    <VideoYoutubePlayer
      videoId={props.videoId}
      autoplay={youtube.autoplay && (props.opts?.canAutoplay?.() ?? true)}
      loop={isLooping}
      captions={youtube.captions}
      muted={youtube.muted}
      start={youtube.start_at}
      end={youtube.end_at}
      handle={(api) => { player = api; }}
      onYoutubePlaying={() => playback.setPlaying(true)}
      onYoutubePaused={() => playback.setPlaying(false)}
      onYoutubeEnded={() => {
        if (!isLooping) playback.setPlaying(false);
        props.opts?.onEnded?.();
      }}
      host={{ "data-testid": "board.embedPlayer", "data-host": HOST_NAMES.Youtube, style: FILL }}
    />
  );
}

function Vimeo(props: { src: string | undefined }): JSX.Element {
  let frame: HTMLIFrameElement | undefined;
  const playback = new VideoPlaybackReporter();
  const connection = connectVimeo(() => frame, playback);
  followPlayerPause(playback, connection);
  onWindowCapture("message", (event) => connection.onMessage(event));
  routedOnSettled(() => connection.ping());
  routedOnCleanup(() => playback.setPlaying(false));
  return (
    <iframe
      data-testid="board.embedPlayer"
      data-host={HOST_NAMES.Vimeo}
      src={props.src}
      // Vimeo needs encrypted-media for a copy-protected video.
      allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
      style={FILL}
      ref={[(element: HTMLIFrameElement) => { frame = element; }, onCapture("load", () => connection.ping())]}
    />
  );
}
