// A titled grid of colours in the colour picker.
//
// Owns: elements/src/module/_common/edit/widgets/color-select/color-select-section.ts.
// Consumers: ./color-select.tsx.
// Cases: color-select.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import styles from "./color-select-section.module.css";

export interface ColorSelectSectionProps {
  label: string;
  /** The items. */
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function ColorSelectSection(props: ColorSelectSectionProps): JSX.Element {
  const root = hostAttrs("ColorSelectSection", styles["host"], () => props.host);
  return (
    <span {...root} data-testid="colorSelect.section" data-label={props.label}>
      <h4 class={styles["label"]}>{props.label}</h4>
      <div class={styles["items"]}>{props.children}</div>
    </span>
  );
}
