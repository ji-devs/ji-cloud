// A sidebar step with nothing to edit: a picture, a text and optionally a button to clear the content.
//
// Owns: elements/src/module/_common/edit/sidebar-empty.ts. The offset of the picture is read once.
// Consumers: the sidebars of the groups and kinds. Cases: components.test.tsx.
import type { JSX } from "@solidjs/web";
import { children, Show, untrack } from "solid-js";
import { routedOnSettled } from "../../../../lib/routed";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import { ImgUi } from "../../../../ui/img-ui/img-ui";
import styles from "./sidebar-empty.module.css";

export interface SidebarEmptyProps {
  /** Shown when there are no children. */
  readonly label?: string | undefined;
  readonly imagePath?: string | undefined;
  /** Pixels to the right. Default 0. */
  readonly imageOffset?: number | undefined;
  /** The slot "clear": the root carries data-slot="clear". */
  readonly clear?: JSX.Element;
  readonly children?: JSX.Element;
  readonly host?: HostProps | undefined;
}

export function SidebarEmpty(props: SidebarEmptyProps): JSX.Element {
  let root!: HTMLSpanElement;
  const offset = untrack(() => props.imageOffset ?? 0);
  routedOnSettled(() => root.style.setProperty("--image-offset", `${offset}px`));
  const rootAttrs = hostAttrs("SidebarEmpty", styles["host"], () => props.host);
  // The label is the fallback of the slot.
  const content = children(() => props.children);
  return (
    <span {...rootAttrs} ref={root} data-testid="moduleEditor.sidebarEmpty">
      <section class={styles["section"]}>
        <Show when={props.imagePath}>{(path) => <ImgUi path={path()} host={{ class: styles["image"] }} />}</Show>
        <div class={styles["label"]}>
          <Show when={content.toArray().length > 0} fallback={props.label}>
            {content()}
          </Show>
        </div>
      </section>
      <div class={styles["clear"]}>{props.clear}</div>
    </span>
  );
}
