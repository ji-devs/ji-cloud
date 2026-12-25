// The audio of a page: background music, feedback sounds and module audio, through one mixer per window
// (frontend/apps/crates/components/src/audio/mixer/mixer.rs).
//
// Owns: the mixer's public calls (audioMixer), the handles of playing sounds, the ended callbacks, the frames
// whose audio this window plays, and the feedback settings of the JIG. A window either plays the audio itself
// (mixer-top) or passes every message to its parent (mixer-iframe): the module players do the second, because a
// browser unlocks audio per window and only the player's own play button is clicked.
// External contract: the frame messages (contract/wire/audio-mixer). A handle is a Rust value with a Drop there; here
// its owner calls `drop()`, and a handle nobody drops keeps one of the pool's ten elements.
// Consumers: pages/asset/play, module/shell/play, every player, the JIG editor's audio settings, ui/player-button.
// Cases: audio/mixer.test.ts.
import {
  audioMixerReceivers,
  tryDecode,
  type AudioFeedbackNegative,
  type AudioFeedbackPositive,
  type AudioHandleId,
  type AudioMessageFromTop,
  type AudioMessageToTop,
  type JigData,
} from "../../contract/index";
import { unwrapJi } from "../crash";
import { REMOTE_TARGET } from "../env";
import { random } from "../random";
import { AUDIO_FEEDBACK_NEGATIVE, AUDIO_FEEDBACK_NEGATIVE_DEFAULT, AUDIO_FEEDBACK_POSITIVE, AUDIO_FEEDBACK_POSITIVE_DEFAULT } from "./feedback";
import { AudioMixerIframe, encodeFromTop } from "./mixer-iframe";
import { AudioMixerTop } from "./mixer-top";
import { type AudioPath } from "./path";

/** Delay before a new mixer asks whether the audio is unlocked (mixer.rs:218-224). */
export const BROADCAST_REQUEST_DELAY_MS = 0;

/** A sound that was started. */
export interface AudioHandle {
  readonly id: AudioHandleId;
  pause(): void;
  play(): void;
  /** Drop for AudioHandle: stops the sound and forgets its ended callback. Later calls do nothing. */
  drop(): void;
}

/** The part of a JIG the mixer reads. */
export type JigAudioEffects = Pick<JigData, "audioEffects">;

interface StashedCallback {
  ended: () => void;
  /** The callback was dropped without running. */
  dropped?: (() => void) | undefined;
}

interface FrameEntry {
  readonly iframe: HTMLIFrameElement;
  readonly handles: AudioHandleId[];
}

let iframeAudio = false;

/**
 * The `iframe_audio` cargo feature, which the players of every module kind have and no other bundle: a module
 * player's entry calls this before anything plays.
 */
export function enableIframeAudio(): void {
  iframeAudio = true;
}

/** use_iframe_audio (mixer.rs:635-641): a local module player opened on its own plays by itself. */
function useIframeAudio(): boolean {
  if (REMOTE_TARGET === "local" && window === window.top) return false;
  return iframeAudio;
}

class Mixer {
  private readonly kind: AudioMixerTop | AudioMixerIframe;
  private readonly callbacks = new Map<AudioHandleId, StashedCallback>();
  readonly iframes: FrameEntry[] = [];
  private contextAvailable = false;
  // Legacy behavior: the JIG's background is not among the settings
  // (frontend/apps/crates/components/src/audio/mixer/mixer.rs:450-480, PB-Q-base-28).
  private positive: readonly AudioFeedbackPositive[] = AUDIO_FEEDBACK_POSITIVE;
  private negative: readonly AudioFeedbackNegative[] = AUDIO_FEEDBACK_NEGATIVE;

  constructor() {
    this.listenToFrames();
    setTimeout(() => this.run("BroadcastContextAvailable"), BROADCAST_REQUEST_DELAY_MS);
    this.kind = useIframeAudio() ? new AudioMixerIframe(this) : new AudioMixerTop(this);
  }

