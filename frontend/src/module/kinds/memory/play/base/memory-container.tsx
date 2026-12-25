// The layout of the Memory player: the background under the sidebar and the board.
//
// Owns: elements/src/module/memory/play/container.ts, without its header slot, which nothing fills.
// Consumers: base.tsx. Cases: base.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../../ui/host";
import styles from "./memory-container.module.css";

export interface MemoryContainerProps {
  readonly bg?: JSX.Element;
  readonly sidebar?: JSX.Element;
  readonly main?: JSX.Element;
  readonly host?: HostProps;
}

export function MemoryContainer(props: MemoryContainerProps): JSX.Element {
  const root = hostAttrs("MemoryContainer", styles["host"], () => props.host);
  return (
    <span {...root}>
      <div class={styles["bg"]}>{props.bg}</div>
      <div class={styles["fg"]}>
        {props.sidebar}
        <div>{props.main}</div>
      </div>
    </span>
  );
}
