// Grows, tilts or shakes its content while the pointer is over it (elements/src/core/animations/hover.ts).
// Consumers: systems/stickers/sticker-animation. Cases: stickers-raw.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import styles from "./animations-hover.module.css";

export interface AnimationsHoverProps {
  /** Undefined: nothing happens. */
  effect?: string | undefined;
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function AnimationsHover(props: AnimationsHoverProps): JSX.Element {
  const root = hostAttrs("AnimationsHover", styles["host"], () => props.host);
  return (
    <span {...root} data-testid="board.stickerHover" data-effect={props.effect}>
      {props.children}
    </span>
  );
}
