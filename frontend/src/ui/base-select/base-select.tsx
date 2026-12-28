// A select without a look: an anchor that opens a list of options, with keyboard operation
// (elements/src/core/inputs/primitives/select/base-select.ts). Consumers: InputSelect and the search bar's select.
//
// The parts anchored-overlay and anchored-overlay_overlay are the props anchoredOverlayClass, overlayClass and
// overlayStyle.
import type { JSX } from "@solidjs/web";
import { AnchoredOverlay } from "../anchored-overlay/anchored-overlay";
import { elementProperty } from "../element-property";
import { hostAttrs, type HostProps } from "../host";
import styles from "./base-select.module.css";
import { createSelectModel, OptionsContext } from "./options";

export interface BaseSelectProps {
  open?: boolean | undefined;
  multiple?: boolean | undefined;
  anchor?: JSX.Element;
  /** The options. */
  children?: JSX.Element;
  anchoredOverlayClass?: string | undefined;
  overlayClass?: string | undefined;
  overlayStyle?: JSX.CSSProperties | undefined;
  onOpenChange?: ((detail: { open: boolean }) => void) | undefined;
  onOptionSelected?: (() => void) | undefined;
  onOptionDeselected?: (() => void) | undefined;
  /** Its onKeyDown would replace the select's own. */
  host?: Omit<HostProps, "onKeyDown"> | undefined;
}

export function BaseSelect(props: BaseSelectProps): JSX.Element {
  const root = hostAttrs("BaseSelect", styles["host"], () => props.host);
  const open = elementProperty(() => props.open ?? false);
  const model = createSelectModel(open, {
    isMultiple: () => props.multiple ?? false,
    onOpenChange: (detail) => props.onOpenChange?.(detail),
    onOptionSelected: () => props.onOptionSelected?.(),
    onOptionDeselected: () => props.onOptionDeselected?.(),
  });
  return (
    <span {...root} role="listbox" tabindex={0} onKeyDown={(event) => {
        if (model.keyDown(event.code)) event.preventDefault();
      }}>
      <OptionsContext value={model}>
        <AnchoredOverlay
          open={open.signal()}
          autoClose={false}
          onClose={() => model.close()}
          positionX="left-in"
          overlayClass={props.overlayClass}
          overlayStyle={props.overlayStyle}
          host={{ class: [styles["anchoredOverlay"], props.anchoredOverlayClass] }}
          anchor={<span class={styles["anchorSlot"]} onClick={() => model.toggleOpen()}>{props.anchor}</span>}
          overlay={props.children}
        />
      </OptionsContext>
    </span>
  );
}
