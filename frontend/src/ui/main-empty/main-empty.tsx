// The picture and message of an editor without content (elements/src/module/_groups/cards/_common/main-empty.ts).
// Consumers: the main area of card and design editors. Cases: the empty states of those kinds.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import { ImgUi } from "../img-ui/img-ui";
import styles from "./main-empty.module.css";

export interface MainEmptyProps {
  message?: string | undefined;
  host?: HostProps | undefined;
}

export function MainEmpty(props: MainEmptyProps): JSX.Element {
  const root = hostAttrs("MainEmpty", styles["host"], () => props.host);
  return (
    <span {...root}>
      <section class={styles["empty"]}>
        <ImgUi path="module/_groups/cards/edit/main/no-preview.svg" host={{ class: styles["image"] }} />
        <div class={styles["label"]}>{props.message}</div>
      </section>
    </span>
  );
}
