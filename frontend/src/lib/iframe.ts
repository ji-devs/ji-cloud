// Frame messages between the asset editor, the asset player, module frames and the player popup
// (frontend/apps/crates/utils/src/iframe.rs).
//
// Owns: which window a message goes to (top, parent, the player, the editor), sending every message enum in the
// old bytes, and reading a MessageEvent as one receiver of the old build read it. Shapes, encoders and decoders are
// contract/wire/iframe's. Consumers: the module shells and kinds, pages/asset/edit, pages/asset/play, the player popup.
// Cases: iframe.test.ts (round trips against the goldens of contract/wire/fixtures/iframe-messages.json).
import {
  ASSESS_REVIEW_DEAL_PARAM,
  ASSESS_REVIEW_SEED_PARAM,
  assessReviewDealFromParams,
  assetPlayerToPlayerPopup,
  emptyMessage,
  envelope,
  iframeReceivers,
  jigToModulePlayerMessage,
  moduleToAssetEditorMessage,
  moduleToJigEditorMessage,
  moduleToJigPlayerMessage,
  tryDecode,
  type AssessReviewDeal,
  type AssetPlayerToPlayerPopup,
  type JigToModulePlayerMessage,
  type ModuleToAssetEditorMessage,
  type ModuleToJigEditorMessage,
  type ModuleToJigPlayerMessage,
  type Result,
  type Schema,
  type SchemaValue,
} from "../contract/index";
import { rethrowIfCrash, unwrapJi, unwrapOkJi } from "./crash";
import { onWindowCapture } from "./listen";
import { random } from "./random";
import { getParam, isParamBool } from "./routes";

/** URL parameter: the play session whose video playback a module frame reports (iframe.rs:16). */
export const VIDEO_PLAYBACK_SESSION_PARAM = "video_playback_session";
/** URL parameter: the frame waits for its module data in a message (iframe.rs:58). */
export const IFRAME_DATA_PARAM = "iframe_data";

/** Which window takes the messages for the player or the editor. */
export type IframeTarget = "Top" | "Parent";

/** The player is the parent frame, the editor the top window (iframe.rs:66-69); no code changes them. */
export const PLAYER_TARGET: IframeTarget = "Parent";
export const EDITOR_TARGET: IframeTarget = "Top";

/** What try_post_message_* gives: the exception of postMessage or of reading the window is the error. */
export type PostResult = Result<void, unknown>;

/** is_in_iframe (iframe.rs:86-91): compares the location objects, which works across origins. */
export function isInIframe(): boolean {
  return window.location !== window.parent.location;
}

/** should_get_iframe_data (iframe.rs:194-196). */
export function shouldGetIframeData(): boolean {
  return isParamBool(IFRAME_DATA_PARAM);
}

// ---------- sending ----------

/** serde_wasm_bindgen::to_value(msg).unwrap_ji() (iframe.rs:182-186, 224-228): the message as the old sender wrote it. */
export function encodeIframeMessage<T>(schema: Schema<T>, data: T): unknown {
  return unwrapOkJi(attempt(() => envelope("IframeAction", schema).encode({ data })));
}

function attempt<T>(run: () => T): Result<T, unknown> {
  try {
    return { ok: true, value: run() };
  } catch (error) {
    rethrowIfCrash(error);
    return { ok: false, error };
  }
}

function tryPost<T>(target: IframeTarget, schema: Schema<T>, data: T): PostResult {
  const win = attempt(() => (target === "Top" ? window.top : window.parent));
  if (!win.ok) return win;
  const receiver = unwrapJi(win.value);
  const message = encodeIframeMessage(schema, data);
  return attempt(() => receiver.postMessage(message, "*"));
}

/** IframeAction::new(message).try_post_message_to_parent(); IframeInit writes the same bytes. */
export function tryPostMessageToParent<T>(schema: Schema<T>, data: T): PostResult {
  return tryPost("Parent", schema, data);
}

/**
 * IframeAction::new(ModuleToJigPlayerMessage).try_post_message_to_player(), from a module player.
 * Legacy behavior: a module opened on its own posts to itself and succeeds, so callers never reach their error
 * branch (frontend/apps/crates/utils/src/iframe.rs:113-121, PB-Q-card-quiz-32).
 */
export function postToJigPlayer(message: ModuleToJigPlayerMessage): PostResult {
  return tryPost(PLAYER_TARGET, moduleToJigPlayerMessage, message);
}

/** IframeInit::empty().try_post_message_to_parent() / _to_player(): the frame is ready for its data. */
export function postReadyToPlayer(): PostResult {
  return tryPost(PLAYER_TARGET, emptyMessage, {});
}

