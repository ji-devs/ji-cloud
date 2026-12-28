// The full screen button with the browser's full screen state (frontend/apps/crates/entry/asset/play/src/jig/dom.rs:186-206).
// Consumers: jig-player, where the browser allows full screen. Cases: jig-player.test.tsx.
import type { JSX } from "@solidjs/web";
import { onCapture, onWindowCapture } from "../../../../lib/listen";
import { JigPlayFullScreen } from "./jig-play-full-screen";
import type { JigPlayerState } from "./state";

declare global {
  interface WindowEventMap {
    /** It bubbles from the document or the element. */
    fullscreenchange: Event;
  }
}

export interface FullScreenButtonProps {
  /** Read once. */
  state: JigPlayerState;
}

export function FullScreenButton(props: FullScreenButtonProps): JSX.Element {
  const { isFullScreen } = props.state;
  onWindowCapture("fullscreenchange", () => isFullScreen.set(document.fullscreenElement !== null));
  const toggle = (): void => {
    if (isFullScreen.get()) void document.exitFullscreen();
    else void document.body.requestFullscreen();
  };
  return <JigPlayFullScreen isFullScreen={isFullScreen.signal()} host={{ ref: onCapture("click", toggle) }} />;
}
