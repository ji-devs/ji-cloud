// Shows or hides its content with a fade and a slide (elements/src/core/animations/hide.ts). The host keeps its size and
// its pointer events while the content is hidden. Consumers: systems/stickers/sticker-hidden.
// Cases: stickers-raw.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import styles from "./animations-hide.module.css";

export interface AnimationsHideProps {
  /** Default true. */
  visible?: boolean | undefined;
  /** Where the hidden content is. Default "appear", which has no rule: it only fades, as any other name does. */
  effect?: string | undefined;
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function AnimationsHide(props: AnimationsHideProps): JSX.Element {
  const root = hostAttrs("AnimationsHide", styles["host"], () => props.host);
  return (
    <span {...root} data-testid="board.stickerHide" data-visible={(props.visible ?? true) ? "" : undefined} data-effect={props.effect ?? "appear"}>
      <div class={styles["wrapper"]} data-testid="board.stickerHideBox">
        {props.children}
      </div>
    </span>
  );
}
