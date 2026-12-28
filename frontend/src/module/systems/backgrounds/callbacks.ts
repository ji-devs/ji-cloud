// What the backgrounds tell their module (components/src/backgrounds/callbacks.rs).
import type { Backgrounds } from "../../../contract/index";

export interface BackgroundsCallbacks {
  /** After every edit; the module saves here. */
  readonly onChange?: ((backgrounds: Backgrounds) => void) | undefined;
}
