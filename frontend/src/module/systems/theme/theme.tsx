// The list of all themes in a module editor's sidebar.
//
// Owns: components/src/theme_selector/dom.rs (render_design, and render_cards with optionType "cards") and
// elements/src/module/_common/edit/widgets/theme-selector/container.ts.
// Legacy behavior: components/src/theme_selector/dom.rs:34 (PB-Q-base-38): the themes are in the order of the Rust enum.
// Consumers: the theme steps of the groups and kinds. Cases: theme.test.tsx.
import type { JSX } from "@solidjs/web";
import { children, For, Show } from "solid-js";
import { onCapture } from "../../../lib/listen";
import { THEME_IDS, themePremium } from "../../../lib/themes";
import { hostAttrs, type HostProps } from "../../../ui/host";
import { pickTheme } from "./actions";
import type { ThemeSelector } from "./state";
import { ThemeSelectorOption } from "./theme-selector-option";
import styles from "./theme.module.css";

const STR_HEADER = "Select a theme";

export interface ThemeProps {
  readonly state: ThemeSelector;
  /** The pictures of the card kinds; absent: those of the design kinds. */
  readonly optionType?: "cards" | undefined;
  /** Shown at the right of the header. */
  readonly action?: JSX.Element;
  readonly host?: HostProps | undefined;
}

export function Theme(props: ThemeProps): JSX.Element {
  const root = hostAttrs("ThemeSelector", styles["host"], () => props.host);
  const action = children(() => props.action);
  return (
    <span {...root}>
      <div class={styles["topLine"]}>
        <h2 class={styles["header"]}>{STR_HEADER}</h2>
        <Show when={action.toArray().length > 0}>
          <span data-slot="action">{action()}</span>
        </Show>
      </div>
      <div class={styles["options"]}>
        <For each={THEME_IDS}>
          {(theme) => (
            <ThemeSelectorOption
              theme={theme}
              optionType={props.optionType}
              premium={themePremium(theme)}
              selected={props.state.themeId() === theme}
              host={{ ref: onCapture("click", () => pickTheme(props.state, theme)) }}
            />
          )}
        </For>
      </div>
    </span>
  );
}
