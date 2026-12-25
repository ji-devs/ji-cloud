// A select drawn as a line of text with a list below it (elements/src/core/inputs/composed/dropdown-underlined.ts); the
// caller sets the CSS variable --width and closes it through the handle when an option was chosen. Consumer: the admin
// image search. Cases: dropdown-underlined.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { addWindowListener } from "../../lib/listen";
import { routedEffect, routedMemo } from "../../lib/routed";
import { elementProperty } from "../element-property";
import { onEscape } from "../escape";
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
  let box: HTMLElement | undefined;
  const onGlobalMouseDown = (event: MouseEvent): void => {
    if (box === undefined || !event.composedPath().includes(box)) open.setNeq(false);
  };
  const isListening = routedMemo(() => open.signal());
  routedEffect(() => isListening(), (value) => (value ? addWindowListener("mousedown", onGlobalMouseDown, {}) : undefined));
  onEscape(() => open.get(), () => open.setNeq(false));
  return (
    <span {...root} ref={(element) => { box = element; }}>
      <button data-shadow type="button" class={styles["selected"]} aria-expanded={open.signal() ? "true" : "false"} onClick={() => open.setNeq(!open.get())}>
        <Show when={(props.value ?? "") !== ""} fallback={<div>{props.placeholder ?? ""}</div>}>
          <div>{props.value}</div>
        </Show>
        <ImgUi path="core/_common/chevron-right-grey.svg" host={{ class: [styles["arrow"], isOpen()] }} />
      </button>
      <section class={[styles["options"], isOpen()]}>{props.children}</section>
    </span>
  );
}
