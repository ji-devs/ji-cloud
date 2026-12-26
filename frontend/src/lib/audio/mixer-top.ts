// The mixer of the window that owns the audio: a pool of audio elements on one AudioContext
// (frontend/apps/crates/components/src/audio/mixer/mixer_top.rs).
//
// Owns: creating the pool on the first sound or the first silent init (which has to happen in a user gesture), the
// element of every playing handle, and the ended callbacks. Consumers: lib/audio/mixer only.
// Cases: audio/mixer.test.ts.
import type { AudioHandleId, AudioMessageFromTop, AudioMessageToTop, PlayAudioMessage, Result } from "../../contract/index";
import { rethrowIfCrash, unwrapJi, unwrapOkJi } from "../crash";

/** The elements created at once; more are made only while all of them play. */
export const AUDIO_POOL_SIZE = 10;

/** A silent clip: what an element holds while it has nothing to play, so that it is unlocked with the others. */
export const EMPTY_AUDIO_URL =
  "data:audio/mpeg;base64,//uQxAAAAAAAAAAAAAAAAAAAAAAASW5mbwAAAA8AAAABAAADQgD///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8AAAA6TEFNRTMuMTAwAc0AAAAAAAAAABSAJAJAQgAAgAAAA0LqRHv+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//uQxAADwAABpAAAACAAADSAAAAETEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV";

/** What the pool tells the mixer it belongs to. */
export interface TopMixerHost {
  donePlaying(handleId: AudioHandleId): void;
  setContextAvailable(available: boolean): void;
  messageAllIframes(message: AudioMessageFromTop): void;
}

interface EndedCallback {
  element: HTMLAudioElement;
  handleId: AudioHandleId;
  settleOnError: boolean;
  callback: () => void;
}

function attempt<T>(run: () => T): Result<T, unknown> {
  try {
    return { ok: true, value: run() };
  } catch (error) {
    rethrowIfCrash(error);
    return { ok: false, error };
  }
}

function isAbortError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "name" in error && error.name === "AbortError";
}

export class AudioMixerTop {
  /** Undefined until the first sound or silent init. */
  private audioContext: AudioContext | undefined;
  /** Whether everyone was told that there is a context: a sound can make one without telling. */
  private isAnnounced = false;
  private readonly active = new Map<AudioHandleId, HTMLAudioElement>();
  private inactive: HTMLAudioElement[] = [];
  private readonly endedCallbacks: EndedCallback[] = [];

  constructor(private readonly host: TopMixerHost) {}

  runAudioMessage(message: AudioMessageToTop): void {
    if (message === "InitSilently") {
      if (this.isAnnounced) return;
      this.initIfNotReady();
      this.tellContextAvailable();
    } else if (message === "BroadcastContextAvailable") {
      this.tellContextAvailable();
    } else if ("Play" in message) {
      this.play(message.Play);
    } else if ("PauseHandleCalled" in message) {
      this.active.get(message.PauseHandleCalled)?.pause();
    } else if ("PlayHandleCalled" in message) {
      const element = this.active.get(message.PlayHandleCalled);
      if (element !== undefined) this.playElement(element, message.PlayHandleCalled);
    } else if ("HandleDropped" in message) {
      this.handleDropped(message.HandleDropped);
    } else if ("PauseAll" in message) {
      const except = new Set(message.PauseAll.except);
      for (const [handleId, element] of [...this.active]) {
        if (!except.has(handleId)) element.pause();
      }
    } else {
      const except = new Set(message.PlayAll.except);
      for (const [handleId, element] of [...this.active]) {
        if (!except.has(handleId) && !element.ended) this.playElement(element, handleId);
      }
    }
  }

  private tellContextAvailable(): void {
    const available = this.audioContext !== undefined;
    this.isAnnounced = available;
    this.host.setContextAvailable(available);
    this.host.messageAllIframes({ ContextAvailable: available });
  }

  private initIfNotReady(): void {
    if (this.audioContext !== undefined) return;
    const context = unwrapOkJi(attempt(() => new AudioContext()));
    this.inactive = Array.from({ length: AUDIO_POOL_SIZE }, () => this.createElement(context));
    this.audioContext = context;
  }

  private createElement(context: AudioContext): HTMLAudioElement {
    const element = unwrapOkJi(attempt(() => new Audio()));
    element.src = EMPTY_AUDIO_URL;
    element.crossOrigin = "anonymous";
    const track = unwrapOkJi(attempt(() => context.createMediaElementSource(element)));
    attempt(() => track.connect(context.destination));
    element.load();
    element.addEventListener("ended", () => {
      if (element.ended) this.runEndedCallback((entry) => entry.element === element);
    });
    element.addEventListener("error", () => {
      // A sound that cannot load ends nothing unless that was asked for (settleOnError).
      if (element.error !== null) this.runEndedCallback((entry) => entry.element === element && entry.settleOnError);
    });
    return element;
  }

  private play(message: PlayAudioMessage): void {
    this.initIfNotReady();
    const element = this.inactive.pop() ?? this.createElement(unwrapJi(this.audioContext));
    const handleId = message.handle_id;
    element.src = message.url;
    element.loop = message.is_loop;
    this.endedCallbacks.push({
      element,
      handleId,
      settleOnError: message.settle_on_error,
      callback: () => this.host.donePlaying(handleId),
    });
    this.active.set(handleId, element);
    this.playElement(element, handleId);
  }

  private handleDropped(handleId: AudioHandleId): void {
    const element = this.active.get(handleId);
    if (element === undefined) return;
    this.active.delete(handleId);
    this.takeEndedCallback((entry) => entry.handleId === handleId);
    element.src = EMPTY_AUDIO_URL;
    this.inactive.push(element);
  }

  private takeEndedCallback(matches: (entry: EndedCallback) => boolean): EndedCallback | undefined {
    const at = this.endedCallbacks.findIndex(matches);
    return at === -1 ? undefined : this.endedCallbacks.splice(at, 1)[0];
  }

  private runEndedCallback(matches: (entry: EndedCallback) => boolean): void {
    this.takeEndedCallback(matches)?.callback();
  }

  private playElement(element: HTMLAudioElement, handleId: AudioHandleId): void {
    const started = attempt(() => element.play());
    if (!this.endedCallbacks.some((entry) => entry.handleId === handleId && entry.settleOnError)) return;
    void this.settleOnError(started, handleId);
  }

  /** A sound that cannot start counts as ended. */
  private async settleOnError(started: Result<Promise<void>, unknown>, handleId: AudioHandleId): Promise<void> {
    let failure: unknown;
    if (started.ok) {
      try {
        await started.value;
        return;
      } catch (error) {
        rethrowIfCrash(error);
        failure = error;
      }
    } else {
      failure = started.error;
    }
    // Pausing while play is pending aborts the promise, but the sound can go on later.
    if (!isAbortError(failure)) this.runEndedCallback((entry) => entry.handleId === handleId);
  }
}
