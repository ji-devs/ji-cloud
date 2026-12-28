// The labelled dropdown of forms and settings (elements/src/core/inputs/composed/select/select.ts). Consumers:
// publish, registration, module sidebars, admin.
//
// Legacy behavior: the list's width is this element's clientWidth at the last render, so it does not follow a later
// resize until something renders again (select.ts:100-104, PB-Q-_shared-chrome-62).
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { createMutable } from "../../lib/mutable";
import { routedEffect, routedOnSettled } from "../../lib/routed";
import { BaseSelect } from "../base-select/base-select";
import { elementProperty } from "../element-property";
import { hostAttrs, type HostProps } from "../host";
import { ImgUi } from "../img-ui/img-ui";
import { InputWrapper } from "../input-wrapper/input-wrapper";
import styles from "./input-select.module.css";

/** An empty line keeps the height of a select without a value and a placeholder. */
const NO_BREAK_SPACE = "\u00a0";

export interface InputSelectProps {
  label?: string | undefined;
  error?: boolean | undefined;
  hint?: string | undefined;
  /** A small grey tag shown on the right of the label. Empty: none. */
  tag?: string | undefined;
  /** The text shown as the chosen value. */
  value?: string | undefined;
  placeholder?: string | undefined;
  open?: boolean | undefined;
  multiple?: boolean | undefined;
  /** InputSelectOption elements. */
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function InputSelect(props: InputSelectProps): JSX.Element {
  const root = hostAttrs("InputSelect", styles["host"], () => props.host);
  const open = elementProperty(() => props.open ?? false);
  const width = createMutable(0);
  let host: HTMLElement | undefined;
  const measure = (): void => width.setNeq(host?.clientWidth ?? 0);
  routedOnSettled(measure);
  // Measured with each render: whatever the element renders from is read here, but for the open state.
  routedEffect(
    () => [props.label, props.error, props.hint, props.tag, props.value, props.placeholder, props.multiple],
    measure,
    { defer: true },
  );
  return (
    <span {...root} ref={(element) => { host = element; }} data-open={open.signal()}>
      <BaseSelect
        open={open.signal()}
        multiple={props.multiple}
        onOpenChange={(detail) => {
          // Before the change: Lit renders, and so measures, before it sets the attribute that makes the field of an open
          // select wider (select.ts:81-82, 100-104).
          measure();
          open.setNeq(detail.open);
        }}
        anchoredOverlayClass={styles["anchoredOverlay"]}
        overlayClass={styles["overlay"]}
        overlayStyle={{ width: `${width.signal()}px` }}
        host={{ class: styles["baseSelect"] }}
        anchor={
          <InputWrapper
            label={props.label}
            hint={props.hint}
            tag={props.tag}
            error={props.error}
            host={{ class: styles["wrapper"], "data-slot": "anchor", "data-focus-within": open.signal() }}
            icon={<ImgUi path="core/_common/chevron-down-blue.svg" host={{ class: styles["icon"], "data-slot": "icon" }} />}
          >
            <div class={styles["labelPlaceholder"]}>
              <Show when={(props.value ?? "") !== ""} fallback={<span class={styles["placeholder"]}>{props.placeholder || NO_BREAK_SPACE}</span>}>
                <span class={styles["value"]}>{props.value}</span>
              </Show>
            </div>
          </InputWrapper>
        }
      >
        {props.children}
      </BaseSelect>
    </span>
  );
}
