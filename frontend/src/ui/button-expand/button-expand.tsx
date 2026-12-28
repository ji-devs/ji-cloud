// The expand all / collapse all toggle of a tree (elements/src/core/buttons/expand.ts). Consumers: the admin categories
// page and the categories of an image. Cases: trees.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import { ImgUi } from "../img-ui/img-ui";
import styles from "./button-expand.module.css";

export interface ButtonExpandProps {
  /** Whether every row it is for is open. */
  expanded: boolean;
  onToggle?: ((detail: { value: boolean }) => void) | undefined;
  host?: HostProps | undefined;
}

export function ButtonExpand(props: ButtonExpandProps): JSX.Element {
  const root = hostAttrs("ButtonExpand", styles["host"], () => props.host);
  const toggle = (): void => {
    props.onToggle?.({ value: !props.expanded });
  };
  return (
    <span {...root}>
      <ImgUi path={props.expanded ? "core/buttons/collapse-all.svg" : "core/buttons/expand-all.svg"} host={{ onClick: toggle }} />
    </span>
  );
}
