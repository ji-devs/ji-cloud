// The layout of the gallery page: the back link, the title and the "New" box over the search and the list
// (elements/src/entry/asset/gallery/gallery.ts). Its unused `name` property is not here.
import type { JSX } from "@solidjs/web";
import type { AssetType } from "../../../../contract/index";
import { mediaUi } from "../../../../lib/path";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import { ImgUi } from "../../../../ui/img-ui/img-ui";
import styles from "./asset-gallery.module.css";

const STR_MY_1 = "My ";
const STR_MY_2 = "s";

export interface AssetGalleryProps {
  readonly kind: AssetType;
  readonly assetDisplayName: string;
  readonly back?: JSX.Element;
  readonly createAsset?: JSX.Element;
  readonly searchInput?: JSX.Element;
  readonly filters?: JSX.Element;
  readonly recentItems?: JSX.Element;
  readonly loadMore?: JSX.Element;
  readonly host?: HostProps;
}

export function AssetGallery(props: AssetGalleryProps): JSX.Element {
  const root = hostAttrs("AssetGallery", styles["host"], () => props.host);
  return (
    <span {...root}>
      <section class={styles["topSection"]}>
        {props.back}
        <div class={styles["widthHolder"]}>
          <h1 class={styles["title"]}>
            <ImgUi path={`entry/jig/gallery/${props.kind}-icon.webp`} host={{ class: styles["titleIcon"] }} />
            {STR_MY_1}
            {props.assetDisplayName}
            {STR_MY_2}
          </h1>
          {props.createAsset}
        </div>
      </section>
      <section class={styles["bottomSection"]} style={{ "background-image": `url(${mediaUi("entry/jig/gallery/background.png")})` }}>
        <div class={styles["widthHolder"]}>
          <div class={styles["recentTopLine"]}>
            {props.filters}
            {props.searchInput}
          </div>
          <div class={styles["recentItems"]}>{props.recentItems}</div>
          <div class={styles["loadMore"]}>{props.loadMore}</div>
        </div>
      </section>
    </span>
  );
}