  private listenToFrames(): void {
    const { schema, version } = audioMixerReceivers["mixer-top"];
    window.addEventListener("message", (event) => {
      if (event.source === null || event.source === window) return;
      const decoded = tryDecode(schema, event.data, version);
      if (decoded.ok) this.runFromIframe(decoded.value.data, event.source);
    });
  }

  isContextAvailable(): boolean {
    return this.contextAvailable;
  }

  setContextAvailable(available: boolean): void {
    this.contextAvailable = available;
  }

  setFromJig(jig: JigAudioEffects): void {
    const { feedbackPositive, feedbackNegative } = jig.audioEffects;
    this.positive = feedbackPositive.length > 0 ? [...feedbackPositive] : AUDIO_FEEDBACK_POSITIVE_DEFAULT;
    this.negative = feedbackNegative.length > 0 ? [...feedbackNegative] : AUDIO_FEEDBACK_NEGATIVE_DEFAULT;
  }

  randomPositive(): AudioFeedbackPositive {
    return unwrapJi(random.choose(this.positive));
  }

  randomNegative(): AudioFeedbackNegative {
    return unwrapJi(random.choose(this.negative));
  }

  start(path: AudioPath, options: { isLoop: boolean; settleOnError: boolean }, callback: (id: AudioHandleId) => StashedCallback): AudioHandleId {
    const id = random.idString();
    this.callbacks.set(id, callback(id));
    this.run({ Play: { url: path.url, auto_play: true, is_loop: options.isLoop, settle_on_error: options.settleOnError, handle_id: id } });
    return id;
  }

  donePlaying(id: AudioHandleId): void {
    const callback = this.callbacks.get(id);
    if (callback === undefined) {
      this.messageAllIframes({ DonePlaying: id });
      return;
    }
    this.callbacks.delete(id);
    callback.ended();
  }

  messageAllIframes(message: AudioMessageFromTop): void {
    for (const { iframe } of [...this.iframes]) {
      const frame = unwrapJi(iframe.contentWindow);
      frame.postMessage(encodeFromTop(message), "*");
    }
  }

  private runFromIframe(message: AudioMessageToTop, source: MessageEventSource): void {
    if (typeof message === "object") {
      if ("Play" in message) {
        this.frameOf(source).handles.push(message.Play.handle_id);
      } else if ("HandleDropped" in message) {
        const { handles } = this.frameOf(source);
        const at = handles.indexOf(message.HandleDropped);
        if (at !== -1) handles.splice(at, 1);
      }
    }
    this.run(message);
  }

  /**
   * Legacy behavior: a sound from a frame that is not registered here crashes
   * (frontend/apps/crates/components/src/audio/mixer/mixer.rs:285-306, PB-Q-base-27).
   */
  private frameOf(source: MessageEventSource): FrameEntry {
    return unwrapJi(this.iframes.find(({ iframe }) => iframe.contentWindow !== null && iframe.contentWindow === source));
  }

  run(message: AudioMessageToTop): void {
    if (typeof message === "object" && "HandleDropped" in message) {
      const callback = this.callbacks.get(message.HandleDropped);
      this.callbacks.delete(message.HandleDropped);
      callback?.dropped?.();
    }
    this.kind.runAudioMessage(message);
  }
}

// AUDIO_MIXER is a thread_local: made at its first use, not when the page's code loads.
let instance: Mixer | undefined;

function mixer(): Mixer {
  instance ??= new Mixer();
  return instance;
}

function handleOf(id: AudioHandleId): AudioHandle {
  let dropped = false;
  return {
    id,
    pause: () => {
      if (!dropped) mixer().run({ PauseHandleCalled: id });
    },
    play: () => {
      if (!dropped) mixer().run({ PlayHandleCalled: id });
    },
    drop: () => {
      if (dropped) return;
      dropped = true;
      mixer().run({ HandleDropped: id });
    },
  };
}

