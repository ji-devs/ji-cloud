// The in-place text editor of a card (elements/src/core/inputs/primitives/textarea-content.ts): a <textarea> as tall
// as its text. Text that outgrows the card gets smaller, and is cut where it doesn't fit in the smallest size either.
// Consumer: the cards editor.
//
// The text the user types stays in the <textarea>; `value` is written into it only when it changes. disableFixedClickArea and
// clickMode are accepted and unused, as on the element.
import type { JSX } from "@solidjs/web";
import { resizeInfo } from "../../lib/stage";
import { routedEffect, routedMemo, routedOnSettled } from "../../lib/routed";
import { DIR_AUTO } from "../direction";
import { elementProperty } from "../element-property";
import { hostAttrs, type HostProps } from "../host";
import styles from "./input-textarea-content.module.css";

/** px; the smallest text of a card. */
const MIN_FONT_SIZE = 10;

export type ClickMode = "single" | "double" | "none";

export interface InputTextareaContentProps {
  value?: string | undefined;
  /** Set to true: the text gets the focus. */
  editing?: boolean | undefined;
  /** The text is only shown: it takes no focus and no click. */
  readOnly?: boolean | undefined;
  disableFixedClickArea?: boolean | undefined;
  /** With constrainHeight, px: text that makes the field this wide or this tall gets smaller, then typed text is cut from the end. 0: no limit. */
  constrainWidth?: number | undefined;
  constrainHeight?: number | undefined;
  clickMode?: ClickMode | undefined;
  /** The most characters one can type; a longer text of the caller stays. */
  maxLength?: number | undefined;
  /** The CSS font of the text, which the caller sets around it: a new one is measured again. */
  fontFamily?: string | undefined;
  /** CSS font size, the largest one if the size is limited. */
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
  let measureWords: HTMLElement | undefined;

  const value = routedMemo(() => props.value ?? "");
  // Not a `value=` binding: Solid writes that again whenever another attribute of the template changes.
  routedEffect(() => value(), (text) => {
    if (textarea === undefined || textarea.value === text) return;
    textarea.value = text;
    fit(textarea);
  }, { defer: true });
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
    if (measureLine === undefined || !/[\n\r]$/.test(field.value)) return { width, height };
    measureLine.style.fontSize = field.style.fontSize;
    return { width, height: height + measureLine.getBoundingClientRect().height };
  };
  const textWidth = (): number => (props.constrainWidth ?? 0) - 2;
  const isLimited = (): boolean => (props.constrainWidth ?? 0) !== 0 && (props.constrainHeight ?? 0) !== 0;
  const isFitting = (field: HTMLTextAreaElement): boolean => {
    const size = resize(field);
    return size.width < (props.constrainWidth ?? 0) && size.height < (props.constrainHeight ?? 0);
  };
  /** Gives the text the largest size in which it fits without breaking a word. Returns whether it fits, in the smallest size also with a broken word. */
  const fit = (field: HTMLTextAreaElement): boolean => {
    field.style.fontSize = props.fontSize ?? "16px";
    if (!isLimited()) {
      resize(field);
      return true;
    }
    const hasWholeWords = (): boolean => {
      if (measureWords === undefined) return true;
      measureWords.style.fontSize = field.style.fontSize;
      return measureWords.getBoundingClientRect().width <= textWidth();
    };
    if (measureWords !== undefined) measureWords.textContent = field.value.replace(/\s+/g, "\n");
    let fontSize = Number.parseFloat(getComputedStyle(field).fontSize);
    while (!isFitting(field) || !hasWholeWords()) {
      if (!(fontSize > MIN_FONT_SIZE)) return isFitting(field);
      fontSize = Math.max(MIN_FONT_SIZE, fontSize - 1);
      field.style.fontSize = `${fontSize}px`;
    }
    return true;
  };
  /** Cuts the end that does not fit in the smallest size, which the field has now. */
  const cut = (field: HTMLTextAreaElement): void => {
    const text = field.value;
    let length = 0;
    let tooLong = text.length;
    while (tooLong - length > 1) {
      const middle = Math.floor((length + tooLong) / 2);
      field.value = text.substring(0, middle);
      if (isFitting(field)) length = middle;
      else tooLong = middle;
    }
    field.value = text.substring(0, length);
    fit(field);
  };
  const refit = (): void => {
    if (textarea !== undefined) fit(textarea);
  };
  /** Now, and again when a font that is still loading has come. */
  const refitWithFont = (): void => {
    refit();
    void document.fonts?.ready.then(refit);
  };
  const toggleEditing = (next: boolean): void => {
    editing.setNeq(next);
    props.onToggle?.({ value: next });
  };
  const onInput = (event: { readonly currentTarget: HTMLTextAreaElement }): void => {
    const field = event.currentTarget;
    if (!fit(field)) cut(field);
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
    refitWithFont();
    if (editing.get()) textarea.focus();
  });
  routedEffect(() => props.fontSize, refit, { defer: true });
  // The size of a rem follows the stage.
  routedEffect(() => resizeInfo().scale, refit, { defer: true });
  routedEffect(() => props.fontFamily, refitWithFont, { defer: true });
  const isEditing = routedMemo(() => editing.signal());
  routedEffect(() => isEditing(), (now) => { if (now) textarea?.focus(); }, { defer: true });

  return (
    <span {...root}>
      {/* The white space at the edges of the old template (elements/src/core/inputs/primitives/textarea-content.ts:173-184). */}
      {" "}
      <textarea
        data-shadow
        ref={attach}
        class={styles["textarea"]}
        dir={DIR_AUTO}
        maxlength={props.maxLength}
        readonly={props.readOnly === true}
        tabindex={props.readOnly === true ? -1 : undefined}
        form=""
        style={{ width: isLimited() ? `${textWidth()}px` : undefined, "pointer-events": props.readOnly === true ? "none" : undefined }}
        onInput={onInput}
        onBlur={onBlur}
        onFocus={() => toggleEditing(true)}
        data-testid={props.testId}
      />
      <span ref={(element) => { measureLine = element; }} class={styles["measure"]}>&nbsp;</span>
      <span ref={(element) => { measureWords = element; }} class={styles["measure"]} />
      {" "}
    </span>
  );
}
