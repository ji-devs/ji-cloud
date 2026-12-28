// The bar along the top of KidZone: whose it is, the class, and then the screen's own part
// (frontend/apps/crates/entry/kids/src/kidzone/dom.rs:74-94).
// Consumers: names-screen, password-screen, home-screen, the studio. Cases: kidzone.test.tsx.
import type { JSX } from "@solidjs/web";
import { Logo } from "./logo";
import styles from "./styles.module.css";

const STR_KIDZONE = "KidZone";

export interface TopBarProps {
  /** Read once. */
  className?: string | undefined;
  children?: JSX.Element;
}

export function TopBar(props: TopBarProps): JSX.Element {
  const { className } = props;
  return (
    <header class={styles["bar"]}>
      <div class={[styles["wide"], styles["top"]]}>
        <Logo />
        <span class={styles["wordmark"]}>{STR_KIDZONE}</span>
        {className !== undefined && (
          <span class={styles["className"]} dir="auto">
            {className}
          </span>
        )}
        {props.children}
      </div>
    </header>
  );
}
