// The veil over a module that prepares itself before it can start.
//
// Owns: elements/src/module/_common/play/preload.ts. Consumers: entry.tsx, in the Preload phase.
// Cases: entry.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import styles from "./overlay.module.css";

const STR_PLEASE_WAIT = "Please wait...";

export function ModulePreload(props: { readonly host?: HostProps }): JSX.Element {
  const root = hostAttrs("ModulePreload", `${styles["host"]} ${styles["preload"]}`, () => props.host);
  return (
    <span {...root}>
      <div>{STR_PLEASE_WAIT}</div>
    </span>
  );
}
