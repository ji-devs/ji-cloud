// The second step's sidebar: texts, images and the poster's audio.
//
// Owns: render of entry/module/poster/edit/src/base/sidebar/step_2/dom.rs for this kind; the view is Cover's too.
// Consumers: ../../../state.ts. Cases: ../sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import type { SidebarState } from "../../../../../../groups/design/edit/kind/base/sidebar/state";
import { Step2CoverPoster } from "../../../../../../groups/design/edit/kind/base/sidebar/step-2/step-2-cover-poster";
import type { Base } from "../../state";
import { createStep2 } from "./state";

export function Step2(props: { readonly sidebar: SidebarState<Base> }): JSX.Element {
  return <Step2CoverPoster state={createStep2(untrack(() => props.sidebar))} />;
}
