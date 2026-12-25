// The JIG player: one module at a time in a frame, with the bars, indicators, popups and sidebar around it
// (frontend/apps/crates/entry/asset/play/src/jig/dom.rs).
//
// Owns: the page element, the window listeners and the parts' order. What happens is jig/actions, what shows is
// jig/view. Consumers: pages/asset/play/router. Cases: jig-player.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { JigId, JigPlayerOptions, ModuleId } from "../../../../contract/index";
import { index } from "../../../../lib/crash";
import { isRtl } from "../../../../lib/direction";
import { isInIframe, useIframeListener } from "../../../../lib/iframe";
import { keyEventFromDom } from "../../../../lib/keyboard";
import { onCapture, onWindowCapture } from "../../../../lib/listen";
import { moduleKindHasScoring } from "../../../../lib/module-kind";
import { emitted, routedEffect, routedMemo, routedOnCleanup } from "../../../../lib/routed";
import { ImgUi } from "../../../../ui/img-ui/img-ui";
import { MainEmpty } from "../../../../ui/main-empty/main-empty";
import {
  disposePlayer,
  dropAssistAudio,
  loadData,
  navigateBackOrHandle,
  navigateForwardOrHandle,
  navigateFromKeyboardEvent,
  onModuleMessage,
  setTimerPaused,
  showAssist,
  skipsIndex,
  toggleBackgroundAudio,
  togglePaused,
} from "./actions";
import { browserEnv } from "./browser-env";
import { DoneDialog } from "./done-dialog";
import type { JigPlayerEnv } from "./env";
import { FullScreenButton } from "./full-screen-button";
import { JigPlayBackgroundMusic } from "./jig-play-background-music";
import { JigPlayLanding } from "./jig-play-landing";
import { JigPlayMoveButton } from "./jig-play-move-button";
import { JigPlayPlayPause } from "./jig-play-play-pause";
import { JigPlayPointsIndicator } from "./jig-play-points-indicator";
import { JigPlayProgressBar } from "./jig-play-progress-bar";
import { LoginDialog } from "./login-dialog";
import { ModuleAssist } from "./module-assist";
import { ModuleFrame } from "./module-frame";
import { Sidebar } from "./sidebar/sidebar";
import { createJigPlayerState, type JigPlayerState } from "./state";
import { TimeIndicator } from "./time-indicator";
import { TimeUpDialog } from "./time-up-dialog";
import { isLegacyJig, isModuleValid, progressPercent } from "./view";

const STR_EMPTY = "Oops! Looks like you have some empty content in your deck!";

export interface JigPlayerProps {
  /** Every prop is read once: the router makes a new player for another URL. */
  jigId: JigId;
  /** The module to open first; null for the first of the JIG. */
  moduleId: ModuleId | null;
  options: JigPlayerOptions;
  /** For tests. */
  env?: JigPlayerEnv | undefined;
}

