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
const STR_EMPTY_PLAYLIST = "Drag\ncontent\nhere";
const STR_EMPTY_COVER = "Drag\ncover\nhere";

export interface EditSidebarModuleWindowProps {
  /** Default "active". */
  readonly state?: WindowState | undefined;
  /** The kind's id string; "" for an empty spot. */
  readonly activeModuleKind?: string | undefined;
  /** Marked as the place for a drag that is elsewhere on the panel. */
  readonly isDropTarget?: boolean | undefined;
  readonly coverOnly?: boolean | undefined;
  /** Its empty spots take JIGs, not activities. */
  readonly isPlaylist?: boolean | undefined;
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
    // A drop on a filled window is one on the panel.
    accepts: () => state() === "empty",
  });
  return (
    <span
      {...root}
      ref={dropZone}
      data-state={state()}
      data-coveronly={props.coverOnly === true ? "" : undefined}
      data-incomplete={props.incomplete === true ? "" : undefined}
    >
      <div class={[styles["wrapper"], dragOver() || props.isDropTarget === true ? styles["dragOver"] : undefined]}>
        <Switch>
          <Match when={state() === "empty"}>
            <p class={styles["dragHereText"]}>{props.coverOnly === true ? STR_EMPTY_COVER : props.isPlaylist === true ? STR_EMPTY_PLAYLIST : STR_EMPTY}</p>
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
