// Video: a film from the slide's media or from YouTube, and the next slide after it.
//
// Owns: entry/module/legacy/play/src/base/activities/video/state.rs. The film starts by itself once the play has started
// and the film is ready.
// Consumers: video.tsx, actions.ts, ../state.ts (checkVideo). Cases: video.test.tsx.
import type { JSX } from "@solidjs/web";
import { rustNumberDisplay, type Video as RawVideo } from "../../../../../../contract/index";
import { VideoPlaybackReporter } from "../../../../../../lib/iframe";
import { denormalizeMatrix, matrixString, MATRIX_IDENTITY } from "../../../../../../lib/math/mat4";
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
import { getFullSizePx, getSizePx, type Pair, type ResizeInfo } from "../../../../../../lib/stage";
import { YOUTUBE_URL } from "../../../../../systems/stickers/embed/types/youtube";
import type { Base } from "../../state";

// Design px, whatever the film's own size is.
// Legacy behavior: entry/module/legacy/play/src/base/activities/video/state.rs:149-155 (PB-Q-legacy-20): every YouTube film gets the wide size.
export const YOUTUBE_SIZE: Readonly<Pair> = [527, 297];
export const DIRECT_SIZE: Readonly<Pair> = [480, 360];

export interface StartGates {
  readonly module: boolean;
  readonly video: boolean;
}

/** What the player asks of the element that shows the film. */
export interface VideoApi {
  play(): void;
  pause(): void;
}

export interface Video {
  readonly base: Base;
  readonly raw: RawVideo;
  readonly playback: VideoPlaybackReporter;
  readonly startGates: Mutable<StartGates>;
  /** null until the film is ready; it does not show before. */
  readonly size: Mutable<Readonly<Pair> | null>;
  api: VideoApi | undefined;
}

export function createVideo(base: Base, raw: RawVideo): Video {
  const state: Video = {
    base,
    raw,
    playback: new VideoPlaybackReporter(),
    startGates: createMutable<StartGates>({ module: false, video: false }),
    size: createMutable<Readonly<Pair> | null>(null),
    api: undefined,
  };
  base.startListeners.push(() => state.startGates.update((gates) => ({ ...gates, module: true })));
  return state;
}

const px = (value: number): string => `${rustNumberDisplay(value)}px`;

/** In the middle of the stage, then moved by the matrix. */
export function videoStyle({ transform_matrix: matrix }: RawVideo, size: Readonly<Pair> | null, info: ResizeInfo): JSX.CSSProperties {
  const [fullWidth, fullHeight] = getFullSizePx(info);
  const [width, height] = size === null ? [0, 0] : getSizePx(info, size[0], size[1]);
  return {
    position: "absolute",
    transform: matrixString(denormalizeMatrix(matrix ?? MATRIX_IDENTITY, info)),
    display: size === null ? "none" : "block",
    width: px(width),
    height: px(height),
    top: px(size === null ? 0 : (fullHeight - height) / 2),
    left: px(size === null ? 0 : (fullWidth - width) / 2),
    "transform-origin": "center center",
  };
}

/** What makes the activity a crash while the slide is made: a YouTube link without an id. */
export function checkVideo({ src }: RawVideo): void {
  if ("youtube" in src) YOUTUBE_URL.getId(src.youtube);
}