export function JigPlayer(props: JigPlayerProps): JSX.Element {
  const state = createJigPlayerState(props.jigId, props.moduleId, props.options, props.env ?? browserEnv);
  loadData(state);
  routedOnCleanup(() => disposePlayer(state));
  followState(state);
  listenToWindow(state);

  // Both are new values whenever the JIG or the open module is set, also to the same one: the frame and the points
  // indicator are then made again, which starts the module again.
  const frame = routedMemo(() => ({ isValid: isModuleValid(state.jig.signal(), state.activeModule.signal()) }));
  const pointsIndicator = routedMemo(() => {
    if (!state.scoring.signal()) return undefined;
    const jig = state.jig.signal();
    const active = state.activeModule.signal();
    // Legacy behavior: an open module that the JIG does not have crashes the page while scoring is on
    // (frontend/apps/crates/entry/asset/play/src/jig/dom.rs:509, PB-Q-asset-play-22).
    return { hasScoring: jig !== null && active !== null && moduleKindHasScoring(index(jig.jigData.modules, active).kind) };
  });
  const done = routedMemo(() => (state.done.signal() ? { isDone: true } : undefined));
  const isTimeUp = routedMemo(() => state.timer.signal()?.time.signal() === 0 && !state.done.signal());
  const progress = routedMemo(() => {
    state.assessReviewVersion.signal();
    const jig = state.jig.signal();
    return jig === null ? 0 : progressPercent(jig.jigData.modules.length, state.activeModule.signal(), (at) => skipsIndex(state, at));
  });
  // Legacy behavior: shown also when every module before the open one is skipped, and then it does nothing
  // (frontend/apps/crates/entry/asset/play/src/jig/dom.rs:444-453, PB-Q-asset-play-50).
  const showsBack = (): boolean => state.jig.signal() !== null && (state.activeModule.signal() ?? 0) !== 0;

  return (
    <JigPlayLanding
      rtl={isRtl(state.direction.signal())}
      paused={state.paused.signal()}
      isLegacy={isLegacyJig(state.jig.signal())}
      inIframe={isInIframe()}
      sidebar={
        <Show when={!state.isStudent}>
          <Sidebar player={state} />
        </Show>
      }
      indicators={
        <>
          <Show when={state.scoring.signal()}>
            <div style={{ display: "contents" }}>
              <Show when={emitted(pointsIndicator)} keyed>
                {({ hasScoring }) => <JigPlayPointsIndicator hidden={!hasScoring} value={state.points.signal() * 100} />}
              </Show>
            </div>
          </Show>
          <Show when={state.timer.signal()} keyed>
            {(timer) => <TimeIndicator timer={timer} />}
          </Show>
        </>
      }
      fullScreen={
        <Show when={document.fullscreenEnabled}>
          <FullScreenButton state={state} />
        </Show>
      }
      background={
        <Show when={(state.jig.signal()?.jigData.audioBackground ?? null) !== null}>
          <JigPlayBackgroundMusic playing={state.bgAudioPlaying.signal()} host={{ ref: onCapture("click", () => toggleBackgroundAudio(state)) }} />
        </Show>
      }
      message={
        <Show when={emitted(frame)?.isValid === false}>
          <MainEmpty message={STR_EMPTY} host={{ "data-slot": "message" }} />
        </Show>
      }
      iframe={
        <Show when={emitted(frame)} keyed>
          {({ isValid }) => (
            <Show when={isValid}>
              <ModuleFrame state={state} />
            </Show>
          )}
        </Show>
      }
      moduleAssist={
        <Show when={state.moduleAssist.signal()} keyed>
          {(assist) => <ModuleAssist state={state} assist={assist} />}
        </Show>
      }
      playPauseButton={
        <>
          {/* Legacy behavior: a large play button that no slot shows still loads its image
              (frontend/apps/crates/entry/asset/play/src/jig/dom.rs:426-428, PB-Q-asset-play-15, PB-AUD-008). */}
          <span style={{ display: "none" }}>
            <ImgUi path="entry/jig/play/play.svg" />
          </span>
          <JigPlayPlayPause mode={state.paused.signal() ? "play" : "pause"} host={{ ref: onCapture("click", () => togglePaused(state)) }} />
        </>
      }
      back={
        <JigPlayMoveButton
          kind="back"
          host={{ style: { display: showsBack() ? undefined : "none" }, ref: onCapture("click", () => navigateBackOrHandle(state)) }}
        />
      }
      progress={<JigPlayProgressBar percent={emitted(progress)} />}
      forward={<JigPlayMoveButton kind="forward" testId="player.forward" host={{ ref: onCapture("click", () => navigateForwardOrHandle(state)) }} />}
      dialog={
        <>
          <Show when={emitted(done)} keyed>
            {(_done) => <DoneDialog state={state} />}
          </Show>
          <Show when={emitted(isTimeUp) === true}>
            <TimeUpDialog state={state} />
          </Show>
          <Show when={state.loginPopupShown.signal()}>
            <LoginDialog />
          </Show>
        </>
      }
    />
  );
}

/** What follows from a change of the state without being shown. The order is the order the changes take effect in. */
function followState(state: JigPlayerState): void {
  routedEffect(
    () => state.jig.signal(),
    (jig) => {
      if (jig === null) return;
      // External contract: the event and property names are read in the analytics.
      state.env.trackEvent("Jig Play", {
        [state.isStudent ? "IsStudent" : "IsTeacher"]: "Yes",
        "Jig ID": jig.id,
        "Jig Name": jig.jigData.displayName,
      });
    },
  );
  routedEffect(
    () => state.activeModule.signal(),
    () => {
      state.started.setNeq(false);
      state.moduleAssist.set(null);
      state.moduleAssistVisible.setNeq(false);
    },
  );
  const hasTimer = routedMemo(() => state.timer.signal() !== null);
  const started = routedMemo(() => state.started.signal());
  routedEffect(
    // The assist opens once the module has started, again when its first timer starts, and for every new assist.
    // Another timer does not open it again.
    () => ({ assist: state.moduleAssist.signal(), hasTimer: hasTimer(), started: started() }),
    (now) => {
      if (now.started && now.assist !== null) showAssist(state, true);
      // It only ever opens here. Closing it here would race with the pause button.
      else dropAssistAudio(state);
    },
  );
  routedEffect(
    () => state.done.signal(),
    (isDone) => {
      if (isDone) setTimerPaused(state, true);
    },
  );
}

function listenToWindow(state: JigPlayerState): void {
  // Legacy behavior: a message is taken from any window, but for the one about videos
  // (frontend/apps/crates/entry/asset/play/src/jig/dom.rs:149-165, PB-Q-asset-play-32).
  useIframeListener("jig-player", (message, event) => {
    if (typeof message === "object" && "VideoPlaybackChanged" in message) {
      const frame = state.iframe?.contentWindow ?? null;
      if (event.source === null || event.source !== frame) return;
    }
    onModuleMessage(state, message);
  });
  // Legacy behavior: one listener belongs to the back button and one to the forward button, so an arrow key moves by
  // two modules (frontend/apps/crates/entry/asset/play/src/jig/dom.rs:456-458,470-472, PB-Q-asset-play-01).
  const onKeyUp = (event: KeyboardEvent): void => navigateFromKeyboardEvent(state, keyEventFromDom(event));
  onWindowCapture("keyup", (event) => onKeyUp(event));
  onWindowCapture("keyup", (event) => onKeyUp(event));
}
