// One row of a tree that opens to its children (elements/src/core/inputs/composed/dropdown-tree.ts). Consumers: the
// admin categories page and the category pickers of the image page. Cases: trees.test.tsx.
//
// The arrow sets the row's own `expanded` until the caller sets it again.
// Legacy behavior: `label` is accepted and shown nowhere, and "expand-all" and "collapse-all" were never dispatched, so
// there is no callback for them (dropdown-tree.ts:73-76, PB-Q-admin-media-20).
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { elementProperty } from "../element-property";
import { hostAttrs, type HostProps } from "../host";
import { ImgUi } from "../img-ui/img-ui";
import styles from "./dropdown-tree.module.css";

export type TreeContainerMode = "multi-color" | "none";

export interface DropdownTreeProps {
  expanded?: boolean | undefined;
  /** Shows the arrow. */
  hasChildren?: boolean | undefined;
  /** A row below another one: a line to its parent, no frame. */
  isChild?: boolean | undefined;
  /** "none": no frame. Default "multi-color". */
  containerMode?: TreeContainerMode | undefined;
  /** The row itself. */
  content?: JSX.Element;
  /** The rows below. They exist also while hidden. */
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function DropdownTree(props: DropdownTreeProps): JSX.Element {
  const root = hostAttrs("DropdownTree", undefined, () => props.host);
  const expanded = elementProperty(() => props.expanded ?? false);
  const toggle = (): void => expanded.setNeq(!expanded.get());
  const isChild = (): boolean => props.isChild === true;
  const frame = (): (string | undefined)[] =>
    (props.containerMode ?? "multi-color") === "multi-color" && !isChild() ? [styles["container"], expanded.signal() ? styles["expanded"] : styles["closed"]] : [];
  return (
    <span {...root}>
      <div class={frame()}>
        <div class={styles["contentLine"]}>
          <Show when={isChild()}>
            <div class={styles["marker"]} />
          </Show>
          <div class={[styles["contentLine"], { [styles["markerOffset"] ?? ""]: isChild() }]}>
            <Show when={props.hasChildren === true}>
              <Show
                when={expanded.signal()}
                fallback={
                  <div class={[styles["arrow"], styles["arrowContainer"]]} onClick={toggle}>
                    <ImgUi path="core/_common/chevron-right-grey.svg" />
                  </div>
                }
              >
                <ImgUi path="core/inputs/chevron-circle-down-green.svg" host={{ class: styles["arrow"], onClick: toggle }} />
              </Show>
            </Show>
            {props.content}
          </div>
        </div>
        <div class={[expanded.signal() ? styles["childrenVisible"] : styles["childrenHidden"], isChild() ? styles["indentChild"] : styles["indentRoot"]]}>{props.children}</div>
      </div>
    </span>
  );
}
