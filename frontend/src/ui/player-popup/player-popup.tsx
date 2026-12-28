// The asset player over the whole page, in a frame, with an X that the player itself can hide.
//
// Owns: components/src/player_popup and elements/src/core/player-popup/player-popup.ts. Consumers: the gallery, the
// module editor's preview, the asset cards, the playlist and course players. Cases: player-popup.test.tsx.
// External contract: the frame's AssetPlayerToPlayerPopup messages (contract/wire/iframe "player-popup").
import type { JSX } from "@solidjs/web";
import { createSignal, Show } from "solid-js";
import type { AssetId, CourseUnitId, ModuleId } from "../../contract/index";
import { defaultPlayerOptionsFromId, isPreview, type AssetPlayerOptions } from "../../lib/asset";
import { createAsyncLoader } from "../../lib/async-loader";
import { panic } from "../../lib/crash";
import { useIframeListener } from "../../lib/iframe";
import { onCapture } from "../../lib/listen";
import { emitted, routedMemo, routedOnSettled } from "../../lib/routed";
import { SETTINGS } from "../../lib/settings";
import { FaButton } from "../fa-button/fa-button";
import { hostAttrs, type HostProps } from "../host";
import styles from "./player-popup.module.css";
import { iframeSignedUrl, loadPlayerUrl } from "./signed-url";

const STR_PREVIEW_MODE = "Preview mode";

type PopupSize = "aspect-ratio" | "full-screen";

export interface PlayerPopupProps {
  /** A resource has no player: a crash (PB-Q-asset-play-46). This and the other data props are read once. */
  assetId: AssetId;
  /** The JIG module to start at. */
  moduleId?: ModuleId | undefined;
  /** The course unit to start at. */
  unitId?: CourseUnitId | undefined;
  /** Default: the published asset with the default options of its player (lib/asset). */
  playerOptions?: AssetPlayerOptions | undefined;
  /** new_signed_url: the player's URL when the caller has it; else it is loaded. */
  signedUrl?: string | undefined;
  /** The X, or the player asking to be closed. The caller unmounts the popup. */
  onClose: () => void;
  host?: HostProps | undefined;
}

export function PlayerPopup(props: PlayerPopupProps): JSX.Element {
  // The options and size of a resource are a crash, so both are computed in routed bodies.
  const options = routedMemo<AssetPlayerOptions>(() => props.playerOptions ?? defaultPlayerOptionsFromId(props.assetId));
  const size = routedMemo<PopupSize>(() => {
    options();
    if ("jigId" in props.assetId) return "aspect-ratio";
    return "resourceId" in props.assetId ? panic("internal error: entered unreachable code") : "full-screen";
  });
  return <Show when={emitted(size)}>{(value) => <Popup {...props} size={value()} options={emitted(options)} />}</Show>;
}

function Popup(props: PlayerPopupProps & { size: PopupSize; options: AssetPlayerOptions | undefined }): JSX.Element {
  const host = hostAttrs("PlayerPopup", styles["host"], () => props.host);
  const [loadedUrl, setLoadedUrl] = createSignal<string>();
  const [isCloseShown, setIsCloseShown] = createSignal(true);
  const url = () => props.signedUrl ?? loadedUrl();
  const loader = createAsyncLoader();
  routedOnSettled(() => {
    const { options, assetId, moduleId, unitId } = props;
    if (props.signedUrl !== undefined || options === undefined) return;
    loader.load(async (run, client) => {
      setLoadedUrl(await loadPlayerUrl({ assetId, moduleId, unitId, options }, SETTINGS.remoteTarget, client, run));
    });
  });
  // Not cancelled on removal: the task held the popup and so its loader (components/src/player_popup/state.rs:128), and a
  // request that fails after the popup closed still shows its toast.
  routedOnSettled(lockBodyScroll);
  return (
    <span {...host} data-testid="player.popup" data-size={props.size}>
      <div class={styles["iframeWrapper"]}>
        <Show when={props.options !== undefined && isPreview(props.options)}>
          <div class={styles["preview"]}>{STR_PREVIEW_MODE}</div>
        </Show>
        <Show when={url()}>{(signedUrl) => <PlayerFrame url={signedUrl()} onClose={props.onClose} onCloseShown={setIsCloseShown} />}</Show>
        <Show when={isCloseShown()}>
          <FaButton icon="fa-light fa-xmark" testId="player.popupClose" host={{ "data-slot": "close", ref: onCapture("click", () => props.onClose()) }} />
        </Show>
      </div>
    </span>
  );
}

function PlayerFrame(props: { url: string; onClose: () => void; onCloseShown: (shown: boolean) => void }): JSX.Element {
  let frame: HTMLIFrameElement | undefined;
  useIframeListener("player-popup", () => frame, (message) => {
    if (message === "Close") props.onClose();
    else props.onCloseShown(message.CloseButtonShown);
  });
  return (
    <iframe
      ref={(element) => {
        frame = element;
      }}
      data-slot="iframe"
      style={{ border: "0" }}
      allow="autoplay; fullscreen; microphone"
      src={iframeSignedUrl(props.url, SETTINGS.remoteTarget)}
    />
  );
}

let stylesheet: HTMLStyleElement | undefined;

/** Keeps the page behind the popup from scrolling; one rule per open popup (player-popup.ts:88-100). */
function lockBodyScroll(): () => void {
  if (stylesheet === undefined) {
    stylesheet = document.createElement("style");
    document.head.appendChild(stylesheet);
  }
  const { sheet } = stylesheet;
  sheet?.insertRule("body { overflow: hidden !important; }");
  return () => sheet?.deleteRule(0);
}
