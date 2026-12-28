// The page of a module player, from the empty shell to the end of the play, and the messages to and from the frame
// around it.
//
// Owns: render_page_body, render_iframe_wait_raw and render_player (components/src/module/_common/play/entry/dom.rs).
// External contract: the messages and their order. On mount: the ready message (IframeInit with no data) to the JIG
// player, ModuleAssist with nothing, and once playback starts Start, then ModuleAssist with the instructions. The
// editor's preview gets one ready message and answers with the module data.
// Consumers: kind/router.tsx. Cases: entry.test.tsx.
import type { JSX } from "@solidjs/web";
import { createSignal, Match, Show, Switch, untrack } from "solid-js";
import type { ModuleAssist, ModuleAssistUi, ModuleConfig, ModuleToJigPlayerMessage, WasmForm, WasmModuleAssist } from "../../../../contract/index";
import { audioMixer } from "../../../../lib/audio";
import { unwrapOkJi } from "../../../../lib/crash";
import { postReadyToPlayer, postToJigPlayer, readIframeMessage } from "../../../../lib/iframe";
import { isMoveKey, keyEventFromDom } from "../../../../lib/keyboard";
import { onCapture, onWindow, onWindowCapture } from "../../../../lib/listen";
import { moduleAssistHasContent } from "../../../../lib/module-body/body";
import { emitted, routedEffect, routedMemo, routedOnSettled } from "../../../../lib/routed";
import { isScreenshotUrl } from "../../../../lib/screenshot";
import { setResizeInfo } from "../../../../lib/stage";
import { ModulePageIframe } from "../../../../ui/module-page-iframe/module-page-iframe";
import { OverlayContainer } from "../../../../ui/overlay-container/overlay-container";
import { PageFailed } from "../../../../ui/page-message/page-message";
import { logInfo } from "../log";
import { Ending } from "./ending/ending";
import styles from "./entry.module.css";
import { LoadingBlock } from "./loading/loading";
import { ModulePlayButton } from "./module-play-button";
import { ModulePreload } from "./module-preload";
import { DEFAULT_MODULE_CONFIG, isTimeUp, setPlayPhase, startPlayback, TIME_UP, type GenericState, type ModuleEnding, type PlayBase, type PlayKind, type Ready } from "./state";

const LOG_OTHER_MESSAGE = "hmmm got other iframe message...";

export interface PageBodyProps<RawData, Mode, Step, Base extends PlayBase> {
  /** Read once. */
  readonly state: GenericState<RawData, Mode, Step, Base>;
}

export function PageBody<RawData, Mode, Step, Base extends PlayBase>(props: PageBodyProps<RawData, Mode, Step, Base>): JSX.Element {
  const { kind, opts, phase } = untrack(() => props.state);
  const waiting = () => {
    const now = phase.signal();
    return now.kind === "WaitingIframeRaw" ? now : undefined;
  };
  const ready = () => {
    const now = phase.signal();
    return now.kind === "Ready" ? now.ready : undefined;
  };

  // Arrow keys move the JIG player on, while the module loads too; the editor's preview has no use for them. An arrow key that the module itself used, as in a crossword, does not move the JIG player on.
  const usedKeys = new Set<string>();
  onWindow("keydown", ({ key, defaultPrevented }) => {
    if (defaultPrevented) usedKeys.add(key);
    else usedKeys.delete(key);
  });
  onWindowCapture("keyup", (event) => {
    const keyEvent = keyEventFromDom(event);
    const now = phase.get();
    if (now.kind === "Ready" && !now.ready.jigPlayer) return;
    if (!usedKeys.delete(event.key) && isMoveKey(keyEvent.key)) postToJigPlayer({ KeyEvent: keyEvent });
  });

  return (
    <Switch
      fallback={
        // Legacy behavior: components/src/module/_common/play/entry/dom.rs:28 (PB-AUD-009): the page kind of the
        // loading screen has no element in the players, so its shell is an unstyled inline element.
        <span>
          <Show when={waiting()} fallback={<LoadingBlock />}>
            {(now) => <IframeWaitRaw decodeRaw={kind.decodeRaw} onRaw={now().onRaw} />}
          </Show>
          <OverlayContainer host={{ "data-slot": "overlay" }} />
        </span>
      }
    >
      <Match when={phase.signal().kind === "Failed"}>
        <Show when={!isScreenshotUrl()} fallback={<NoPicture />}>
          <PageFailed onRetry={() => window.location.reload()} />
        </Show>
      </Match>
      <Match when={ready()}>
        {(now) => <PlayerPage kind={kind} ready={now()} skipPlay={opts.skipPlay === true} />}
      </Match>
    </Switch>
  );
}

