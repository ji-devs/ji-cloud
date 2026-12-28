// The Jigzi logo (frontend/apps/crates/entry/kids/src/kidzone/dom.rs:65-72).
// Consumers: top-bar, code-screen, family-page. Cases: kidzone.test.tsx.
import type { JSX } from "@solidjs/web";
import { mediaUi } from "../../../lib/path";
import styles from "./styles.module.css";

const STR_LOGO = "Jigzi";

export function Logo(): JSX.Element {
  return <img class={styles["logo"]} alt={STR_LOGO} src={mediaUi("core/page-header/logo.svg")} />;
}
