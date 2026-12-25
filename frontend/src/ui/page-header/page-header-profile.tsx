// The signed-in user's corner of the header: the help link, the avatar that opens the profile dropdown, and the
// Admin tab (elements/src/core/page-header/page-header-profile.ts).
// Consumer: page-header.tsx.
import type { JSX } from "@solidjs/web";
import { createSignal } from "solid-js";
import { AnchoredOverlay } from "../anchored-overlay/anchored-overlay";
import { onEscape } from "../escape";
import { hostAttrs, type HostProps } from "../host";
import styles from "./page-header-profile.module.css";

const STR_SHALOM = "Shalom";
const STR_OPEN_ICON = ">";

export interface PageHeaderProfileProps {
  /** Default "". */
  readonly name?: string;
  /** Default "". */
  readonly email?: string;
  readonly help?: JSX.Element;
  readonly profileImage?: JSX.Element;
  readonly overlayProfileImage?: JSX.Element;
  readonly userLinks?: JSX.Element;
  readonly settingLinks?: JSX.Element;
  readonly logout?: JSX.Element;
  readonly admin?: JSX.Element;
  readonly host?: HostProps;
}

export function PageHeaderProfile(props: PageHeaderProfileProps): JSX.Element {
  const [open, setOpen] = createSignal(false);
  onEscape(() => open(), () => setOpen(false));
  const root = hostAttrs("PageHeaderProfile", styles["host"], () => props.host);
  return (
    <span {...root}>
      <div class={styles["wrapper"]}>
        {props.help}
        <AnchoredOverlay
          autoClose={false}
          open={open()}
          onClose={() => setOpen(false)}
          positionX="right-in"
          styled
          host={{ class: styles["anchoredOverlay"] }}
          anchorClass={styles["anchor"]}
          overlayClass={styles["overlayBox"]}
          anchor={
            <div
              class={styles["main"]}
              data-slot="anchor"
              data-open={open() ? "" : undefined}
              role="button"
              tabindex="0"
              aria-expanded={open() ? "true" : "false"}
              onClick={() => setOpen((value) => !value)}
              onKeyDown={(event) => {
                if (event.key !== "Enter" && event.key !== " ") return;
                event.preventDefault();
                setOpen((value) => !value);
              }}
            >
              {props.profileImage}
              <span class={styles["name"]}>
                {[STR_SHALOM, " "]}
                {props.name ?? ""}
              </span>
              <span class={styles["openIcon"]}>{STR_OPEN_ICON}</span>
            </div>
          }
          overlay={
            <div class={styles["overlay"]} data-slot="overlay" onClick={() => setOpen(false)}>
              <div class={styles["info"]}>
                {props.overlayProfileImage}
                <span class={styles["name"]}>{props.name ?? ""}</span>
                <span class={styles["email"]}>{props.email ?? ""}</span>
              </div>
              <div class={styles["divider"]} />
              <div class={styles["userLinks"]}>{props.userLinks}</div>
              <div class={styles["divider"]} />
              <div class={styles["userLinks"]}>{props.settingLinks}</div>
              <div class={styles["divider"]} />
              <div>{props.logout}</div>
            </div>
          }
        />
      </div>
      {props.admin}
    </span>
  );
}
