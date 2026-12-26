// A card with a question and one or two buttons over a blurred layer.
//
// Owns: elements/src/core/modals/confirm.ts. Consumers: the gallery, the asset editor's sidebar, the module editors, the
// user settings, the admin pages. Cases: modal-confirm.test.tsx.
import type { JSX } from "@solidjs/web";
import { children, Show } from "solid-js";
import { ButtonIcon } from "../button-icon/button-icon";
import { ButtonRect } from "../button-rect/button-rect";
import { onEscape } from "../escape";
import { hostAttrs, type HostProps } from "../host";
import { ImgUi } from "../img-ui/img-ui";
import { holdFocus, pressWithKey } from "../keyboard";
import styles from "./modal-confirm.module.css";

const STR_CLOSE = "Close";
const STR_DEFAULT_CANCEL_TEXT = "Cancel";
const STR_DEFAULT_CONFIRM_TEXT = "Confirm";

export interface ModalConfirmProps {
  title?: string | undefined;
  /** The text, unless contentSlot gives nodes. */
  content?: string | undefined;
  /** The slot "content". */
  contentSlot?: JSX.Element;
  /** Default true. */
  renderCancel?: boolean | undefined;
  /** Default "Cancel". */
  cancelText?: string | undefined;
  /** An image under ui/ before the text. */
  cancelIcon?: string | undefined;
  /** Default "Confirm". */
  confirmText?: string | undefined;
  confirmIcon?: string | undefined;
  /** Red title and buttons. */
  dangerous?: boolean | undefined;
  /** The cancel button, the X, Escape, and any click on the layer. */
  onCancel?: (() => void) | undefined;
  onConfirm?: (() => void) | undefined;
  /** data-testid of the confirm button. */
  confirmTestId?: string | undefined;
  host?: HostProps | undefined;
}

export function ModalConfirm(props: ModalConfirmProps): JSX.Element {
  const cancel = () => props.onCancel?.();
  const content = children(() => props.contentSlot);
  const hasContentNodes = () => content.toArray().some((node) => node != null && typeof node !== "boolean");
  const dangerous = () => props.dangerous === true;
  const host = hostAttrs("ModalConfirm", styles["host"], () => props.host);
  onEscape(() => true, () => cancel());
  let section: HTMLDivElement | undefined;
  holdFocus(() => section);
  return (
    <span {...host}>
      <div class={styles["overlay"]} onClick={cancel} />
      <div class={styles["section"]} role="alertdialog" aria-modal="true" aria-label={props.title} tabindex={-1} ref={section}>
        <ButtonIcon size="x-small" icon="x" host={{ class: styles["close"], role: "button", "aria-label": STR_CLOSE, tabindex: 0, onClick: cancel, onKeyDown: pressWithKey }} />
        <div class={styles["contents"]}>
          <div class={[styles["title"], dangerous() && styles["warning"]]}>{props.title}</div>
          <div class={styles["divider"]} />
          <div class={styles["content"]}>{hasContentNodes() ? content() : props.content}</div>
          <div class={styles["options"]}>
            <Show when={props.renderCancel ?? true}>
              <div onClick={cancel}>
                <ButtonRect color={dangerous() ? "red" : "blue"} kind={dangerous() ? "outline" : "text"}>
                  <Show when={props.cancelIcon}>{(path) => (
                    <>
                      <ImgUi path={path()} />{" "}
                    </>
                  )}</Show>
                  {props.cancelText ?? STR_DEFAULT_CANCEL_TEXT}
                </ButtonRect>
              </div>
            </Show>
            <div onClick={() => props.onConfirm?.()}>
              <ButtonRect color={dangerous() ? "red" : "blue"} kind="filled" testId={props.confirmTestId}>
                <Show when={props.confirmIcon}>{(path) => (
                    <>
                      <ImgUi path={path()} />{" "}
                    </>
                  )}</Show>
                {props.confirmText ?? STR_DEFAULT_CONFIRM_TEXT}
              </ButtonRect>
            </div>
          </div>
        </div>
      </div>
    </span>
  );
}