/** External contract: the screenshot service saves no picture of a page that holds this element (backend/screenshot/index.js). */
function NoPicture(): JSX.Element {
  return <span ref={(element) => element.append(document.createElement("panic-message"))} />;
}

interface IframeWaitRawProps<RawData> {
  readonly decodeRaw: PlayKind<RawData, never, never, PlayBase>["decodeRaw"];
  readonly onRaw: (raw: RawData) => void;
}

/** Shows nothing while the frame waits for the module data from its parent. */
function IframeWaitRaw<RawData>(props: IframeWaitRawProps<RawData>): JSX.Element {
  onWindowCapture("message", (event: MessageEvent<unknown>) => {
    const message = event.data;
    // Any other message, the parent's audio answers included, is ignored.
    const raw = typeof message === "object" && message !== null ? props.decodeRaw(Reflect.get(message, "data")) : undefined;
    if (raw?.ok !== true) {
      logInfo(LOG_OTHER_MESSAGE);
      return;
    }
    logInfo("got iframe data!");
    props.onRaw(raw.value);
  });
  routedOnSettled(() => {
    unwrapOkJi(postReadyToPlayer());
  });
  return <span />;
}

interface PlayerPageProps<RawData, Mode, Step, Base extends PlayBase> {
  readonly kind: PlayKind<RawData, Mode, Step, Base>;
  readonly ready: Ready<Base>;
  readonly skipPlay: boolean;
}

function PlayerPage<RawData, Mode, Step, Base extends PlayBase>(props: PlayerPageProps<RawData, Mode, Step, Base>): JSX.Element {
  const [hasResizedOnce, setHasResizedOnce] = createSignal(false);
  const canRender = routedMemo(() => {
    if (!hasResizedOnce()) return false;
    props.kind.checkRender?.(props.ready.base);
    return true;
  });
  return (
    <ModulePageIframe
      host={{ "data-testid": "player.modulePage" }}
      legacy={props.kind.body.isLegacy}
      fontFamilies={props.ready.fontFamilies}
      onModuleResize={(info) => {
        setResizeInfo(info);
        setHasResizedOnce(true);
      }}
      main={
        <Show when={emitted(canRender)}>
          <Player kind={props.kind} ready={props.ready} skipPlay={props.skipPlay} />
        </Show>
      }
      overlay={<OverlayContainer host={{ "data-slot": "overlay" }} />}
    />
  );
}

/** The module and the messages of its play (render_player). */
function Player<RawData, Mode, Step, Base extends PlayBase>(props: PlayerPageProps<RawData, Mode, Step, Base>): JSX.Element {
  const { View, base, jigPlayer, skipPlay } = untrack(() => ({ View: props.kind.View, ...props.ready, skipPlay: props.skipPlay }));

  if (jigPlayer) {
    onWindowCapture("message", (event) => {
      // A module opened as the page itself hears its own messages.
      if (event.source === window) return;
      // Only the JIG player speaks to a module, not a frame inside it.
      if (event.source !== null && event.source !== window.parent) return;
      const message = readIframeMessage("module-player-action", event);
      if (message === undefined) {
        logInfo(LOG_OTHER_MESSAGE);
      } else if (message === "Play" || message === "Pause") {
        base.handlePause?.(message === "Pause");
      } else if (message === "TimerDone") {
        // An end that was already sent stays, and a module with its own navigation still has to move on by it.
        const isOwn = base.getModuleConfig?.().navigation_handler === "Module";
        if (!isOwn && typeof base.playPhase.get() === "string") setPlayPhase(base.playPhase, TIME_UP);
      } else if (typeof message === "object" && "ModuleAssistDone" in message) {
        // The instructions are done: the play begins. Later assistance is the kind's own.
        if (base.playPhase.get() === "PreStart") setPlayPhase(base.playPhase, "Playing");
        else base.handleModuleAssistEnded?.(message.ModuleAssistDone);
      } else {
        base.handleNavigation?.(message);
      }
    });
    // The ready message goes out first (after_inserted), then what the effects below post: effects apply in the order
    // they are made, and before any onSettled when the player is made by a later update than the page's first.
    routedEffect(
      () => undefined,
      () => {
        unwrapOkJi(postReadyToPlayer());
      },
    );
  }

  // The JIG player clears the assistance of the activity before by itself, so there is nothing to send without feedback.
  routedEffect(
    () => base.feedback?.signal() ?? null,
    (feedback) => {
      // After the time ran out, the JIG player's own window is all there is to answer.
      if (feedback === null || isTimeUp(base.playPhase)) return;
      if (jigPlayer) postToJigPlayer(moduleAssistMessage(feedback, "Feedback"));
      // Nobody shows it, so it is over at once.
      else base.handleModuleAssistEnded?.("Feedback");
    },
  );

  return (
    <span class={styles["contents"]} data-slot="main">
      <View base={base} />
      {/* Legacy behavior: components/src/module/_common/play/entry/dom.rs:199 (PB-Q-base-19): a page that is being
          photographed never starts, so it posts no Start. */}
      <Show when={!isScreenshotUrl()}>
        <PhaseLayer base={base} jigPlayer={jigPlayer} skipPlay={skipPlay} />
      </Show>
    </span>
  );
}

