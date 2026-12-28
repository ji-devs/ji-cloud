// The found word, for a moment, in its color.
//
// Owns: wp-toast in elements/src/module/word-puzzles/play/layout.ts. Consumers: ./game.tsx.
// Cases: ../base.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { DIR_AUTO } from "../../../../../../ui/direction";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import { Icon } from "../../../components/icon";
import styles from "./wp-toast.module.css";

export interface WpToastProps {
  readonly word: string;
  readonly color: string;
  /** The line under the word, where its sound plays; none when empty. */
  readonly sub: string;
  readonly host?: HostProps;
}

export function WpToast(props: WpToastProps): JSX.Element {
  const root = hostAttrs("WpToast", styles["host"], () => props.host);
  return (
    <span {...root} style={{ "--color": props.color }}>
      <span class={styles["icon"]}>
        <Icon name="speakerFilled" size={22} class={styles["speaker"]} />
      </span>
      <span class={styles["text"]}>
        <span class={styles["word"]} dir={DIR_AUTO}>
          {/* Two text nodes, as in layout.ts:391: their glyphs are not placed as one run. */}
          {props.word}!
        </span>
        <Show when={props.sub !== ""}>
          <span class={styles["sub"]}>{props.sub}</span>
        </Show>
      </span>
    </span>
  );
}
