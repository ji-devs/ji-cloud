// An icon that acts as a button: a named icon, or three image paths for its regular, hover and active state
// (elements/src/core/buttons/icon.ts). It is not a <button>; the caller listens for the click on the host.
// Consumers: menus, modals, cards.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { elementProperty } from "../element-property";
import { hostAttrs, type HostProps } from "../host";
import { ImgUi } from "../img-ui/img-ui";
import styles from "./button-icon.module.css";

export type IconSize = "x-small" | "small" | "medium";

export type IconKind =
  | "circle-x-blue"
  | "circle-+-blue"
  | "circle-check"
  | "circle-kebab-grey"
  | "circle-kebab-blue"
  | "circle-pencil"
  | "audio"
  | "white-circle-blue-arrow"
  | "audio-stop"
  | "gears"
  | "x";

/** The icons whose file name is not their own name. */
const FILE_NAMES: Readonly<Partial<Record<IconKind, string>>> = {
  "circle-check": "circle-check-green",
  "circle-pencil": "circle-pencil-blue",
  gears: "gears-plus-blue",
};

export interface ButtonIconProps {
  icon?: IconKind | undefined;
  /** Set: the three paths are used instead of `icon`. */
  iconPath?: string | undefined;
  iconHoverPath?: string | undefined;
  iconActivePath?: string | undefined;
  size?: IconSize | undefined;
  hover?: boolean | undefined;
  active?: boolean | undefined;
  disableHover?: boolean | undefined;
  host?: HostProps | undefined;
}

export function ButtonIcon(props: ButtonIconProps): JSX.Element {
  const root = hostAttrs("ButtonIcon", styles["host"], () => props.host);
  const hover = elementProperty(() => props.hover ?? false);
  const watchHover = (element: HTMLElement): void => {
    element.addEventListener("mouseenter", () => { if (props.disableHover !== true) hover.setNeq(true); });
    element.addEventListener("mouseleave", () => { if (props.disableHover !== true) hover.setNeq(false); });
  };

  const active = (): boolean => props.active ?? false;
  const icon = (): IconKind => props.icon ?? "circle-check";
  const knownPath = (suffix: string): string => `core/buttons/icon/${FILE_NAMES[icon()] ?? icon()}${suffix}.svg`;
  // Only "audio" has a hover file, and no named icon has an active one (icon.ts:27-31).
  const hasHoverFile = (): boolean => icon() === "audio";
  const image = (path: () => string | undefined, visible: () => boolean): JSX.Element => (
    <ImgUi path={path()} host={{ class: [styles["image"], { [styles["visible"] ?? ""]: visible() }] }} />
  );
  const knownImages = (): JSX.Element => (
    <>
      {image(() => knownPath(""), () => !(hasHoverFile() && hover.signal()))}
      <Show when={hasHoverFile()}>{image(() => knownPath("-hover"), () => hover.signal())}</Show>
    </>
  );

  return (
    <span {...root} ref={watchHover} data-size={props.size} data-hover={hover.signal()} data-active={active()}>
      {/* The white space at the edges of the old template (elements/src/core/buttons/icon.ts:171,219). */}
      {" "}
      <Show
        when={(props.iconPath ?? "") !== ""}
        fallback={
          <Show when={icon() === "x"} fallback={knownImages()}>
            {/* The wrapper takes pointer events where the "x" is smaller than the button. */}
            <div class={styles["wrapper"]}>{knownImages()}</div>
          </Show>
        }
      >
        {image(() => props.iconPath, () => !active() && !hover.signal())}
        <Show when={(props.iconHoverPath ?? "") !== ""}>{image(() => props.iconHoverPath, () => hover.signal() && !active())}</Show>
        <Show when={(props.iconActivePath ?? "") !== ""}>{image(() => props.iconActivePath, () => active())}</Show>
      </Show>
      {" "}
    </span>
  );
}
