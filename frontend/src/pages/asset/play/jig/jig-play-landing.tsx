// The frame of the JIG player: the module fills the page, and the bars, the indicators and the sidebar lie over it
// (elements/src/entry/asset/play/jig/landing.ts).
//
// The z order is module, pause backdrop, controls, dialog. Consumers: jig-player. Cases: jig-player.test.tsx.
import type { JSX } from "@solidjs/web";
import { createMutable } from "../../../../lib/mutable";
import { FaButton } from "../../../../ui/fa-button/fa-button";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import { ImgUi } from "../../../../ui/img-ui/img-ui";
import actionStyles from "./action-styles.module.css";
import styles from "./jig-play-landing.module.css";

export interface JigPlayLandingProps {
  /** Default false: the backdrop over the module. */
  paused?: boolean | undefined;
  /** Default false: the module does not cover the bottom bar. */
  isLegacy?: boolean | undefined;
  /** Default false: mirrors the bottom bar. */
  rtl?: boolean | undefined;
  /** Default false: leaves room for the close button of the page around the player. */
  inIframe?: boolean | undefined;
  /** data-slot "message": instead of the module. */
  message?: JSX.Element;
  /** data-slot "iframe". */
  iframe?: JSX.Element;
  sidebar?: JSX.Element;
  indicators?: JSX.Element;
  /** data-slot "module-assist". */
  moduleAssist?: JSX.Element;
  back?: JSX.Element;
  progress?: JSX.Element;
  forward?: JSX.Element;
  fullScreen?: JSX.Element;
  background?: JSX.Element;
  playPauseButton?: JSX.Element;
  /** Any number of DialogOverlay elements. */
  dialog?: JSX.Element;
  host?: HostProps | undefined;
}

export function JigPlayLanding(props: JigPlayLandingProps): JSX.Element {
  const root = hostAttrs("JigPlayLanding", styles["host"], () => props.host);
  // On a small screen the buttons at the bottom right are folded into one menu button.
  const menuOpen = createMutable(false);
  return (
    <span
      {...root}
      data-paused={props.paused === true ? "" : undefined}
      data-islegacy={props.isLegacy === true ? "" : undefined}
      data-rtl={props.rtl === true ? "" : undefined}
      data-iniframe={props.inIframe === true ? "" : undefined}
      data-menuopen={menuOpen.signal() ? "" : undefined}
    >
      <main class={styles["main"]}>
        {props.message}
        {props.iframe}
        <div class={styles["pausedBackdrop"]} />
        <div class={styles["controls"]}>
          <div class={styles["sidebar"]}>{props.sidebar}</div>
          <div class={styles["indicators"]}>{props.indicators}</div>
          <div class={styles["topBar"]}>
            <ImgUi path="jig/play/logo.svg" host={{ class: styles["logo"] }} />
            <div class={styles["moduleAssist"]}>{props.moduleAssist}</div>
          </div>
          <div class={styles["bottomBar"]}>
            <span class={styles["back"]}>{props.back}</span>
            <span class={styles["progress"]}>{props.progress}</span>
            <span class={styles["forward"]}>{props.forward}</span>
          </div>
          <div class={styles["bottomRight"]}>
            {props.fullScreen}
            {props.background}
            {props.playPauseButton}
            <FaButton
              icon="fa-solid fa-ellipsis-vertical"
              host={{ class: [styles["menuButton"], actionStyles["action"], actionStyles["middle"]], onClick: () => menuOpen.set(!menuOpen.get()) }}
            />
          </div>
        </div>
        {props.dialog}
      </main>
    </span>
  );
}
