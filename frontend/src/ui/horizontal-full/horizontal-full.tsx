// The vertical line between two buttons of a row (elements/src/core/dividers/horizontal-full.ts). Consumer: the admin
// image page. Cases: trees.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import styles from "./horizontal-full.module.css";

export interface HorizontalFullProps {
  color?: "black" | "blue" | undefined;
  host?: HostProps | undefined;
}

export function HorizontalFull(props: HorizontalFullProps): JSX.Element {
  const root = hostAttrs("HorizontalFull", undefined, () => props.host);
  return (
    <span {...root}>
      <div class={[styles["line"], styles[props.color ?? "black"]]} />
    </span>
  );
}