interface PhaseLayerProps {
  readonly base: PlayBase;
  readonly jigPlayer: boolean;
  readonly skipPlay: boolean;
}

/** What each phase shows over the module, and the Start of the play. */
function PhaseLayer(props: PhaseLayerProps): JSX.Element {
  const { base, jigPlayer, skipPlay } = untrack(() => ({ ...props }));
  // The instructions as they were when the player was made (dom.rs:145).
  const moduleAssist = base.getModuleAssist?.() ?? null;

  routedEffect(
    () => base.playPhase.signal(),
    (phase) => {
      if (phase !== "PreStart") return;
      if (!jigPlayer) {
        // Nobody shows its instructions, so the play begins at once.
        setPlayPhase(base.playPhase, "Playing");
        return;
      }
      unwrapOkJi(postToJigPlayer({ Start: [moduleConfigMessage(base.getModuleConfig?.() ?? DEFAULT_MODULE_CONFIG), base.stableModuleId] }));
      if (moduleAssist !== null && moduleAssistHasContent(moduleAssist)) postToJigPlayer(moduleAssistMessage(moduleAssist, "Instructions"));
      else setPlayPhase(base.playPhase, "Playing");
    },
  );

  const ending = (): { readonly Ending: ModuleEnding | null } | undefined => {
    const phase = base.playPhase.signal();
    return typeof phase === "object" ? phase : undefined;
  };
  return (
    <Switch>
      <Match when={base.playPhase.signal() === "Preload"}>
        <ModulePreload />
      </Match>
      <Match when={base.playPhase.signal() === "Init"}>
        <PlayButtonLayer base={base} skipPlay={skipPlay} />
      </Match>
      <Match when={ending()} keyed>
        {(phase) => <Ending kind={phase.Ending} />}
      </Match>
    </Switch>
  );
}

function PlayButtonLayer(props: { readonly base: PlayBase; readonly skipPlay: boolean }): JSX.Element {
  const canStart = (): boolean => untrack(() => audioMixer.contextAvailable() || props.skipPlay);
  // The sound may also be unlocked later, by a click in the window around this one.
  routedEffect(
    () => audioMixer.contextAvailableSignal() || props.skipPlay,
    (isReady) => {
      if (isReady) startPlayback(props.base);
    },
  );
  // The old <module-play-button> of a module that starts at once was gone before it rendered: its icons are not loaded.
  if (canStart()) return null;
  return <ModulePlayButton host={{ ref: onCapture("click", () => startPlayback(props.base)) }} />;
}

/** ModuleConfig as the wasm build writes it. */
function moduleConfigMessage(config: ModuleConfig): WasmForm<ModuleConfig> {
  return { navigation_handler: config.navigation_handler, timer: config.timer ?? undefined };
}

function moduleAssistMessage(assist: ModuleAssist | ModuleAssistUi, type: "Instructions" | "Feedback"): ModuleToJigPlayerMessage {
  const value: WasmModuleAssist = {
    text: assist.text ?? undefined,
    audio: assist.audio ?? undefined,
    always_show: "always_show" in assist ? assist.always_show : false,
  };
  return { ModuleAssist: [value, type] };
}
