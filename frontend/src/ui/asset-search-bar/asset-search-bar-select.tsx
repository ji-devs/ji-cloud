// A dropdown of the search bar (elements/src/core/asset-search-bar/select.ts). Consumer: asset-search-bar.
//
// Legacy behavior: the list's width is this element's clientWidth at the last render, so it does not follow a later
// resize until something renders again (elements/src/core/asset-search-bar/select.ts:69-73, PB-Q-_shared-chrome-62).
import type { JSX } from "@solidjs/web";
import { createMutable } from "../../lib/mutable";
import { routedEffect, routedOnSettled } from "../../lib/routed";
import { BaseSelect } from "../base-select/base-select";
import { hostAttrs, type HostProps } from "../host";
import { ImgUi } from "../img-ui/img-ui";
import styles from "./asset-search-bar-select.module.css";

export interface AssetSearchBarSelectProps {
  /** The text shown as the chosen value. */
  value: string | undefined;
  multiple?: boolean | undefined;
  /** InputSelectOption elements. */
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function AssetSearchBarSelect(props: AssetSearchBarSelectProps): JSX.Element {
  const root = hostAttrs("AssetSearchBarSelect", styles["host"], () => props.host);
  const open = createMutable(false);
  const width = createMutable(0);
  let host: HTMLElement | undefined;
  const measure = (): void => width.setNeq(host?.clientWidth ?? 0);
  routedOnSettled(measure);
  routedEffect(() => [open.signal(), props.value], measure, { defer: true });
  return (
    <span {...root} ref={(element) => { host = element; }} data-open={open.signal()}>
      <BaseSelect
        multiple={props.multiple}
        open={open.signal()}
        onOpenChange={(detail) => open.setNeq(detail.open)}
        anchoredOverlayClass={styles["anchoredOverlay"]}
        overlayClass={styles["overlay"]}
        overlayStyle={{ width: `${width.signal()}px` }}
        host={{ class: styles["baseSelect"] }}
        anchor={
          <div class={styles["anchor"]} data-slot="anchor">
            <div class={styles["value"]}>{props.value}</div>
            <ImgUi path="core/_common/chevron-down-blue.svg" host={{ class: styles["icon"] }} />
          </div>
        }
      >
        {props.children}
      </BaseSelect>
    </span>
  );
}
