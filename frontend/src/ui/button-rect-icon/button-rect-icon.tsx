// A filled ButtonRect with an image before or after its text (elements/src/core/buttons/rectangle-icon.ts).
// Consumers: login, home, publish.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { onCapture } from "../../lib/listen";
import { ButtonRect, type ButtonRectColor, type ButtonRectSize } from "../button-rect/button-rect";
import { hostAttrs, type HostProps } from "../host";
import { ImgUi } from "../img-ui/img-ui";
import styles from "./button-rect-icon.module.css";

export type IconAfter = "arrow" | "done";
export type IconBefore = "magnifier" | "share" | "create" | "play" | "plus";

export interface ButtonRectIconProps {
  size?: ButtonRectSize | undefined;
  color?: ButtonRectColor | undefined;
  disabled?: boolean | undefined;
  submit?: boolean | undefined;
  href?: string | undefined;
  target?: string | undefined;
  iconBefore?: IconBefore | undefined;
  iconBeforePath?: string | undefined;
  iconAfter?: IconAfter | undefined;
  iconAfterPath?: string | undefined;
  /** data-testid of the <button> or <a>. */
  testId?: string | undefined;
  children?: JSX.Element;
  host?: HostProps | undefined;
}

function beforePath(icon: IconBefore | undefined, color: ButtonRectColor): string {
  switch (icon) {
    case "magnifier":
      return "core/buttons/rect/magnifier.svg";
    case "share":
      return `core/buttons/rect/share-${color}.svg`;
    case "create":
      return `core/buttons/rect/plus-${color}.svg`;
    case "play":
      return `core/buttons/rect/play-${color}.svg`;
    case "plus":
      return color === "blue" ? "core/inputs/plus-white.svg" : "";
    case undefined:
      return "";
  }
}

function afterPath(icon: IconAfter | undefined, disabled: boolean): string {
  switch (icon) {
    case "arrow":
      return disabled ? "core/buttons/rect/arrow-right-white.svg" : "core/buttons/rect/arrow-right-yellow.svg";
    case "done":
      return "core/buttons/rect/done-check.svg";
    case undefined:
      return "";
  }
}

export function ButtonRectIcon(props: ButtonRectIconProps): JSX.Element {
  const root = hostAttrs("ButtonRectIcon", styles["host"], () => props.host);
  const color = (): ButtonRectColor => props.color ?? "red";
  // An empty path counts as none (rectangle-icon.ts:75-103).
  const before = (): string => props.iconBeforePath || beforePath(props.iconBefore, color());
  const after = (): string => props.iconAfterPath || afterPath(props.iconAfter, props.disabled ?? false);
  // As in ButtonRect: bubbling listeners do not see a click while disabled, a capture listener on this root does.
  const stopWhenDisabled = onCapture("click", (event) => { if (props.disabled === true) event.stopPropagation(); }, { passive: false });
  return (
    <span {...root} ref={stopWhenDisabled} data-size={props.size ?? "regular"} data-color={color()}>
      <ButtonRect kind="filled" size={props.size} color={color()} submit={props.submit} disabled={props.disabled} href={props.href} target={props.target} testId={props.testId}>
        <div class={styles["content"]}>
          <Show when={before() !== ""}><ImgUi path={before()} /></Show>
          {props.children}
          <Show when={after() !== ""}><ImgUi path={after()} /></Show>
        </div>
      </ButtonRect>
    </span>
  );
}
