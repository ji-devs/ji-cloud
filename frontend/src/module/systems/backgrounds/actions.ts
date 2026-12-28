// Changing a background layer (components/src/backgrounds/actions.rs). Saving and history are the module's.
// Consumers: the background dialog. Cases: backgrounds.test.tsx.
import type { Background } from "../../../contract/index";
import { backgroundsToRaw, type Backgrounds } from "./state";

export type BackgroundLayer = "One" | "Two";

export function setLayer(backgrounds: Backgrounds, layer: BackgroundLayer, background: Background | null): void {
  (layer === "One" ? backgrounds.layer1 : backgrounds.layer2).set(background);
  backgrounds.callbacks.onChange?.(backgroundsToRaw(backgrounds));
}

export function deleteLayer(backgrounds: Backgrounds, layer: BackgroundLayer): void {
  setLayer(backgrounds, layer, null);
}
