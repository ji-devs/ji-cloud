// Opening and closing the background dialog.
//
// Owns: components/src/module/_groups/design/edit/theme_background/actions.rs.
// Consumers: ./theme-background.tsx.
// Cases: theme-background.test.tsx.
import { dropImageSearch } from "../../../../systems/image-search/state";
import { createCustomBackground } from "./custom-background/state";
import type { ThemeBackgroundState } from "./state";

export function openCustomBackground(state: ThemeBackgroundState): void {
  const onClose = (): void => {
    state.customBackground.set(null);
    dropImageSearch(dialog.tab.get().images);
    state.tabKind.setNeq(undefined);
  };
  // Only closing the dialog ends its requests. A step left with the dialog open lets them finish, as in Rust, where the
  // dialog and the step hold each other (theme_background/actions.rs:21-28).
  const dialog = createCustomBackground(state, onClose);
  state.customBackground.set(dialog);
}
