// The page of a module player: the stage at the player's aspect ratio, centred in the frame, and an overlay layer.
//
// Owns: elements/src/core/module-page/iframe.ts: measuring the stage (lib/stage), the CSS variables on :root, and
// hiding the stage until the fonts are ready.
// Consumers: module/shell/play/entry/entry.tsx.
// Cases: module-page-iframe.test.tsx.
import type { JSX } from "@solidjs/web";
import { createSignal } from "solid-js";
import { routedOnSettled } from "../../lib/routed";
import { setResizeOnDocumentRoot, STAGE_LEGACY, STAGE_PLAYER, startResizer, type ResizeInfo } from "../../lib/stage";
import { documentFonts } from "../../lib/themes";
import { hostAttrs, type HostProps } from "../host";
import bg from "../styles/bg-blue.module.css";
import styles from "./module-page-iframe.module.css";

export interface ModulePageIframeProps {
  /** Default false. No rule reads it: the stage never scrolls. */
  readonly scrollable?: boolean;
  /** The 4:3 stage of the Legacy player. Read once for the stage size. Default false. */
  readonly legacy?: boolean;
  /** The fonts to load before the stage shows, the others only when a text uses them; all of them when absent. */
  readonly fontFamilies?: readonly string[] | undefined;
  /** The stage's content; its root carries data-slot="main". */
  readonly main?: JSX.Element;
  /** The overlay layer; its root carries data-slot="overlay". */
  readonly overlay?: JSX.Element;
  /** The stage has a new size. :root already carries it; the caller writes setResizeInfo. */
  readonly onModuleResize?: (info: ResizeInfo) => void;
  readonly host?: HostProps;
}

export function ModulePageIframe(props: ModulePageIframeProps): JSX.Element {
  let content!: HTMLDivElement;
  const [fontsLoaded, setFontsLoaded] = createSignal(false);

  routedOnSettled(() => {
    const cancelResize = startResizer({ stage: props.legacy === true ? STAGE_LEGACY : STAGE_PLAYER, canvas: content }, (info) => {
      setResizeOnDocumentRoot(info);
      props.onModuleResize?.(info);
    });
    const fonts = documentFonts();
    const loading = props.fontFamilies === undefined ? fonts.loadAllFonts() : fonts.loadFontsFirst(props.fontFamilies);
    void loading.then(() => setFontsLoaded(true));
    return cancelResize;
  });

  const root = hostAttrs("ModulePageIframe", `${bg["bgBlue"]} ${styles["host"]}`, () => props.host);
  return (
    <span {...root} data-legacy={props.legacy === true ? "" : undefined}>
      <main class={[styles["main"], { [styles["hidden"] ?? ""]: !fontsLoaded() }]}>
        <div class={styles["outer"]}>
          <div ref={content} class={styles["content"]} data-testid="player.stage">
            {props.main}
          </div>
        </div>
      </main>
      {/* Legacy behavior: elements/src/core/module-page/iframe.ts:23-29, 62-64 (PB-T070-play-iframe-overlay): the overlay
          stays visible while the fonts load, because its display rule wins over the hidden class (an id against a
          class). */}
      <div class={styles["overlay"]}>{props.overlay}</div>
    </span>
  );
}
