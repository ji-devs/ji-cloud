// One line of the sharing options: a picture and a label (elements/src/core/share-jig/option.ts).
// Consumers: share-main.tsx.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../lib/listen";
import { hostAttrs } from "../host";
import { ImgUi } from "../img-ui/img-ui";
import styles from "./share-option.module.css";

export interface ShareOptionProps {
  /** The picture's name in core/share-jig. */
  kind: "students" | "code" | "google-classroom" | "ms-teams" | "copy" | "embed" | "share";
  disabled: boolean;
  onClick: () => void;
  children?: JSX.Element;
}

export function ShareOption(props: ShareOptionProps): JSX.Element {
  const host = hostAttrs("ShareOption", styles["host"], () => ({ ref: onCapture("click", () => props.onClick()) }));
  return (
    <span {...host} data-disabled={props.disabled ? "" : undefined}>
      <ImgUi path={`core/share-jig/${props.kind}.svg`} host={{ class: styles["image"] }} />
      <span>{props.children}</span>
    </span>
  );
}
