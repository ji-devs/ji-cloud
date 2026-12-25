// A line of text in one of the site's sizes, colors and weights; it is no heading for a screen reader
// (elements/src/core/titles/ji.ts). Consumers: password reset, admin images and categories.
// Cases: title-ji.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { hostAttrs, type HostProps } from "../host";
import styles from "./title-ji.module.css";

export type TitleColor = "red" | "blue" | "white" | "green" | "lightgreen" | "lightblue" | "black" | "darkblue";
export type TitleSize = "small" | "medium" | "title-medium" | "medium-large" | "large" | "title-large" | "x-large";
export type TitleWeight = "lighter" | "light" | "normal" | "bold" | "bolder" | "boldest";

export interface TitleJiProps {
  size?: TitleSize | undefined;
  /** "green" has no rule. */
  color?: TitleColor | undefined;
  weight?: TitleWeight | undefined;
  /** An empty paragraph before and after the text. */
  p?: boolean | undefined;
  link?: boolean | undefined;
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function TitleJi(props: TitleJiProps): JSX.Element {
  const root = hostAttrs("TitleJi", styles["host"], () => props.host);
  return (
    <span {...root}>
      <Show when={props.p === true}>
        <p class={styles["space"]} />
      </Show>
      <div class={[styles["text"], { [styles["link"] ?? ""]: props.link === true }]} data-size={props.size ?? "medium"} data-color={props.color ?? "red"} data-weight={props.weight ?? "normal"}>
        {props.children}
      </div>
      <Show when={props.p === true}>
        <p class={styles["space"]} />
      </Show>
    </span>
  );
}
