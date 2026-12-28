// The page of a module editor before its content exists (loading, choose a mode) and after the preview: no stage, so
// no resize report. A module player never had the element (its bundle did not define the tag).
//
// Owns: elements/src/core/module-page/grid-plain.ts. Consumers: module/shell/edit/entry/entry.tsx.
// Legacy behavior: elements/src/core/module-page/grid-plain.ts:29-37, 62-64, 98-117 (PB-T070-shell-grid-plain-hidden): the element gave the grid and the overlay a
// "hidden" class until the fonts were ready, but their id rules set `display` with more specificity, so the page is
// visible from the start. The class is left out here.
// Cases: module-page.test.tsx.
import type { JSX } from "@solidjs/web";
import { routedOnSettled } from "../../lib/routed";
import { documentFonts } from "../../lib/themes";
import { hostAttrs, type HostProps } from "../host";
import bg from "../styles/bg-blue.module.css";
import styles from "./module-page-grid-plain.module.css";

export interface ModulePageGridPlainProps {
  /** The fonts to load; all of them when absent. */
  readonly fontFamilies?: readonly string[] | undefined;
  readonly sidebar?: JSX.Element;
  readonly header?: JSX.Element;
  readonly main?: JSX.Element;
  readonly footer?: JSX.Element;
  readonly overlay?: JSX.Element;
  readonly host?: HostProps | undefined;
}

export function ModulePageGridPlain(props: ModulePageGridPlainProps): JSX.Element {
  routedOnSettled(() => {
    const fonts = documentFonts();
    void (props.fontFamilies === undefined ? fonts.loadAllFonts() : fonts.loadFonts(props.fontFamilies));
  });
  const root = hostAttrs("ModulePageGridPlain", `${bg["bgBlue"]} ${styles["host"]}`, () => props.host);
  return (
    <span {...root}>
      <div class={styles["grid"]}>
        <aside class={styles["aside"]}>{props.sidebar}</aside>
        <header class={styles["header"]}>{props.header}</header>
        <main data-shadow class={styles["main"]}>{props.main}</main>
        <footer class={styles["footer"]}>{props.footer}</footer>
      </div>
      <div class={styles["overlay"]}>{props.overlay}</div>
    </span>
  );
}
