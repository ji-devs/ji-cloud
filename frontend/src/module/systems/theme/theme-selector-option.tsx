// One theme of the list: its picture, which changes while the pointer is over it, its name and the Pro mark.
//
// Owns: elements/src/module/_common/edit/widgets/theme-selector/option.ts. Consumers: theme.tsx. Cases: theme.test.tsx.
import type { JSX } from "@solidjs/web";
import { createSignal, Show } from "solid-js";
import type { ThemeId } from "../../../contract/index";
import { themeIdStr, themeLabel, themeOptionIconPath } from "../../../lib/themes";
import { hostAttrs, type HostProps } from "../../../ui/host";
import { ImgUi } from "../../../ui/img-ui/img-ui";
import styles from "./theme-selector-option.module.css";

const STR_PREMIUM = "Pro";

export interface ThemeSelectorOptionProps {
  readonly theme: ThemeId;
  readonly selected?: boolean | undefined;
  readonly optionType?: string | undefined;
  readonly premium?: boolean | undefined;
  readonly host?: HostProps | undefined;
}

export function ThemeSelectorOption(props: ThemeSelectorOptionProps): JSX.Element {
  const [hover, setHover] = createSignal(false);
  const root = hostAttrs("ThemeSelectorOption", styles["host"], () => props.host);
  return (
    <span
      {...root}
      data-testid="theme.option"
      data-theme={themeIdStr(props.theme)}
      data-selected={props.selected === true ? "" : undefined}
      data-hover={hover() ? "" : undefined}
    >
      <section
        class={[styles["section"], hover() ? styles["hover"] : undefined]}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
      >
        <div class={styles["content"]}>
          <div class={styles["pictures"]}>
            <Show when={props.premium === true}>
              <span class={styles["premium"]}>
                <ImgUi path="icons/pro-icon-small.svg" host={{ class: styles["premiumIcon"] }} />
                <span class={styles["premiumLabel"]}>{STR_PREMIUM}</span>
              </span>
            </Show>
            <ImgUi path={themeOptionIconPath(props.theme, false, props.optionType)} host={{ class: [styles["picture"], hover() ? styles["hidden"] : undefined] }} />
            <ImgUi path={themeOptionIconPath(props.theme, true, props.optionType)} host={{ class: [styles["picture"], hover() ? undefined : styles["hidden"]] }} />
          </div>
          <div class={styles["label"]}>{themeLabel(props.theme)}</div>
        </div>
      </section>
    </span>
  );
}
