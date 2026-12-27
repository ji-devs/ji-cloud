// The navy banner with the heading at the top of the stage.
//
// Owns: wp-banner in elements/src/module/word-puzzles/play/layout.ts. Consumers: ./game.tsx. Cases: ../base.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import styles from "./wp-banner.module.css";

export interface WpBannerProps {
  readonly children?: JSX.Element;
  readonly host?: HostProps;
}

export function WpBanner(props: WpBannerProps): JSX.Element {
  const root = hostAttrs("WpBanner", styles["host"], () => props.host);
  return (
    <span {...root}>
      {/* Legacy behavior: elements word-puzzles/play/layout.ts:166: a dir="auto" around a slot takes the direction of the
          stage, not of the text. */}
      <span class={styles["text"]}>{props.children}</span>
    </span>
  );
}
