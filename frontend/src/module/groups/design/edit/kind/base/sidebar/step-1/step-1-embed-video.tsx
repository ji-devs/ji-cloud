// The first step of the Embed and Video editors: the theme and the background.
//
// Owns: entry/module/{embed,video}/edit/src/base/sidebar/step_1/dom.rs.
// Differs from the other design kinds: Continue can be off in the second step, so this one turns it on again
// (entry/module/video/edit/src/base/sidebar/step_1/dom.rs:7-8).
// Consumers: kinds/{embed,video}/edit/state.ts. Cases: ../step-3/step-3-embed-video.test.tsx.
import type { JSX } from "@solidjs/web";
import type { Mutable } from "../../../../../../../../lib/mutable";
import { createThemeBackground, type ThemeBackgroundBase } from "../../../../theme-background/state";
import { ThemeBackground } from "../../../../theme-background/theme-background";
import type { ContinueNext } from "../../continue-next";
import type { SidebarState } from "../state";
import type { Step1State } from "./state";

/** The part of a kind's base that this step uses. */
export type Step1EmbedVideoBase = ThemeBackgroundBase & { readonly canContinue: Mutable<boolean>; readonly continueNextFn: ContinueNext };

export interface Step1EmbedVideoProps {
  /** Read once. */
  readonly state: Step1State<SidebarState<Step1EmbedVideoBase>>;
}

export function Step1EmbedVideo(props: Step1EmbedVideoProps): JSX.Element {
  const { base, tabKind } = props.state.sidebar;
  base.canContinue.setNeq(true);
  base.continueNextFn.set(undefined);
  return <ThemeBackground state={createThemeBackground(base, tabKind)} />;
}
