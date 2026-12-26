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

// iframe.rs:16
/** Parameter of a module player's address: the play session that its video messages belong to. */
export const VIDEO_PLAYBACK_SESSION_PARAM = "video_playback_session";
// iframe.rs:58
/** Parameter of a module player's address: it waits for the module's content in a message, as in the preview of an editor. */
export const IFRAME_DATA_PARAM = "iframe_data";

/** Which window takes the messages for the player or the editor. */
export type IframeTarget = "Top" | "Parent";

// iframe.rs:66-69
/** The JIG player is the window right around a module player. */
export const PLAYER_TARGET: IframeTarget = "Parent";
/** The editor is the outermost window. */
export const EDITOR_TARGET: IframeTarget = "Top";

/** Whether a message was sent. The error is what the browser threw. That it was sent doesn't mean that anyone read it. */
export type PostResult = Result<void, unknown>;

// iframe.rs:86-91: compares the location objects, which works across origins
/** Whether this window is inside another one. */
export function isInIframe(): boolean {
  return window.location !== window.parent.location;
}

// iframe.rs:194-196
/** Whether this module player waits for its content in a message ({@link IFRAME_DATA_PARAM}). */
export function shouldGetIframeData(): boolean {
  return isParamBool(IFRAME_DATA_PARAM);
}

// ---------- sending ----------

// iframe.rs:182-186, 224-228
/** A message as it's sent, in its `{ data }` object. For code that has to call `postMessage` itself. */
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

/** Sends a message to the window around this one. For the messages below, use their own functions. */
export function tryPostMessageToParent<T>(schema: Schema<T>, data: T): PostResult {
  return tryPost("Parent", schema, data);
}

/**
 * Sends a message from a module player to the JIG player around it.
 *
 * Legacy behavior: a module opened on its own posts to itself and succeeds, so callers never reach their error
 * branch (frontend/apps/crates/utils/src/iframe.rs:113-121, PB-Q-card-quiz-32).
 */
export function postToJigPlayer(message: ModuleToJigPlayerMessage): PostResult {
  return tryPost(PLAYER_TARGET, moduleToJigPlayerMessage, message);
}

/** Says that this module player is ready: it listens, and can take its content. */
export function postReadyToPlayer(): PostResult {
  return tryPost(PLAYER_TARGET, emptyMessage, {});
}

/** Sends a message from a module editor to the sidebar of the JIG editor. */
export function postToJigEditor(message: ModuleToJigEditorMessage): PostResult {
  // Legacy behavior: the top window always exists, so the fallbacks for a failed post are never taken
  // (frontend/apps/crates/utils/src/iframe.rs:65-68, PB-Q-base-11).
  return tryPost(EDITOR_TARGET, moduleToJigEditorMessage, message);
}

/** Sends a message from a module editor to the editor around it. */
export function postToAssetEditor(message: ModuleToAssetEditorMessage): PostResult {
  return tryPost(EDITOR_TARGET, moduleToAssetEditorMessage, message);
}

/** Sends a message from a player to the popup it is shown in. */
export function postToPlayerPopup(message: AssetPlayerToPlayerPopup): PostResult {
  return tryPost("Parent", assetPlayerToPlayerPopup, message);
}

// entry/asset/play/src/jig/actions.rs:480-497
/**
 * Sends a message from the JIG player to the module player it shows.
 *
 * @param frame The window of the module's iframe.
 * @param targetOrigin The site the iframe must be showing. Otherwise the browser doesn't deliver the message.
 */
export function postToModulePlayer(frame: Window, message: JigToModulePlayerMessage, targetOrigin: string): PostResult {
  const encoded = encodeIframeMessage(jigToModulePlayerMessage, message);
  return attempt(() => frame.postMessage(encoded, targetOrigin));
}

// ---------- receiving ----------

/** The name of a place that listens, as in {@link iframeReceivers}. */
export type IframeReceiver = keyof typeof iframeReceivers;
type Decoded<K extends IframeReceiver> = SchemaValue<(typeof iframeReceivers)[K]["schema"]>;
/** What a receiver's handler gets: the enum inside the envelope, or the whole value for the bare home-iframe message. */
export type IframeMessage<K extends IframeReceiver> = Decoded<K> extends { data: infer D } ? D : Decoded<K>;

/**
 * Reads a message for one receiver, and gives `undefined` for anything that isn't one of its messages. It checks the
 * form only, not who sent it: compare `event.source`, or use {@link useIframeListener}, which does.
 */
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

// iframe.rs:35-49
/** The questions dealt to this module player, from its address. */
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

// iframe.rs:298-326
/** Tells the JIG player when one video starts and stops, so that the background music stops for it. */
export class VideoPlaybackReporter {
  private readonly session: string | null = getParam(VIDEO_PLAYBACK_SESSION_PARAM);
  private readonly video: string = random.idString();
  private playing = false;

  /** Whether the video plays, as last told. */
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
