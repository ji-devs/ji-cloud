// The rounded text button of every page and editor (elements/src/core/buttons/rectangle.ts): a <button>, or an <a>
// when it has an href. Consumers: all bundles.
//
// The click listener is the caller's, on the host.
// A disabled link has no address, so the keyboard cannot follow it either.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { onCapture } from "../../lib/listen";
import { hostAttrs, type HostProps } from "../host";
import styles from "./button-rect.module.css";

/** "black" has no rule: the page header passes it and the text takes the inherited color (PB-Q-_shared-chrome-68). */
export type ButtonRectColor = "red" | "blue" | "green" | "grey" | "white" | "black";
export type ButtonRectKind = "filled" | "text" | "outline";
/**
 * "small" and "medium" have no rule: the text keeps the size around it, and the button gets no height, padding or rounded
 * corners. Pages of the admin bundle pass them (rectangle.ts:6, 100-128; PB-Q-admin-people-52).
 */
export type ButtonRectSize = "regular" | "large" | "medium" | "small";

export interface ButtonRectHandle {
  /** Focuses the inner control (two Rust callers reached into the shadow root for it). */
  focus(): void;
}

export interface ButtonRectProps {
  size?: ButtonRectSize | undefined;
  color?: ButtonRectColor | undefined;
  kind?: ButtonRectKind | undefined;
  disabled?: boolean | undefined;
  submit?: boolean | undefined;
  /** Defined: an <a>, also when empty. */
  href?: string | undefined;
  target?: string | undefined;
  /** data-testid of the <button> or <a>. */
  testId?: string | undefined;
  handle?: ((api: ButtonRectHandle) => void) | undefined;
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function ButtonRect(props: ButtonRectProps): JSX.Element {
  const root = hostAttrs("ButtonRect", styles["host"], () => props.host);
  let inner: HTMLElement | undefined;
  props.handle?.({ focus: () => inner?.focus() });
  // Stops a click while disabled at the root, in the capture phase: bubbling listeners from here outwards do not run. A
  // capture listener the caller put on the same root (a Rust `.event`) does run (rectangle.ts:150-156).
  const stopWhenDisabled = onCapture("click", (event) => { if (props.disabled === true) event.stopPropagation(); }, { passive: false });
  return (
    <span
      {...root}
      ref={stopWhenDisabled}
      data-size={props.size ?? "regular"}
      data-color={props.color ?? "red"}
      data-kind={props.kind ?? "filled"}
      data-disabled={props.disabled ?? false}
    >
      <Show
        when={props.href === undefined}
        fallback={
          <a ref={(element) => { inner = element; }} class={styles["inner"]} href={props.disabled === true ? undefined : props.href} aria-disabled={props.disabled === true ? "true" : undefined} target={props.target ?? "_top"} data-testid={props.testId}>
            {props.children}
          </a>
        }
      >
        <button
          ref={(element) => { inner = element; }}
          class={styles["inner"]}
          type={props.submit === true ? "submit" : "button"}
          form=""
          disabled={props.disabled ?? false}
          data-testid={props.testId}
        >
          {props.children}
        </button>
      </Show>
    </span>
  );
}
