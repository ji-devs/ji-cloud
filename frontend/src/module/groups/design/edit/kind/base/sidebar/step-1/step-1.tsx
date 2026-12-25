// The first step of the design editors: the theme and the background.
//
// Owns: entry/module/{cover,find-answer,poster,resource-cover,tapping-board}/edit/src/base/sidebar/step_1/dom.rs.
// Consumers: the sidebar of those kinds. Cases: ../sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { createThemeBackground, type ThemeBackgroundBase } from "../../../../theme-background/state";
import { ThemeBackground } from "../../../../theme-background/theme-background";
import type { SidebarState } from "../state";
import type { Step1State } from "./state";

export interface Step1Props {
  /** Read once. */
  readonly state: Step1State<SidebarState<ThemeBackgroundBase>>;
}

export function Step1(props: Step1Props): JSX.Element {
  const { base, tabKind } = props.state.sidebar;
  return <ThemeBackground state={createThemeBackground(base, tabKind)} />;
}
