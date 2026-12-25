// The sidebar header's layout: collapse button, logo, gallery link, name input, settings and preview
// (elements/src/entry/asset/edit/sidebar/header.ts). Consumer: sidebar/header/header.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import { ImgUi } from "../../../../../../ui/img-ui/img-ui";
import collapse from "../collapse.module.css";
import styles from "./edit-sidebar-header.module.css";

export interface EditSidebarHeaderProps {
  readonly collapsed?: boolean | undefined;
  readonly isModulePage?: boolean | undefined;
  /** Default true. */
  readonly hasSettings?: boolean | undefined;
  readonly close?: JSX.Element;
  readonly gallery?: JSX.Element;
  readonly modules?: JSX.Element;
  readonly input?: JSX.Element;
  readonly settings?: JSX.Element;
  readonly preview?: JSX.Element;
  readonly host?: HostProps | undefined;
}

export function EditSidebarHeader(props: EditSidebarHeaderProps): JSX.Element {
  const collapsed = () => (props.collapsed === true ? "" : undefined);
  const root = hostAttrs("EditSidebarHeader", `${collapse["host"]} ${styles["host"]}`, () => props.host);
  return (
    <span
      {...root}
      data-collapsed={collapsed()}
      data-ismodulepage={props.isModulePage === true ? "" : undefined}
    >
      <div class={[styles["closeWrapper"], collapse["collapsingPhase"]]} data-collapsed={collapsed()}>
        <div class={[styles["close"], collapse["collapsingPhase"]]} data-collapsed={collapsed()}>
          {props.close}
        </div>
      </div>
      <div class={styles["logoNavWrapper"]}>
        <a href="/">
          <ImgUi
            path="entry/jig/logo-jigzi.svg"
            host={{
              class: [styles["logo"], collapse["collapsingPhase"]],
              get "data-collapsed"() {
                return collapsed();
              },
            }}
          />
        </a>
        <nav class={[styles["nav"], collapse["openOnly"]]} data-collapsed={collapsed()}>
          {props.gallery}
          <Show when={props.isModulePage !== true}>
            <div class={styles["divider"]} />
            {props.modules}
          </Show>
        </nav>
      </div>
      <div class={[styles["input"], collapse["openOnly"]]} data-collapsed={collapsed()}>
        {props.input}
      </div>
      <div class={styles["settingsPreview"]}>
        <Show when={props.hasSettings !== false}>
          {props.settings}
          <div class={[styles["divider"], collapse["openOnly"]]} data-collapsed={collapsed()} />
        </Show>
        <div class={collapse["openOnly"]} data-collapsed={collapsed()}>
          {props.preview}
        </div>
      </div>
    </span>
  );
}
