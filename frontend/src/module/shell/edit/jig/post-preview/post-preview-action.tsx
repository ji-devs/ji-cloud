// A round button of the post-preview page: another module kind or mode, print, publish or continue.
//
// Owns: elements/src/module/_common/edit/post-preview/post-preview-action.ts. Consumers: post-preview.tsx.
// Cases: post-preview.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { hostAttrs, type HostProps } from "../../../../../ui/host";
import { ImgUi } from "../../../../../ui/img-ui/img-ui";
import { moduleKindText, STR_MODULE_DISPLAY_NAME } from "../../../../../ui/module-kind/module-kind";
import styles from "./post-preview-action.module.css";

const IMAGES = "module/_common/edit/post-preview";

interface FixedAction {
  readonly label: string;
  readonly image: string;
}

const STR_FIXED_ACTIONS: ReadonlyMap<string, FixedAction> = new Map([
  ["print", { label: "Print", image: "print.svg" }],
  ["print-cards", { label: "Print cards", image: "print.svg" }],
  ["continue", { label: "Add new activity", image: "continue.png" }],
  ["publish", { label: "Publish JIG", image: "publish.png" }],
]);

export interface PostPreviewActionProps {
  /** "print", "print-cards", "continue", "publish", or the kebab-case id of a module kind. */
  readonly kind: string;
  /** For a mode of a kind: its name and its drawing, in place of the kind's. */
  readonly mode?: { readonly label: string; readonly picture: JSX.Element } | undefined;
  readonly host?: HostProps | undefined;
}

export function PostPreviewAction(props: PostPreviewActionProps): JSX.Element {
  const fixed = (): FixedAction | undefined => STR_FIXED_ACTIONS.get(props.kind);
  const root = hostAttrs("PostPreviewAction", styles["host"], () => props.host);
  return (
    <span {...root}>
      <div class={styles["circle"]}>
        <Show when={props.mode} fallback={<ImgUi path={`${IMAGES}/${fixed()?.image ?? `module/${props.kind}.svg`}`} />}>
          <span class={styles["picture"]}>{props.mode?.picture}</span>
        </Show>
      </div>
      <span class={styles["label"]}>{props.mode?.label ?? fixed()?.label ?? moduleKindText(STR_MODULE_DISPLAY_NAME, props.kind)}</span>
    </span>
  );
}
