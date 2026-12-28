// The box that holds a colour picker over the theme sidebar. A press anywhere outside it closes it.
//
// Owns: elements/src/module/_common/edit/widgets/theme-selector/background-color.ts. Consumers: the background popups of
// the groups. Cases: components.test.tsx.
import type { JSX } from "@solidjs/web";
import { onWindow } from "../../../../lib/listen";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import styles from "./theme-background-color.module.css";

export interface ThemeBackgroundColorProps {
  /** The slot "main": the root carries data-slot="main". */
  readonly main?: JSX.Element;
  /** The slot "close": the root carries data-slot="close". */
  readonly close?: JSX.Element;
  readonly onClose: () => void;
  readonly host?: HostProps | undefined;
}

export function ThemeBackgroundColor(props: ThemeBackgroundColorProps): JSX.Element {
  let root!: HTMLSpanElement;
  onWindow("mousedown", (event) => {
    if (!event.composedPath().includes(root)) props.onClose();
  });
  const rootAttrs = hostAttrs("ThemeBackgroundColor", styles["host"], () => props.host);
  return (
    <span {...rootAttrs} ref={root}>
      {props.main}
      {props.close}
    </span>
  );
}
