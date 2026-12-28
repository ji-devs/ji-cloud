// One line of a menu: icon and label (elements/src/core/menu/menu-line.ts). Consumers: every kebab menu; the caller
// listens for the click on the host.
//
// It has no slot: text a caller gives it is not shown. An icon without a label entry shows no label.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { elementProperty } from "../element-property";
import { hostAttrs, type HostProps } from "../host";
import { ImgUi } from "../img-ui/img-ui";
import { pressWithKey } from "../keyboard";
import styles from "./menu-line.module.css";

const STR_LABEL_LOOKUP = {
  copy: "Copy",
  paste: "Paste",
  delete: "Delete",
  duplicate: "Duplicate",
  edit: "Edit",
  animations: "Animations",
  "jig-info": "JIG info",
  "jig-play": "Play JIG",
  "move-down": "Move Down",
  "move-up": "Move Up",
  print: "Print",
  reuse: "Reuse",
  "move-to-front": "Bring to front",
  "move-forward": "Bring forward",
  "move-backward": "Send backward",
  "move-to-back": "Send to back",
  "flip-horizontal": "Flip right-left",
  "flip-vertical": "Flip up-down",
  "change-background-color": "Change background color",
  "change-background-image": "Change background image",
  "remove-background-image": "Remove background image",
  "remove-overlay": "Remove overlay",
  crop: "Crop (coming soon!)",
  "remove-white": "Remove white",
  "make-background": "Make background",
  play: "Play",
  view: "View",
  "record-sound": "Record sound",
  "upload-sound": "Upload sound",
  "use-content-as": "Use content as",
  "set-jig-theme": "Set JIG theme",
  text: "Edit text",
  share: "Share",
  unlike: "Unlike",
  image: "",
  "": "",
} as const;

export type MenuLineIcon = keyof typeof STR_LABEL_LOOKUP;

export interface MenuLineProps {
  icon?: MenuLineIcon | undefined;
  /** Replaces the icon's label. */
  customLabel?: string | undefined;
  active?: boolean | undefined;
  hover?: boolean | undefined;
  host?: HostProps | undefined;
}

export function MenuLine(props: MenuLineProps): JSX.Element {
  const root = hostAttrs("MenuLine", styles["host"], () => props.host);
  const hover = elementProperty(() => props.hover ?? false);
  const icon = (): MenuLineIcon => props.icon ?? "";
  const isHover = (): boolean => hover.signal() && icon() !== "delete";
  const label = (): string => props.customLabel || STR_LABEL_LOOKUP[icon()];
  const file = (): string => (isHover() || props.active === true ? `${icon()}-hover` : icon());
  return (
    <span {...root} role="menuitem" tabindex={0} onKeyDown={pressWithKey} data-active={props.active ?? false}>
      <section class={styles["section"]} onMouseEnter={() => hover.setNeq(true)} onMouseLeave={() => hover.setNeq(false)}>
        <div class={styles["img"]}>
          <Show when={icon() !== ""}>
            <ImgUi path={`core/menus/${file()}.svg`} />
          </Show>
        </div>
        <div class={[styles["label"], { [styles["hover"] ?? ""]: isHover(), [styles["delete"] ?? ""]: icon() === "delete" }]}>{label()}</div>
      </section>
    </span>
  );
}
