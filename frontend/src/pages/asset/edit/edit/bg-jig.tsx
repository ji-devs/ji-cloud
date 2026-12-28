// The blue splash background behind the editor (elements/src/entry/asset/_common/bg.ts). Consumer: edit-page.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import { ImgUi } from "../../../../ui/img-ui/img-ui";
import styles from "./bg-jig.module.css";

export interface BgJigProps {
  readonly children?: JSX.Element;
  readonly host?: HostProps | undefined;
}

export function BgJig(props: BgJigProps): JSX.Element {
  const root = hostAttrs("BgJig", styles["host"], () => props.host);
  return (
    <span {...root}>
      <ImgUi path="entry/jig/bg/splash-right.png" host={{ class: styles["right"] }} />
      <ImgUi path="entry/jig/bg/splash-left.png" host={{ class: styles["left"] }} />
      <div class={styles["content"]}>{props.children}</div>
    </span>
  );
}
