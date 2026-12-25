// The frame of the open module (frontend/apps/crates/entry/asset/play/src/jig/dom.rs:233-303).
//
// Each instance is one frame element: the player makes a new one whenever the JIG or the open module is set, also to
// the same module, which starts it again. Consumers: jig-player. Cases: jig-player.test.tsx.
import type { JSX } from "@solidjs/web";
import { audioIframeMessenger } from "../../../../lib/audio/index";
import { routedOnSettled } from "../../../../lib/routed";
import { resetVideoPlayback } from "./actions";
import { moduleDeal } from "./assess-review";
import type { JigPlayerState } from "./state";
import { emptyModuleUrl, moduleUrl } from "./view";

export interface ModuleFrameProps {
  /** Read once. */
  state: JigPlayerState;
}

function frameUrl(state: JigPlayerState): string {
  const jig = state.jig.get();
  const active = state.activeModule.get();
  if (jig === null) return emptyModuleUrl();
  // A JIG without a cover may not have the module.
  const module = active === null ? undefined : jig.jigData.modules[active];
  if (module === undefined) return "";
  const { jigId, draftOrLive, videoSession } = state;
  return moduleUrl({ jigId, module, draftOrLive, videoSession, deal: moduleDeal(state.assessReview, module.stable_id) });
}

export function ModuleFrame(props: ModuleFrameProps): JSX.Element {
  const state = props.state;
  let iframe: HTMLIFrameElement | undefined;
  routedOnSettled(() => {
    if (iframe === undefined) return;
    const element = iframe;
    state.iframe = element;
    const stopAudio = audioIframeMessenger(element);
    resetVideoPlayback(state);
    element.src = frameUrl(state);
    return () => {
      stopAudio();
      if (state.iframe !== element) return;
      state.iframe = null;
      resetVideoPlayback(state);
    };
  });
  return <iframe ref={(element) => (iframe = element)} allow="autoplay; fullscreen" data-slot="iframe" />;
}
