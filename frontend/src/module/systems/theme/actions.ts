// Picking a theme, if the plan includes it.
//
// Owns: ThemeSelector::set_theme (components/src/theme_selector/actions.rs) and the click of an option (dom.rs:43-53).
// Consumers: theme.tsx. Cases: theme.test.tsx.
import type { ThemeId } from "../../../contract/index";
import { canUseTheme } from "../../../lib/paywall";
import { themePremium } from "../../../lib/themes";
import { dialogImageTheme } from "../../../ui/paywall-dialog/paywall-dialog";
import type { ThemeSelector } from "./state";

const STR_PREMIUM_LIMIT = `
                            Looking to access our premium themes and images?
                            Upgrade now for UNLIMITED premium assets.
                        `;

export function pickTheme(state: ThemeSelector, theme: ThemeId): void {
  if (!canUseTheme(themePremium(theme))) {
    dialogImageTheme(STR_PREMIUM_LIMIT);
    return;
  }
  state.callbacks.onChange(theme);
}
