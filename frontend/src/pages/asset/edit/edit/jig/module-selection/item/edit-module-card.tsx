// A card of the module picker: the kind's picture, its name and badges; a click shakes it and says "Drag me"
// (elements/src/entry/asset/edit/selection/card.ts). Consumer: module-selection-item.tsx.
import type { JSX } from "@solidjs/web";
import { createSignal } from "solid-js";
import { hostAttrs, type HostProps } from "../../../../../../../ui/host";
import { ImgUi } from "../../../../../../../ui/img-ui/img-ui";
import { moduleKindText, STR_MODULE_DISPLAY_NAME } from "../../../../../../../ui/module-kind/module-kind";
import styles from "./edit-module-card.module.css";

/** elements/src/entry/asset/edit/selection/card.ts:8. */
export const SHAKE_TIME = 1000;
const STR_DRAG_ME = "Drag me";

export interface EditModuleCardProps {
  /** The kind's id string; default "memory". */
  readonly module?: string | undefined;
  readonly stationery?: JSX.Element;
  readonly extraLeft?: JSX.Element;
  readonly extraRight?: JSX.Element;
  readonly host?: HostProps | undefined;
}

export function EditModuleCard(props: EditModuleCardProps): JSX.Element {
  const [overlayShown, setOverlayShown] = createSignal(false);
  const module = () => props.module ?? "memory";
  // A second click does not restart the time: the first timer hides the overlay.
  const showOverlay = (): void => {
    setOverlayShown(true);
    setTimeout(() => setOverlayShown(false), SHAKE_TIME);
  };
  const root = hostAttrs("EditModuleCard", styles["host"], () => props.host);
  return (
    <span
      {...root}
      data-module={module()}
      data-overlayshown={overlayShown() ? "" : undefined}
    >
      <section class={styles["section"]} onClick={showOverlay}>
        <div class={styles["top"]}>{props.stationery}</div>
        <div class={styles["bottom"]}>
          {props.extraLeft}
          {moduleKindText(STR_MODULE_DISPLAY_NAME, module())}
          {props.extraRight}
        </div>
      </section>
      <div class={styles["overlay"]}>
        <p class={styles["overlayText"]}>{STR_DRAG_ME}</p>
        <ImgUi path="entry/jig/arrow-drag-me.svg" />
      </div>
    </span>
  );
}
