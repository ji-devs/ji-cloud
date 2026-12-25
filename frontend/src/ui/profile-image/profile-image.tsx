// A round picture of a user, or their initials on a colour that follows from the name.
//
// Owns: elements/src/core/profile-image.ts. Consumers: the page header, the community pages, the settings.
// Cases: profile-image.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { hostAttrs, type HostProps } from "../host";
import { ImgJi } from "../img-ji/img-ji";
import { ImgUi } from "../img-ui/img-ui";
import styles from "./profile-image.module.css";

const COLORS = ["#85a6ef", "#b38dd0", "#f4924e", "#ea9498"] as const;

export interface ProfileImageProps {
  /**
   * Undefined shows the initials. Legacy behavior: elements/src/core/profile-image.ts:65-82 (PB-Q-_shared-chrome-71):
   * null and "" are taken as ids and show a broken image.
   */
  imageId?: string | null | undefined;
  givenName?: string | undefined;
  familyName?: string | undefined;
  badge?: "master-teacher" | "ji-team" | undefined;
  host?: HostProps | undefined;
}

export function ProfileImage(props: ProfileImageProps): JSX.Element {
  const host = hostAttrs("ProfileImage", styles["host"], () => props.host);
  const givenName = () => props.givenName ?? "";
  const familyName = () => props.familyName ?? "";
  return (
    <span {...host}>
      <Show
        when={props.imageId !== undefined}
        fallback={
          <span class={styles["placeholder"]} style={{ "background-color": colorOfName(givenName() + familyName()) }}>
            {givenName().charAt(0).toUpperCase() + familyName().charAt(0).toUpperCase()}
          </span>
        }
      >
        <ImgJi lib="user" size="thumb" id={String(props.imageId)} host={{ class: styles["image"] }} />
      </Show>
      <Show when={props.badge}>{(badge) => <ImgUi path={`core/profile-image/badge-${badge()}.svg`} host={{ class: styles["badge"] }} />}</Show>
    </span>
  );
}

/** The sum of the name's UTF-16 units picks the colour (profile-image.ts:92-106). */
export function colorOfName(name: string): string | undefined {
  let count = 0;
  for (let i = 0; i < name.length; i++) count += name.charCodeAt(i);
  return COLORS[count % COLORS.length];
}
