// An icon and an age, or an age range with an arrow (elements/src/entry/asset/_common/age-range.ts).
// Consumers: ui/asset-card, the asset editor and player pages.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { FaIcon } from "../fa-icon/fa-icon";
import { hostAttrs, type HostProps } from "../host";
import { ImgUi } from "../img-ui/img-ui";
import styles from "./age-range.module.css";

export interface AgeRangeProps {
  /** An image under ui/. */
  icon?: string | undefined;
  /** Without it (or ""), nothing shows, not even the icon. */
  from?: string | undefined;
  to?: string | undefined;
  host?: HostProps | undefined;
}

export function AgeRange(props: AgeRangeProps): JSX.Element {
  const host = hostAttrs("AgeRange", styles["host"], () => props.host);
  return (
    <span {...host}>
      <Show when={props.from}>
        {(from) => (
          <>
            <ImgUi path={props.icon} />
            <span>{from()}</span>
            <Show when={props.to}>
              {(to) => (
                <>
                  <FaIcon icon="fa-thin fa-arrow-right" />
                  <span>{to()}</span>
                </>
              )}
            </Show>
          </>
        )}
      </Show>
    </span>
  );
}
