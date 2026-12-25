// A page of the marketing site inside the home page or the help center, as tall as it says it is
// (frontend/apps/crates/entry/home/src/{home/dom/iframe,help_center/dom}.rs).
//
// Consumers: home, help-center. Cases: height-iframe.test.tsx.
import type { JSX } from "@solidjs/web";
import { readIframeMessage } from "../../lib/iframe";
import { onWindowCapture } from "../../lib/listen";
import { createMutable } from "../../lib/mutable";

const PADDING_PX = 30;
const INITIAL_HEIGHT_PX = 3000;

export interface HeightIframeProps {
  src: string;
}

export function HeightIframe(props: HeightIframeProps): JSX.Element {
  const height = createMutable(INITIAL_HEIGHT_PX);
  // Legacy behavior: a message of any window counts
  // (frontend/apps/crates/entry/home/src/home/dom/iframe.rs:47-53, PB-Q-home-24).
  onWindowCapture("message", (event) => {
    const message = readIframeMessage("home-iframe", event);
    if (message?.kind === "scrollHeight") height.set(message.height + PADDING_PX);
  });
  return <iframe style={{ width: "100%", "border-style": "none", height: `${height.signal()}px` }} src={props.src} />;
}
