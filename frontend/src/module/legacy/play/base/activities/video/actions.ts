// The start and the end of the film (entry/module/legacy/play/src/base/activities/video/actions.rs).
// Consumers: video.tsx. Cases: video.test.tsx.
import type { Pair } from "../../../../../../lib/stage";
import { logInfo, logWarn } from "../../../../../shell/play/log";
import { navigate } from "../../actions";
import type { Video, VideoApi } from "./state";

/** The film can play. */
export function becomeReady(state: Video, size: Readonly<Pair>): void {
  state.startGates.update((gates) => ({ ...gates, video: true }));
  state.size.setNeq(size);
}

/** Tracked: whether the film is to play now. */
export function shouldPlay({ startGates, size }: Video): boolean {
  const { module, video } = startGates.signal();
  return module && video && size.signal() !== null;
}

export function end(state: Video): void {
  state.playback.setPlaying(false);
  state.api?.pause();
  logInfo("video finished, going next");
  navigate(state.base, "Next");
}

/** The saved end of the film. */
// Legacy behavior: entry/module/legacy/play/src/base/activities/video/dom.rs:74-83 (PB-Q-legacy-19): each time update behind the end ends it again.
export function checkEnd(state: Video, currentTime: number): void {
  const { range } = state.raw;
  if (range === undefined) return;
  logInfo(`${currentTime} vs. ${range[1]}`);
  if (currentTime >= range[1]) end(state);
}

export function directApi(element: HTMLVideoElement): VideoApi {
  return {
    // A refused start is only an error in the console, and leaves the film with its own play button.
    play: () => void element.play(),
    pause: () => element.pause(),
  };
}

// Legacy behavior: entry/module/legacy/play/src/base/activities/video/actions.rs:43-45 (PB-Q-legacy-19): a YouTube film that reached the saved end is not paused.
export function youtubeApi(play: () => void): VideoApi {
  return { play, pause: () => logWarn("TODO: https://github.com/ji-devs/ji-cloud/issues/1841") };
}
