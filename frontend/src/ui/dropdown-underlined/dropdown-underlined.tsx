// A select drawn as a line of text with a list below it (elements/src/core/inputs/composed/dropdown-underlined.ts); the
// caller sets the CSS variable --width. Consumer: the admin image search. Cases: dropdown-underlined.test.tsx.
//
// Legacy behavior: a click elsewhere does not close it and the keyboard cannot reach it; the caller closes it through
// the handle (dropdown-underlined.ts:63-80, PB-Q-admin-media-58). `maxChildrenHeight` was read by nothing and is not a prop.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { elementProperty } from "../element-property";
import { hostAttrs, type HostProps } from "../host";
import { ImgUi } from "../img-ui/img-ui";
import styles from "./dropdown-underlined.module.css";

export interface DropdownUnderlinedHandle {
  setOpen(open: boolean): void;
}

export interface DropdownUnderlinedProps {
  value?: string | undefined;
  /** Shown while value is empty. */
  placeholder?: string | undefined;
  open?: boolean | undefined;
  handle?: ((api: DropdownUnderlinedHandle) => void) | undefined;
  /** The options. They exist also while hidden. */
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function DropdownUnderlined(props: DropdownUnderlinedProps): JSX.Element {
  const root = hostAttrs("DropdownUnderlined", styles["host"], () => props.host);
  const open = elementProperty(() => props.open ?? false);
  props.handle?.({ setOpen: (value) => open.setNeq(value) });
  const isOpen = (): Record<string, boolean> => ({ [styles["open"] ?? ""]: open.signal() });
  return (
    <span {...root}>
      <section class={styles["selected"]} onClick={() => open.setNeq(!open.get())}>
        <Show when={(props.value ?? "") !== ""} fallback={<div>{props.placeholder ?? ""}</div>}>
          <div>{props.value}</div>
        </Show>
        <ImgUi path="core/_common/chevron-right-grey.svg" host={{ class: [styles["arrow"], isOpen()] }} />
      </section>
      <section class={[styles["options"], isOpen()]}>{props.children}</section>
    </span>
  );
}
