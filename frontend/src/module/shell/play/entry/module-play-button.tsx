// The veil with the round play button. A click anywhere on it starts the module: the caller listens on the host.
//
// Owns: elements/src/module/_common/play/play-button.ts. Consumers: entry.tsx, in the Init phase.
// Cases: entry.test.tsx.
import type { JSX } from "@solidjs/web";
import { createSignal } from "solid-js";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import { ImgUi } from "../../../../ui/img-ui/img-ui";
import styles from "./overlay.module.css";

export function ModulePlayButton(props: { readonly host?: HostProps }): JSX.Element {
  const [active, setActive] = createSignal(false);
  const root = hostAttrs("ModulePlayButton", `${styles["host"]} ${styles["playButton"]}`, () => props.host);
  return (
    <span {...root}>
      <button type="button" class={styles["button"]} data-testid="player.start" onMouseEnter={() => setActive(true)} onMouseLeave={() => setActive(false)}>
        {/* Legacy behavior: elements/src/module/_common/play/play-button.ts:66 (PB-Q-shared-board-116): the two icons
            are the wrong way round, play-active.svg shows without the pointer. */}
        <ImgUi host={{ class: [styles["icon"], { [styles["hidden"] ?? ""]: !active() }] }} path="module/_common/play/play.svg" />
        <ImgUi host={{ class: [styles["icon"], { [styles["hidden"] ?? ""]: active() }] }} path="module/_common/play/play-active.svg" />
      </button>
    </span>
  );
}
