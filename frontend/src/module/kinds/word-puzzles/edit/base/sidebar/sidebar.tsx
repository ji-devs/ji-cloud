// The sidebar of the Word Puzzles editor: content, theme and background, settings; the preview step has none.
//
// Owns: entry/module/word-puzzles/edit/src/base/sidebar/{state,dom}.rs. Consumers: ../init.ts.
// Cases: sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { Sidebar } from "../../../../../groups/design/edit/kind/base/sidebar/sidebar";
import type { SidebarState } from "../../../../../groups/design/edit/kind/base/sidebar/state";
import { createThemeBackground } from "../../../../../groups/design/edit/theme-background/state";
import { ThemeBackground } from "../../../../../groups/design/edit/theme-background/theme-background";
import type { Base } from "../state";
import { Content } from "./content";
import { Settings } from "./settings";

interface StepProps {
  readonly sidebar: SidebarState<Base>;
}

const STEPS = {
  One: (props: StepProps): JSX.Element => <Content base={props.sidebar.base} />,
  Two: (props: StepProps): JSX.Element => {
    const { base, tabKind } = untrack(() => props.sidebar);
    return <ThemeBackground state={createThemeBackground(base, tabKind)} />;
  },
  Three: (props: StepProps): JSX.Element => <Settings base={props.sidebar.base} />,
};

export function WordPuzzlesSidebar(props: { readonly state: SidebarState<Base> }): JSX.Element {
  return <Sidebar<SidebarState<Base>> state={props.state} steps={STEPS} />;
}
