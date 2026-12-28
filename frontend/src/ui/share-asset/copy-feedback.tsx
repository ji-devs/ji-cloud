// A label that changes after a copy, with a short animation when it does (elements/src/core/share-jig/copy-feedback.ts).
// Consumers: ui/share-asset.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { hostAttrs } from "../host";
import styles from "./copy-feedback.module.css";

export interface CopyFeedbackProps {
  /** A new value makes a new element, which starts the animation again on every copy. */
  copied: { readonly value: boolean };
  label: (copied: boolean) => string;
}

export function CopyFeedback(props: CopyFeedbackProps): JSX.Element {
  return (
    <Show when={props.copied} keyed>
      {(copied) => <Label isCopied={copied.value} label={props.label(copied.value)} />}
    </Show>
  );
}

function Label(props: { isCopied: boolean; label: string }): JSX.Element {
  const host = hostAttrs("ShareCopyFeedback", styles["host"], () => undefined);
  return (
    <span {...host} data-copied={props.isCopied ? "" : undefined}>
      {props.label}
    </span>
  );
}
