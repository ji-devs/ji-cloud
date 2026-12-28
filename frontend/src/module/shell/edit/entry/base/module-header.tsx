// The header of an edit step: the step's title and mode, and at the top right the undo, preview and help controls.
//
// Owns: elements/src/module/_common/edit/header.ts. Consumers: regular.tsx. Cases: entry.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { hostAttrs, type HostProps } from "../../../../../ui/host";
import styles from "./module-header.module.css";

export interface ModuleHeaderProps {
  readonly headerTitle?: string | undefined;
  /** The mode's label; an empty one moves the title up and is not shown. */
  readonly subtitle?: string | undefined;
  readonly controller?: JSX.Element;
  readonly help?: JSX.Element;
  readonly children?: JSX.Element;
  readonly host?: HostProps | undefined;
}

export function ModuleHeader(props: ModuleHeaderProps): JSX.Element {
  const root = hostAttrs("ModuleHeader", styles["host"], () => props.host);
  return (
    <span
      {...root}
      data-testid="moduleEditor.header"
      data-subtitle={props.subtitle === undefined ? undefined : ""}
    >
      <section>
        <div class={styles["topRight"]}>
          {props.controller}
          {props.help}
        </div>
        <div class={styles["title"]}>{props.headerTitle ?? ""}</div>
        <Show when={props.subtitle}>{(subtitle) => <div class={styles["subtitle"]}>{subtitle()}</div>}</Show>
        {props.children}
      </section>
    </span>
  );
}
