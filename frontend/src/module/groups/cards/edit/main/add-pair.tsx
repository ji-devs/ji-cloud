// The tile that adds a pair of cards.
//
// Owns: elements/src/module/_groups/cards/edit/main/add-pair.ts and the key handling of
// elements/src/core/aria-helpers.ts: Enter and Space click it.
// Consumers: ./main-cards.tsx, which listens for the click on the host.
// Cases: pair/card/card.test.tsx.
import type { JSX } from "@solidjs/web";
import type { ThemeId } from "../../../../../contract/index";
import { themeIdStr } from "../../../../../lib/themes";
import { hostAttrs, type HostProps } from "../../../../../ui/host";
import { ImgUi } from "../../../../../ui/img-ui/img-ui";
import styles from "./add-pair.module.css";

const STR_ADD_PAIR = "Add a pair";
const KEY_ENTER = "Enter";
const KEY_SPACE = "Space";

export interface AddPairProps {
  /** Its border has the colour of the cards beside it. */
  themeId: ThemeId;
  /** Its key handlers would replace the tile's own. */
  host?: Omit<HostProps, "onKeyDown" | "onKeyUp" | "style"> | undefined;
}

export function AddPair(props: AddPairProps): JSX.Element {
  const root = hostAttrs("AddPair", styles["host"], () => ({
    ...props.host,
    style: { "--theme-border-color-light": `var(--theme-${themeIdStr(props.themeId)}-cards-border-color-light-hsl)` },
  }));
  // The click is the keys' own event: it does not bubble (aria-helpers.ts:14-17).
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.code === KEY_SPACE) event.preventDefault();
  };
  const onKeyUp = (event: KeyboardEvent & { readonly currentTarget: HTMLElement }): void => {
    if (event.code !== KEY_ENTER && event.code !== KEY_SPACE) return;
    event.preventDefault();
    event.currentTarget.dispatchEvent(new Event("click"));
  };
  return (
    <span {...root} onKeyDown={onKeyDown} onKeyUp={onKeyUp}>
      <section class={styles["tile"]} role="button" tabindex={0}>
        <div class={styles["front"]}>
          <ImgUi path="core/buttons/icon/circle-+-blue.svg" host={{ class: styles["image"] }} />
          <div>{STR_ADD_PAIR}</div>
        </div>
      </section>
    </span>
  );
}
