// Choosing a module's theme: the selected theme and what a choice calls.
//
// Owns: ThemeSelector (components/src/theme_selector/state.rs). The module writes the choice into its own history.
// Consumers: theme.tsx, the theme steps of the groups and kinds. Cases: theme.test.tsx.
import type { ThemeId } from "../../../contract/index";

export interface ThemeSelector {
  /** Reactive. */
  themeId(): ThemeId;
  readonly callbacks: ThemeSelectorCallbacks;
}

export interface ThemeSelectorCallbacks {
  onChange(theme: ThemeId): void;
}

/** ThemeSelector::new. `themeId` is the reactive read (Mutable.signal). */
export function createThemeSelector(themeId: () => ThemeId, callbacks: ThemeSelectorCallbacks): ThemeSelector {
  return { themeId, callbacks };
}
