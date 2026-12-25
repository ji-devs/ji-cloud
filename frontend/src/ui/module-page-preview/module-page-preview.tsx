// The page of a module editor's preview step: a header, the content centred under it, and an overlay layer.
//
// Owns: elements/src/core/module-page/preview.ts. Consumers: module/shell/edit/entry/entry.tsx.
// It has no stage. Legacy behavior: elements/src/core/module-page/preview.ts:47-70 (PB-Q-base-08, PB-Q-shared-board-113): its owner waits for a first
// resize report, so it reports a stage of size -1, which replaces the page's resize info until the next real report.
// Cases: module-page.test.tsx.
import type { JSX } from "@solidjs/web";
import { routedOnSettled } from "../../lib/routed";
import type { ResizeInfo } from "../../lib/stage";
import { hostAttrs, type HostProps } from "../host";
import bg from "../styles/bg-blue.module.css";
import styles from "./module-page-preview.module.css";

/** The report preview.ts:53-67 sends. */
export const PREVIEW_RESIZE_INFO: ResizeInfo = Object.freeze({
  scale: -1,
  x: -1,
  y: -1,
  width: -1,
  height: -1,
  contentX: -1,
  contentY: -1,
  contentWidth: -1,
  contentHeight: -1,
});

export interface ModulePagePreviewProps {
  readonly header?: JSX.Element;
  readonly main?: JSX.Element;
  readonly overlay?: JSX.Element;
  /** Called once, after mounting, with PREVIEW_RESIZE_INFO. */
  readonly onModuleResize?: ((info: ResizeInfo) => void) | undefined;
  readonly host?: HostProps | undefined;
}

export function ModulePagePreview(props: ModulePagePreviewProps): JSX.Element {
  routedOnSettled(() => {
    props.onModuleResize?.(PREVIEW_RESIZE_INFO);
  });
  const root = hostAttrs("ModulePagePreview", `${bg["bgBlue"]} ${styles["host"]}`, () => props.host);
  return (
    <span {...root} data-testid="moduleEditor.pagePreview">
      <div class={styles["content"]}>
        <header>{props.header}</header>
        <main class={styles["main"]}>{props.main}</main>
      </div>
      <div class={styles["overlay"]}>{props.overlay}</div>
    </span>
  );
}
