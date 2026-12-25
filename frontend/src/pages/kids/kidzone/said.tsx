// A heading and the button that reads it aloud, next to each other
// (frontend/apps/crates/entry/kids/src/kidzone/aloud.rs:142-149).
// Consumers: pages/kids. Cases: aloud.test.tsx.
import type { JSX } from "@solidjs/web";
import { Speaker } from "./speaker";
import styles from "./styles.module.css";

export interface SaidProps {
  words: () => string;
  /** The heading. */
  children: JSX.Element;
}

export function Said(props: SaidProps): JSX.Element {
  return (
    <div class={styles["said"]}>
      {props.children}
      <Speaker words={() => props.words()} />
    </div>
  );
}
