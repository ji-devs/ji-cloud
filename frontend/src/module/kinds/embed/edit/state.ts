// The Embed editor as the edit shell takes it.
//
// Owns: entry/module/embed/edit/src/state.rs (create_state) and the kind's strategy object.
// Consumers: entries/module/embed/edit. Cases: state.test.ts.
import { createComponent } from "@solidjs/web";
import type { AssetId, ModuleId } from "../../../../contract/index";
import { initFromRaw, type DesignEditKind } from "../../../groups/design/edit/kind/base/actions";
import { MainEmbedVideo, MainEmbedVideoBackground } from "../../../groups/design/edit/kind/base/main/main-embed-video";
import { Sidebar } from "../../../groups/design/edit/kind/base/sidebar/sidebar";
import type { SidebarState } from "../../../groups/design/edit/kind/base/sidebar/state";
import { createStep1 } from "../../../groups/design/edit/kind/base/sidebar/step-1/state";
import { Step1EmbedVideo } from "../../../groups/design/edit/kind/base/sidebar/step-1/step-1-embed-video";
import { createStep3 } from "../../../groups/design/edit/kind/base/sidebar/step-3/state-embed-video";
import { Step3EmbedVideo } from "../../../groups/design/edit/kind/base/sidebar/step-3/step-3-embed-video";
import { createState as createDesignState } from "../../../groups/design/edit/kind/state";
import type { GenericState } from "../../../shell/edit/entry/state";
import type { ModuleEditStrategy } from "../../../shell/edit/entry/strategy";
import { startEditor } from "../../../shell/edit/kind/start";
import { embedBody, type Mode, type RawData, type Step } from "../body";
import { Step2 } from "./base/sidebar/step-2/step-2";
import { createBase, type Base } from "./base/state";
import * as debug from "./debug";

interface StepProps {
  readonly sidebar: SidebarState<Base>;
}

const STEPS = {
  One: (props: StepProps) => createComponent(Step1EmbedVideo, { state: createStep1(props.sidebar) }),
  Two: Step2,
  Three: (props: StepProps) => createComponent(Step3EmbedVideo, { state: createStep3(props.sidebar, "content") }),
};

const KIND: DesignEditKind<RawData, Step, Base> = {
  debugStep: () => debug.settings().step,
  createBase,
  Main: MainEmbedVideo,
  MainBackground: MainEmbedVideoBackground,
  Sidebar: (props) => createComponent(Sidebar<SidebarState<Base>>, { state: props.state, steps: STEPS }),
};

export const embedEditStrategy: ModuleEditStrategy<RawData, Mode, Step, Base> = {
  body: embedBody,
  initFromRaw: (args) => initFromRaw(KIND, args),
};

export function createState(assetId: AssetId, moduleId: ModuleId): GenericState<RawData, Mode, Step, Base> {
  return createDesignState(embedEditStrategy, debug, assetId, moduleId);
}

/** The bundle's start (lib.rs main_js). */
export function startEmbedEdit(): Promise<void> {
  return startEditor({ kind: "Embed", createState });
}
