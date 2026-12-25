// A page of the marketing site inside the home page or the help center, as tall as it says it is
// (frontend/apps/crates/entry/home/src/{home/dom/iframe,help_center/dom}.rs).
//
// Consumers: home, help-center. Cases: height-iframe.test.tsx.
import type { JSX } from "@solidjs/web";
import { useIframeListener } from "../../lib/iframe";
import { createMutable } from "../../lib/mutable";

const PADDING_PX = 30;
const INITIAL_HEIGHT_PX = 3000;

export interface HeightIframeProps {
  src: string;
}

export function HeightIframe(props: HeightIframeProps): JSX.Element {
  const height = createMutable(INITIAL_HEIGHT_PX);
  let frame: HTMLIFrameElement | undefined;
  useIframeListener("home-iframe", () => frame, (message) => {
    if (message.kind === "scrollHeight") height.set(message.height + PADDING_PX);
  });
  return (
    <iframe
      ref={(element) => {
        frame = element;
      }}
      style={{ width: "100%", "border-style": "none", height: `${height.signal()}px` }}
      src={props.src}
    />
  );
}
