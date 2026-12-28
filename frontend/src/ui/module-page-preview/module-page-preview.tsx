// The page of a module editor's preview step: a header, the content centred under it, and an overlay layer.
//
// Owns: elements/src/core/module-page/preview.ts. Consumers: module/shell/edit/entry/entry.tsx.
// It has no stage, so it reports no size.
// Cases: module-page.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import bg from "../styles/bg-blue.module.css";
import styles from "./module-page-preview.module.css";

export interface ModulePagePreviewProps {
  readonly header?: JSX.Element;
  readonly main?: JSX.Element;
  readonly overlay?: JSX.Element;
  readonly host?: HostProps | undefined;
}

export function ModulePagePreview(props: ModulePagePreviewProps): JSX.Element {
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
