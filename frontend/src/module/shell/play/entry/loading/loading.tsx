// What a player shows while its asset and module load: an empty block.
//
// Owns: components/src/module/_common/play/entry/loading/dom.rs.
// Consumers: entry.tsx. Cases: entry.test.tsx.
import type { JSX } from "@solidjs/web";
import styles from "./loading.module.css";

export function LoadingBlock(): JSX.Element {
  return <div class={styles["block"]} data-slot="main" />;
}
