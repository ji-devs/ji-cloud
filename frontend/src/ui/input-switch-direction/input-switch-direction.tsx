// The JIG's text direction switch (elements/src/core/inputs/composed/switch-direction.ts). Consumers: JIG, playlist
// and course settings.
import type { JSX } from "@solidjs/web";
import { elementProperty } from "../element-property";
import { FaIcon } from "../fa-icon/fa-icon";
import { hostAttrs, type HostProps } from "../host";
import styles from "./input-switch-direction.module.css";

export type SwitchDirection = "ltr" | "rtl";

const STR_JIG_DIRECTION = "JIG direction:";
const STR_DIRECTION_LABEL: Readonly<Record<SwitchDirection, string>> = {
  ltr: "Left to right",
  rtl: "Right to left",
};

export interface InputSwitchDirectionProps {
  direction?: SwitchDirection | undefined;
  disabled?: boolean | undefined;
  onDirection?: ((detail: { direction: SwitchDirection }) => void) | undefined;
  host?: HostProps | undefined;
}

export function InputSwitchDirection(props: InputSwitchDirectionProps): JSX.Element {
  const root = hostAttrs("InputSwitchDirection", styles["host"], () => props.host);
  const current = elementProperty<SwitchDirection>(() => props.direction ?? "ltr");
  const toggle = (): void => {
    const direction = current.get() === "ltr" ? "rtl" : "ltr";
    current.setNeq(direction);
    props.onDirection?.({ direction });
  };
  return (
    <span {...root} data-direction={current.signal()} data-disabled={props.disabled ?? false}>
      <div class={styles["main"]} onClick={toggle}>
        <div class={styles["pointers"]}>
          <span class={styles["rightPointer"]}>
            <FaIcon icon="fa-solid fa-arrow-right" host={{ class: styles["icon"] }} />
          </span>
          <span class={styles["leftPointer"]}>
            <FaIcon icon="fa-solid fa-arrow-left" host={{ class: styles["icon"] }} />
          </span>
        </div>
        <label class={styles["label"]}>
          {STR_JIG_DIRECTION} <strong>{STR_DIRECTION_LABEL[current.signal()]}</strong>
        </label>
      </div>
    </span>
  );
}
