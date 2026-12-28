// The white card of a popup: back and close at the top, a heading, then the body.
//
// Owns: elements/src/core/popups/popup-body.ts. Consumers: ui/confirm, ui/share-asset, the popups of the asset editor and
// player, the login and community pages. Every slot's node carries data-slot with the slot's name; the card styles it.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import styles from "./popup-body.module.css";

export interface PopupBodyProps {
  back?: JSX.Element;
  close?: JSX.Element;
  heading?: JSX.Element;
  authorLine?: JSX.Element;
  body?: JSX.Element;
  host?: HostProps | undefined;
}

export function PopupBody(props: PopupBodyProps): JSX.Element {
  const host = hostAttrs("PopupBody", styles["host"], () => props.host);
  return (
    <span {...host}>
      <header class={styles["header"]}>
        <nav class={styles["nav"]}>
          <span class={styles["back"]}>{props.back}</span>
          <span class={styles["close"]}>{props.close}</span>
        </nav>
        {props.heading}
        {props.authorLine}
      </header>
      {props.body}
    </span>
  );
}
