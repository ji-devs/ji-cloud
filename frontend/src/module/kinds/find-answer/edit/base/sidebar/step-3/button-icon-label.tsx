// An icon and a blue label beside it that act as one button; the caller listens for the click on the host.
//
// Owns: elements/src/core/buttons/icon-label.ts, as far as its one caller uses it: no size, link, own images or dark label.
// Consumers: ./step-3.tsx. Cases: step-3.test.tsx.
import type { JSX } from "@solidjs/web";
import { createMutable } from "../../../../../../../lib/mutable";
import { ButtonIcon, type IconKind } from "../../../../../../../ui/button-icon/button-icon";
import { hostAttrs, type HostProps } from "../../../../../../../ui/host";
import styles from "./button-icon-label.module.css";

export interface ButtonIconLabelProps {
  readonly icon: IconKind;
  readonly label: string;
  readonly host?: HostProps | undefined;
}

export function ButtonIconLabel(props: ButtonIconLabelProps): JSX.Element {
  const root = hostAttrs("ButtonIconLabel", styles["host"], () => props.host);
  const hover = createMutable(false);
  return (
    <span {...root} onMouseEnter={() => hover.setNeq(true)} onMouseLeave={() => hover.setNeq(false)}>
      <ButtonIcon icon={props.icon} hover={hover.signal()} disableHover />
      <div class={styles["label"]}>{props.label}</div>
    </span>
  );
}
