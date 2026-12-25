// The in-place text editor of a card (elements/src/core/inputs/primitives/textarea-content.ts): a <textarea> as tall
// as its text, cut where it outgrows the card. Consumer: the cards editor.
//
// The text the user types stays in the <textarea>; `value` is written into it only when it changes. disableFixedClickArea and
// clickMode are accepted and unused, as on the element.
//
// Legacy behavior: every blur reports a change, also without an edit (textarea-content.ts:126-136, PB-Q-memory-08).
import type { JSX } from "@solidjs/web";
import { routedEffect, routedMemo, routedOnSettled } from "../../lib/routed";
import { DIR_AUTO } from "../direction";
import { elementProperty } from "../element-property";
import { hostAttrs, type HostProps } from "../host";
import styles from "./input-textarea-content.module.css";

export type ClickMode = "single" | "double" | "none";

export interface InputTextareaContentProps {
  value?: string | undefined;
  /** Set to true: the text gets the focus. */
  editing?: boolean | undefined;
  disableFixedClickArea?: boolean | undefined;
  /** With constrainHeight: typed text that makes the field this wide or this tall is cut from the end. 0: no limit. */
  constrainWidth?: number | undefined;
  constrainHeight?: number | undefined;
  clickMode?: ClickMode | undefined;
  /** CSS font size. */
  fontSize?: string | undefined;
  onInput?: ((detail: { value: string }) => void) | undefined;
  onChange?: ((detail: { value: string }) => void) | undefined;
  /** The text got or lost the focus. */
  onToggle?: ((detail: { value: boolean }) => void) | undefined;
  /** data-testid of the <textarea>. */
  testId?: string | undefined;
  host?: HostProps | undefined;
}

export function InputTextareaContent(props: InputTextareaContentProps): JSX.Element {
  const root = hostAttrs("InputTextareaContent", styles["host"], () => props.host);
  const editing = elementProperty(() => props.editing ?? false);
  let textarea: HTMLTextAreaElement | undefined;
  let measureLine: HTMLElement | undefined;

  const value = routedMemo(() => props.value ?? "");
  // Not a `value=` binding: Solid writes that again whenever another attribute of the template changes.
  routedEffect(() => value(), (text) => { if (textarea !== undefined) textarea.value = text; }, { defer: true });
  const attach = (element: HTMLTextAreaElement): void => {
    textarea = element;
    element.value = props.value ?? "";
  };

  /** Fits the height to the text and returns the measured size. */
  const resize = (field: HTMLTextAreaElement): { width: number; height: number } => {
    field.style.height = "0px";
    field.style.height = `${field.scrollHeight}px`;
    const { width, height } = field.getBoundingClientRect();
    // The empty line after a last line break has no height of its own in the measure.
    const emptyLine = /[\n\r]$/.test(field.value) ? (measureLine?.getBoundingClientRect().height ?? 0) : 0;
    return { width, height: height + emptyLine };
  };
  const toggleEditing = (next: boolean): void => {
    editing.setNeq(next);
    props.onToggle?.({ value: next });
  };
  const onInput = (event: { readonly currentTarget: HTMLTextAreaElement }): void => {
    const field = event.currentTarget;
    const maxWidth = props.constrainWidth ?? 0;
    const maxHeight = props.constrainHeight ?? 0;
    let size = resize(field);
    if (maxWidth !== 0 && maxHeight !== 0) {
      while (size.width >= maxWidth || size.height >= maxHeight) {
        field.value = field.value.substring(0, field.value.length - 1);
        size = resize(field);
      }
    }
    props.onInput?.({ value: field.value });
  };
  const onBlur = (event: { readonly currentTarget: HTMLTextAreaElement; readonly relatedTarget: EventTarget | null }): void => {
    const target = event.relatedTarget;
    const keyboard = target instanceof Element ? target.closest('[data-component="HebrewKeyboard"], [data-component="HebrewButtons"]') : null;
    // The keyboard gives the focus back itself; its buttons do not.
    if (keyboard?.getAttribute("data-component") === "HebrewButtons") {
      textarea?.focus();
      return;
    }
    props.onChange?.({ value: event.currentTarget.value });
    toggleEditing(false);
  };

  routedOnSettled(() => {
    if (textarea === undefined) return;
    resize(textarea);
    if (editing.get()) textarea.focus();
  });
  const isEditing = routedMemo(() => editing.signal());
  routedEffect(() => isEditing(), (now) => { if (now) textarea?.focus(); }, { defer: true });

  const style = (): JSX.CSSProperties => ({ "font-size": props.fontSize ?? "16px" });
  return (
    <span {...root}>
      {/* The white space at the edges of the old template (elements/src/core/inputs/primitives/textarea-content.ts:173-184). */}
      {" "}
      <textarea
        data-shadow
        ref={attach}
        class={styles["textarea"]}
        dir={DIR_AUTO}
        form=""
        style={style()}
        onInput={onInput}
        onBlur={onBlur}
        onFocus={() => toggleEditing(true)}
        data-testid={props.testId}
      />
      <span ref={(element) => { measureLine = element; }} class={styles["measure"]} style={style()}>&nbsp;</span>
      {" "}
    </span>
  );
}
