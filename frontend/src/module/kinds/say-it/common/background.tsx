// The background of a Say It: the teacher's, or the theme's. The theme without a picture has the light blue of the design.
//
// Consumers: ../edit/base/main, ../play/view. Cases: ../play/player.test.tsx.
import type { JSX } from "@solidjs/web";
import type { Backgrounds, ThemeId } from "../../../../contract/index";
import { BackgroundsRaw } from "../../../systems/backgrounds/backgrounds";

const LIGHT_BLUE = { Color: { r: 231, g: 240, b: 254, a: 255 } };

/** Whether it is the light blue of the design, on which dark text can be read as it is. */
export const isPlain = ({ layer_1, layer_2 }: Backgrounds, themeId: ThemeId): boolean => themeId === "Blank" && layer_1 === null && layer_2 === null;

export function SayItBackground(props: { readonly backgrounds: Backgrounds; readonly themeId: ThemeId }): JSX.Element {
  const shown = (): Backgrounds => ({ ...props.backgrounds, layer_1: props.backgrounds.layer_1 ?? (props.themeId === "Blank" ? LIGHT_BLUE : null) });
  return <BackgroundsRaw backgrounds={shown()} themeId={props.themeId} />;
}
