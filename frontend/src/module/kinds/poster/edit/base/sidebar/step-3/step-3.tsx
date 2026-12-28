// The third step's sidebar: what comes after the poster, and its instructions.
//
// Owns: render of entry/module/poster/edit/src/base/sidebar/step_3/dom.rs for this kind; the view is Cover's too.
// Consumers: ../../../state.ts. Cases: ../sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import type { SidebarState } from "../../../../../../groups/design/edit/kind/base/sidebar/state";
import { createStep3 } from "../../../../../../groups/design/edit/kind/base/sidebar/step-3/state-cover-poster";
import { Step3CoverPoster } from "../../../../../../groups/design/edit/kind/base/sidebar/step-3/step-3-cover-poster";
import type { Base } from "../../state";
import { PlaySettings } from "./play-settings/play-settings";

export function Step3(props: { readonly sidebar: SidebarState<Base> }): JSX.Element {
  return <Step3CoverPoster state={createStep3(untrack(() => props.sidebar))} PlaySettings={PlaySettings} />;
}