/** IframeAction::new(ModuleToJigEditorMessage).try_post_message_to_editor(), from a module editor. */
export function postToJigEditor(message: ModuleToJigEditorMessage): PostResult {
  // Legacy behavior: the top window always exists, so the fallbacks for a failed post are never taken
  // (frontend/apps/crates/utils/src/iframe.rs:65-68, PB-Q-base-11).
  return tryPost(EDITOR_TARGET, moduleToJigEditorMessage, message);
}

/** IframeAction::new(ModuleToAssetEditorMessage).try_post_message_to_editor(), from a module editor. */
export function postToAssetEditor(message: ModuleToAssetEditorMessage): PostResult {
  return tryPost(EDITOR_TARGET, moduleToAssetEditorMessage, message);
}

/** AssetPlayerToPlayerPopup to the parent, from an asset player inside a popup. */
export function postToPlayerPopup(message: AssetPlayerToPlayerPopup): PostResult {
  return tryPost("Parent", assetPlayerToPlayerPopup, message);
}

/** The JIG player's message to the module frame it hosts, for that origin only (entry/asset/play/src/jig/actions.rs:480-497). */
export function postToModulePlayer(frame: Window, message: JigToModulePlayerMessage, targetOrigin: string): PostResult {
  const encoded = encodeIframeMessage(jigToModulePlayerMessage, message);
  return attempt(() => frame.postMessage(encoded, targetOrigin));
}

// ---------- receiving ----------

export type IframeReceiver = keyof typeof iframeReceivers;
type Decoded<K extends IframeReceiver> = SchemaValue<(typeof iframeReceivers)[K]["schema"]>;
/** What a receiver's handler gets: the enum inside the envelope, or the whole value for the bare home-iframe message. */
export type IframeMessage<K extends IframeReceiver> = Decoded<K> extends { data: infer D } ? D : Decoded<K>;

/** from_value::<IframeAction<..>>(evt.data()) of the named receiver: undefined when that receiver ignored the event. */
export function readIframeMessage<K extends IframeReceiver>(receiver: K, event: MessageEvent): IframeMessage<K> | undefined {
  const { schema, version } = iframeReceivers[receiver];
  const decoded = tryDecode<unknown>(schema, event.data, version);
  if (!decoded.ok) return undefined;
  // The schema of `receiver` made this value; only home-iframe has no envelope.
  const value = receiver === "home-iframe" ? decoded.value : (decoded.value as { data: unknown }).data;
  return value as IframeMessage<K>;
}

/** Hears one receiver's messages while the calling component lives. Only the page in `frame` is listened to; `frame` is asked at every message. */
export function useIframeListener<K extends IframeReceiver>(
  receiver: K,
  frame: () => HTMLIFrameElement | null | undefined,
  handler: (message: IframeMessage<K>) => void,
): void {
  onWindowCapture("message", (event) => {
    if (event.source === null || event.source !== frame()?.contentWindow) return;
    const message = readIframeMessage(receiver, event);
    if (message !== undefined) handler(message);
  });
}

// ---------- URL data ----------

/** AssessReviewDeal::from_url (iframe.rs:35-49) on the router URL. */
export function assessReviewDealFromUrl(): AssessReviewDeal | undefined {
  return assessReviewDealFromParams(getParam(ASSESS_REVIEW_DEAL_PARAM), getParam(ASSESS_REVIEW_SEED_PARAM));
}

/** Pauses a video with the JIG player, and lets it go on if it was playing, while the calling component lives. */
export function followPlayerPause(playback: VideoPlaybackReporter, video: { pause(): void; play(): void }): void {
  let isHeld = false;
  onWindowCapture("message", (event) => {
    const message = readIframeMessage("module-player-action", event);
    if (message === "Pause" && playback.isPlaying) {
      isHeld = true;
      video.pause();
    } else if (message === "Play" && isHeld) {
      isHeld = false;
      video.play();
    }
  });
}

/** VideoPlaybackReporter (iframe.rs:298-326): tells the JIG player when one video starts and stops. */
export class VideoPlaybackReporter {
  private readonly session: string | null = getParam(VIDEO_PLAYBACK_SESSION_PARAM);
  private readonly video: string = random.idString();
  private playing = false;

  get isPlaying(): boolean {
    return this.playing;
  }

  /** Reports a change only, and only in a frame whose URL names a session. */
  setPlaying(playing: boolean): void {
    if (this.playing === playing) return;
    this.playing = playing;
    if (this.session !== null) {
      postToJigPlayer({ VideoPlaybackChanged: { session: this.session, video: this.video, playing } });
    }
  }
}
