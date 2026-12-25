// The footer of an edit step: the Continue button at the right.
//
// Owns: elements/src/module/_common/edit/footer.ts. Consumers: regular.tsx.
// Legacy behavior: elements/src/module/_common/edit/footer.ts:16-22 (PB-T070-shell-footer-no-slot): the element has no slot for the kind's footer, so that content
// exists and is never shown.
// Cases: entry.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../../ui/host";
import styles from "./module-footer.module.css";

export interface ModuleFooterProps {
  readonly btn?: JSX.Element;
  /** The kind's footer, not shown. */
  readonly children?: JSX.Element;
  readonly host?: HostProps | undefined;
}

export function ModuleFooter(props: ModuleFooterProps): JSX.Element {
  const root = hostAttrs("ModuleFooter", styles["host"], () => props.host);
  return (
    <span {...root}>
      <span class={styles["unslotted"]}>{props.children}</span>
      <div>{props.btn}</div>
    </span>
  );
}
