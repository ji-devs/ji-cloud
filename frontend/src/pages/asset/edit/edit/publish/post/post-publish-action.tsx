// One of the round actions after a publication (elements/src/entry/asset/edit/post-publish/post-publish-action.ts). It is a
// clickable box without a button role; the click listener is the caller's, on the host. Consumer: post-publish.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import { ImgUi } from "../../../../../../ui/img-ui/img-ui";
import styles from "./post-publish-action.module.css";

export type PostPublishActionKind = "share" | "new" | "play" | "view" | "view-others";

const LABEL: Readonly<Record<PostPublishActionKind, (asset: string) => string>> = {
  share: (asset) => `Share ${asset}`,
  new: (asset) => `Create a new ${asset}`,
  play: (asset) => `Play ${asset}`,
  view: (asset) => `View ${asset}`,
  "view-others": (asset) => `View my ${asset}s`,
};

export interface PostPublishActionProps {
  readonly kind: PostPublishActionKind;
  readonly assetDisplayName: string;
  readonly host?: HostProps | undefined;
}

export function PostPublishAction(props: PostPublishActionProps): JSX.Element {
  const root = hostAttrs("PostPublishAction", styles["host"], () => props.host);
  return (
    <span {...root} data-kind={props.kind}>
      <div class={styles["circle"]}>
        <ImgUi path={`jig/edit/post-publish/action-${props.kind === "view" ? "play" : props.kind}.svg`} />
      </div>
      <span class={styles["label"]}>{LABEL[props.kind](props.assetDisplayName)}</span>
    </span>
  );
}
