// The "New JIG" box of the gallery (elements/src/entry/asset/gallery/create.ts). It is a clickable box without a button
// role; the click listener is the caller's, in `host.ref`.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import { ImgUi } from "../../../../ui/img-ui/img-ui";
import styles from "./asset-gallery-create.module.css";

const STR_LABEL = "New";

export function AssetGalleryCreate(props: { readonly assetName: string; readonly host?: HostProps }): JSX.Element {
  const root = hostAttrs("AssetGalleryCreate", styles["host"], () => props.host);
  return (
    <span {...root}>
      <ImgUi path="entry/jig/gallery/add-icon.svg" host={{ class: styles["icon"] }} />
      <span class={styles["label"]}>
        {STR_LABEL} {props.assetName}
      </span>
    </span>
  );
}
