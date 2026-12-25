// The "with Google" button of the login and registration pages (elements/src/entry/user/_common/buttons/google.ts).
// It is a clickable box without a button role. The click listener is the caller's, in `host.ref`.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../ui/host";
import { ImgUi } from "../../ui/img-ui/img-ui";
import styles from "./button-google.module.css";

export function ButtonGoogle(props: { readonly label?: string; readonly host?: HostProps }): JSX.Element {
  const root = hostAttrs("ButtonGoogle", styles["host"], () => props.host);
  return (
    <span {...root}>
      <span class={styles["label"]}>
        <ImgUi path="entry/user/google.svg" />
        {props.label ?? ""}
      </span>
    </span>
  );
}
