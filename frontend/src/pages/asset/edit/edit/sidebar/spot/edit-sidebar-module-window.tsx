// The window of a sidebar spot: a place to drop an activity on, the open module's picture, or its thumbnail
// (elements/src/entry/asset/edit/sidebar/module/window.ts). Consumer: sidebar-spot.tsx.
// Cases: edit-sidebar-module-window.test.tsx.
import type { JSX } from "@solidjs/web";
import { createSignal, Match, Switch } from "solid-js";
import { dropZoneRef } from "../../../../../../lib/drag";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import { ImgUi } from "../../../../../../ui/img-ui/img-ui";
import { moduleIconFallback } from "../../../../../../ui/module-kind/module-kind";
import styles from "./edit-sidebar-module-window.module.css";
import type { WindowState } from "./state";

const STR_EMPTY = "Drag\nactivity\nhere";
const STR_EMPTY_COVER = "Drag\ncover\nhere";

export interface EditSidebarModuleWindowProps {
  /** Default "active". */
  readonly state?: WindowState | undefined;
  /** The kind's id string; "" for an empty spot. */
  readonly activeModuleKind?: string | undefined;
  readonly coverOnly?: boolean | undefined;
  readonly incomplete?: boolean | undefined;
  /** Its root carries data-slot="thumbnail". */
  readonly thumbnail?: JSX.Element;
  readonly unit?: JSX.Element;
  /** A drag from the picker ended here, with the string it carries. */
  readonly onDrop?: ((data: string) => void) | undefined;
  readonly host?: HostProps | undefined;
}

export function EditSidebarModuleWindow(props: EditSidebarModuleWindowProps): JSX.Element {
  const [dragOver, setDragOver] = createSignal(false);
  const root = hostAttrs("EditSidebarModuleWindow", styles["host"], () => props.host);
  const state = () => props.state ?? "active";
  const iconPath = () => `entry/jig/modules/large/${props.activeModuleKind ?? "cover"}-hover.svg`;
  const dropZone = dropZoneRef({
    onDragEnter: () => setDragOver(true),
    onDragLeave: () => setDragOver(false),
    onDrop: (data) => {
      setDragOver(false);
      props.onDrop?.(data);
    },
    // Legacy behavior: the drag events did not bubble, and a thumbnail was an element of its own over the window: a
    // drag over it neither marks the window nor drops on it (frontend/apps/crates/utils/src/drag.rs:286-312,
    // PB-Q-asset-edit-10).
    accepts: (hit) => hit.closest('[data-slot="thumbnail"]') === null,
  });
  return (
    <span
      {...root}
      ref={dropZone}
      data-state={state()}
      data-coveronly={props.coverOnly === true ? "" : undefined}
      data-incomplete={props.incomplete === true ? "" : undefined}
    >
      <div class={[styles["wrapper"], dragOver() ? styles["dragOver"] : undefined]}>
        <Switch>
          <Match when={state() === "empty"}>
            <p class={styles["dragHereText"]}>{props.coverOnly === true ? STR_EMPTY_COVER : STR_EMPTY}</p>
          </Match>
          <Match when={state() === "active"}>
            <ImgUi path={iconPath()} fallbackPath={moduleIconFallback(iconPath())} host={{ class: styles["img"] }} />
          </Match>
          <Match when={state() === "thumbnail"}>
            <span class={styles["slotThumbnail"]}>{props.thumbnail}</span>
          </Match>
          <Match when={state() === "unit"}>{props.unit}</Match>
        </Switch>
      </div>
    </span>
  );
}
