// The frame of the asset editor: the background, the sidebar column and the main column
// (elements/src/entry/asset/edit/pages/landing.ts). Consumer: asset-edit.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import { BgJig } from "./bg-jig";
import styles from "./edit-page.module.css";

export interface EditPageProps {
  readonly sidebar?: JSX.Element;
  readonly main?: JSX.Element;
  readonly host?: HostProps | undefined;
}

export function EditPage(props: EditPageProps): JSX.Element {
  const root = hostAttrs("EditPage", undefined, () => props.host);
  return (
    <span {...root}>
      <BgJig>
        <section class={styles["section"]}>
          <div class={styles["sidebar"]}>{props.sidebar}</div>
          <div class={styles["main"]}>{props.main}</div>
        </section>
      </BgJig>
    </span>
  );
}
