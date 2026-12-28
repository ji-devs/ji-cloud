// The first step's sidebar: the theme and the background, with the stickers on the stage to be edited.
//
// Owns: entry/module/drag-drop/edit/src/base/sidebar/step_1/dom.rs. Consumers: ../../init.ts.
// Differs from the other design kinds: the step also says what the stage shows (step_1/dom.rs:9-14).
// Cases: ../sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { createThemeBackground } from "../../../../../../groups/design/edit/theme-background/state";
import { ThemeBackground } from "../../../../../../groups/design/edit/theme-background/theme-background";
import { setPhases, type Sidebar } from "../state";

export function Step1(props: { readonly sidebar: Sidebar }): JSX.Element {
  const sidebar = untrack(() => props.sidebar);
  setPhases(sidebar, { kind: "Scene" }, undefined);
  return <ThemeBackground state={createThemeBackground(sidebar.base, sidebar.tabKind)} />;
}
