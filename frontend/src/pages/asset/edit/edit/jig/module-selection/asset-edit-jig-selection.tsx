// The module picker's page: titles, help and the grid of module cards
// (elements/src/entry/asset/edit/selection/jig-selection.ts). Consumer: module-selection.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import styles from "./asset-edit-jig-selection.module.css";

const STR_TITLE_1 = "Add an Activity";
const STR_TITLE_2 = "Create your own digital learning path";
const STR_TITLE_3 = "Drag activities to your JIG";

export interface AssetEditJigSelectionProps {
  readonly aiCreator?: JSX.Element;
  readonly help?: JSX.Element;
  readonly modules?: JSX.Element;
  readonly dragged?: JSX.Element;
  readonly host?: HostProps | undefined;
}

export function AssetEditJigSelection(props: AssetEditJigSelectionProps): JSX.Element {
  const root = hostAttrs("AssetEditJigSelection", styles["host"], () => props.host);
  return (
    <span {...root}>
      <div class={styles["header"]}>
        <div>
          <div class={styles["title1"]}>{STR_TITLE_1}</div>
          <div class={styles["title2"]}>{STR_TITLE_2}</div>
          <div class={styles["title3"]}>{STR_TITLE_3}</div>
        </div>
        <div class={styles["actions"]}>
          {props.aiCreator}
          {props.help}
        </div>
      </div>
      <div class={styles["modules"]}>{props.modules}</div>
      {props.dragged}
    </span>
  );
}
