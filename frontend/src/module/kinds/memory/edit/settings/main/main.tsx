// The main area of Memory's settings step: the pairs of cards.
//
// Owns: entry/module/memory/edit/src/settings/main/{dom,state}.rs.
// Consumers: ../../state.ts.
import type { JSX } from "@solidjs/web";
import { MainCards } from "../../../../../groups/cards/edit/main/main-cards";
import type { Base } from "../state";

export interface MainSettingsProps {
  base: Base;
}

export function MainSettings(props: MainSettingsProps): JSX.Element {
  return <MainCards base={props.base} step="Three" />;
}
