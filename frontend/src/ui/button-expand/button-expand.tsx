// The expand all / collapse all toggle of a tree (elements/src/core/buttons/expand.ts). Consumers: the admin categories
// page. Cases: trees.test.tsx.
//
// Legacy behavior: the button keeps its own state: rows opened or closed one by one do not change its picture
// (expand.ts:16-29, PB-Q-admin-media-19).
import type { JSX } from "@solidjs/web";
import { elementProperty } from "../element-property";
import { hostAttrs, type HostProps } from "../host";
import { ImgUi } from "../img-ui/img-ui";
import styles from "./button-expand.module.css";

export interface ButtonExpandProps {
  expanded?: boolean | undefined;
  onToggle?: ((detail: { value: boolean }) => void) | undefined;
  host?: HostProps | undefined;
}

export function ButtonExpand(props: ButtonExpandProps): JSX.Element {
  const root = hostAttrs("ButtonExpand", styles["host"], () => props.host);
  const expanded = elementProperty(() => props.expanded ?? false);
  const toggle = (): void => {
    const value = !expanded.get();
    expanded.setNeq(value);
    props.onToggle?.({ value });
  };
  return (
    <span {...root}>
      <ImgUi path={expanded.signal() ? "core/buttons/expand-all.svg" : "core/buttons/collapse-all.svg"} host={{ onClick: toggle }} />
    </span>
  );
}
