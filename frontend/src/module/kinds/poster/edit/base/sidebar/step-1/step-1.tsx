// The first step's sidebar: the theme and the background.
//
// Owns: render of entry/module/poster/edit/src/base/sidebar/step_1/dom.rs for this kind; the view is every design kind's.
// Consumers: ../../../state.ts. Cases: ../sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { createStep1 } from "../../../../../../groups/design/edit/kind/base/sidebar/step-1/state";
import { Step1 as DesignStep1 } from "../../../../../../groups/design/edit/kind/base/sidebar/step-1/step-1";
import type { SidebarState } from "../../../../../../groups/design/edit/kind/base/sidebar/state";
import type { Base } from "../../state";

export function Step1(props: { readonly sidebar: SidebarState<Base> }): JSX.Element {
  return <DesignStep1 state={createStep1(untrack(() => props.sidebar))} />;
}