const NO_CALLBACK = (): StashedCallback => ({ ended: () => undefined });
const PLAY_ONCE = { isLoop: false, settleOnError: false };

/** The outcome of playUntilEnded: the sound ended or could not play ("ended"), or its handle was dropped first. */
export type PlayOutcome = "ended" | "dropped";

export const audioMixer = {
  /** Whether the audio is unlocked, as last heard. */
  contextAvailable: (): boolean => mixer().isContextAvailable(),

  /** Takes the feedback sounds of the JIG; none chosen means the default ones. */
  setFromJig: (jig: JigAudioEffects): void => mixer().setFromJig(jig),

  getRandomPositive: (): AudioFeedbackPositive => mixer().randomPositive(),
  getRandomNegative: (): AudioFeedbackNegative => mixer().randomNegative(),

  /** Plays once; nothing to hold on to. */
  playOneshot(path: AudioPath): void {
    audioMixer.playOneshotOnEnded(path, () => undefined);
  },

  playOneshotOnEnded(path: AudioPath, onEnded: () => void): void {
    mixer().start(path, PLAY_ONCE, (id) => ({
      ended: () => {
        mixer().run({ HandleDropped: id });
        onEnded();
      },
    }));
  },

  /** Plays until the handle is dropped or the sound ends; the caller keeps the handle. */
  play: (path: AudioPath, isLoop: boolean): AudioHandle => handleOf(mixer().start(path, { isLoop, settleOnError: false }, NO_CALLBACK)),

  /** `onEnded` runs at most once, and not after the handle was dropped; with `settleOnError` also for a sound that cannot play. */
  playOnEnded: (path: AudioPath, isLoop: boolean, onEnded: () => void, settleOnError = false): AudioHandle =>
    handleOf(mixer().start(path, { isLoop, settleOnError }, () => ({ ended: onEnded }))),

  /** Plays once; `ended` settles also when the sound cannot play. The caller keeps the handle until then. */
  playUntilEnded(path: AudioPath): { handle: AudioHandle; ended: Promise<PlayOutcome> } {
    let settle: (outcome: PlayOutcome) => void = () => undefined;
    const ended = new Promise<PlayOutcome>((resolve) => {
      settle = resolve;
    });
    const id = mixer().start(path, { isLoop: false, settleOnError: true }, () => ({
      ended: () => settle("ended"),
      dropped: () => settle("dropped"),
    }));
    return { handle: handleOf(id), ended };
  },

  /** Creates the audio elements inside a user gesture, so that later sounds may play. */
  initSilently: (): void => mixer().run("InitSilently"),

  playAll: (): void => audioMixer.playAllExcept([]),
  playAllExcept: (except: readonly AudioHandle[]): void => mixer().run({ PlayAll: { except: except.map(({ id }) => id) } }),
  pauseAll: (): void => audioMixer.pauseAllExcept([]),
  pauseAllExcept: (except: readonly AudioHandle[]): void => mixer().run({ PauseAll: { except: except.map(({ id }) => id) } }),
} as const;

/**
 * audio_iframe_messenger: this window plays the audio of `iframe` from now on. Call it once the frame is in the
 * document (routedOnSettled) and return the function it gives as the cleanup: that stops the frame's sounds.
 */
export function audioIframeMessenger(iframe: HTMLIFrameElement): () => void {
  mixer().iframes.push({ iframe, handles: [] });
  return () => {
    const { iframes } = mixer();
    const at = iframes.findIndex((entry) => entry.iframe === iframe);
    const entry = iframes[at];
    if (entry === undefined) return;
    // swap_remove (mixer.rs:438): the last frame takes the free place.
    const last = iframes.pop();
    if (last !== undefined && last !== entry) iframes[at] = last;
    for (const id of entry.handles) mixer().run({ HandleDropped: id });
  };
}

/** For unit tests: the next use makes a new mixer. The old one's window listeners stay. */
export function resetAudioMixer(): void {
  instance = undefined;
  iframeAudio = false;
}
