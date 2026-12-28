// A tooltip with a title, a text and actions, which can close itself.
//
// Owns: elements/src/core/overlays/tooltip/info.ts. Consumers: ui/jigzi-help, the module picker, the editor preview,
// the module settings, the asset player's module assist. Cases: overlay-tooltip-info.test.tsx.
import type { JSX } from "@solidjs/web";
import { createSignal, Show } from "solid-js";
import { DIR_AUTO } from "../direction";
import { FaIcon } from "../fa-icon/fa-icon";
import { hostAttrs, type HostProps } from "../host";
import type { TooltipColor } from "../tooltip-container/tooltip-container";
import { closeOnOutsideMouseDown, TooltipFrame, type TooltipPlacement } from "../tooltip-container/tooltip-frame";
import styles from "./overlay-tooltip-info.module.css";

export interface OverlayTooltipInfoProps extends TooltipPlacement {
  title?: string | undefined;
  /** User text or a help text; empty shows bodySlot instead. */
  body?: string | undefined;
  /** The slot "body": shown when `body` is empty. */
  bodySlot?: JSX.Element;
  /** The slot "actions": each root carries data-slot="actions". */
  actions?: JSX.Element;
  /** Shows the X, which closes the tooltip for good: only a new instance shows again. */
  closeable?: boolean | undefined;
  /** Default "blue". */
  color?: TooltipColor | undefined;
  /** Default "regular". */
  size?: "regular" | "large" | undefined;
  removeMargins?: boolean | undefined;
  centeredContent?: boolean | undefined;
  /** The X, and every mousedown outside the bubble. */
  onClose?: (() => void) | undefined;
  host?: HostProps | undefined;
}

export function OverlayTooltipInfo(props: OverlayTooltipInfoProps): JSX.Element {
  let tooltip: HTMLElement | undefined;
  const [selfClosed, setSelfClosed] = createSignal(false);
  const close = () => props.onClose?.();
  closeOnOutsideMouseDown(() => tooltip, close);
  const title = () => props.title ?? "";
  const body = () => props.body ?? "";
  const host = hostAttrs("OverlayTooltipInfo", styles["host"], () => props.host);
  return (
    <span
      {...host}
      data-testid="overlay.tooltipInfo"
      data-color={props.color ?? "blue"}
      data-size={props.size ?? "regular"}
      data-removemargins={props.removeMargins === true ? "" : undefined}
      data-centeredcontent={props.centeredContent === true ? "" : undefined}
    >
      <Show when={!selfClosed()}>
        <TooltipFrame placement={props} color={props.color ?? "blue"} tooltipRef={(element) => (tooltip = element)} overlayHost={{ class: styles["overlay"] }}>
          <section class={styles["content"]}>
            <Show when={props.closeable === true}>
              <button
                form=""
                class={styles["closeButton"]}
                onClick={() => {
                  close();
                  setSelfClosed(true);
                }}
              >
                <FaIcon icon="fa-light fa-xmark" />
              </button>
            </Show>
            <Show when={title() !== ""}>
              <div class={styles["title"]}>{title()}</div>
            </Show>
            <Show when={body() !== ""} fallback={<section class={styles["body"]}>{props.bodySlot}</section>}>
              <section dir={DIR_AUTO} class={styles["body"]}>
                {body()}
              </section>
            </Show>
            <div class={styles["actions"]}>{props.actions}</div>
          </section>
        </TooltipFrame>
      </Show>
    </span>
  );
}
