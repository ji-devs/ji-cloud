// Covers the page with a spinner while something loads (elements/src/core/loaders/window-loader-block.ts).
// Consumers: most pages.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { mediaUi } from "../../lib/path";
import { hostAttrs, type HostProps } from "../host";
import styles from "./window-loader-block.module.css";

export interface WindowLoaderBlockProps {
  visible?: boolean | undefined;
  host?: HostProps | undefined;
}

export function WindowLoaderBlock(props: WindowLoaderBlockProps): JSX.Element {
  const root = hostAttrs("WindowLoaderBlock", styles["host"], () => props.host);
  return (
    <span {...root}>
      <Show when={props.visible === true}>
        <section class={styles["cover"]} style={{ "background-image": `url(${mediaUi("core/loaders/loader.svg")})` }} />
      </Show>
    </span>
  );
}
