// The messages of a Vimeo player frame: how a player learns that a Vimeo video plays.
//
// Owns: vimeo_command and the message listener of components/src/stickers/embed/dom.rs:617-697. Vimeo's own player API
// over postMessage: https://developer.vimeo.com/player/sdk/reference is its library, whose wire form this is.
// External contract: to the frame, for the origin https://player.vimeo.com, objects { method, value? }: ping,
// addEventListener (play, pause, ended, error), getPaused, play and pause; from it, objects or JSON text with { event } or
// { method, value }.
// Consumers: ./embed-raw.tsx. Cases: vimeo-protocol.test.ts.
import type { VideoPlaybackReporter } from "../../../../lib/iframe";
import { rethrowIfCrash } from "../../../../lib/crash";

export const VIMEO_ORIGIN = "https://player.vimeo.com";
const EVENTS = ["play", "pause", "ended", "error"] as const;

/** vimeo_command. A frame that is gone, and a failed post, are ignored. */
function sendCommand(frame: HTMLIFrameElement, method: string, value?: string): void {
  try {
    frame.contentWindow?.postMessage(value === undefined ? { method } : { method, value }, VIMEO_ORIGIN);
  } catch (error) {
    rethrowIfCrash(error);
  }
}

/** The message's fields; undefined for text that is not JSON. */
function readData(data: unknown): object | undefined {
  let value = data;
  if (typeof data === "string") {
    try {
      value = JSON.parse(data);
    } catch (error) {
      rethrowIfCrash(error);
      return undefined;
    }
  }
  return typeof value === "object" && value !== null ? value : undefined;
}

export interface VimeoConnection {
  /** Asks the frame to answer: when it is put in the page, and at each load of it. */
  ping(): void;
  play(): void;
  pause(): void;
  /** Every message of the window. */
  onMessage(event: MessageEvent): void;
}

export function connectVimeo(frame: () => HTMLIFrameElement | undefined, playback: Pick<VideoPlaybackReporter, "setPlaying">): VimeoConnection {
  let isSubscribed = false;
  const send = (method: string, value?: string): void => {
    const element = frame();
    if (element !== undefined) sendCommand(element, method, value);
  };
  return {
    ping: () => send("ping"),
    play: () => send("play"),
    pause: () => send("pause"),
    onMessage: (message) => {
      if (message.origin !== VIMEO_ORIGIN) return;
      const player = frame()?.contentWindow ?? null;
      if (player === null || message.source !== player) return;
      const data = readData(message.data);
      if (data === undefined) return;
      const event: unknown = Reflect.get(data, "event");
      const method: unknown = Reflect.get(data, "method");
      if ((event === "ready" || method === "ping") && !isSubscribed) {
        isSubscribed = true;
        for (const name of EVENTS) send("addEventListener", name);
        send("getPaused");
      }
      if (event === "play") playback.setPlaying(true);
      else if (event === "pause" || event === "error" || event === "ended") playback.setPlaying(false);
      if (method === "getPaused") {
        const paused: unknown = Reflect.get(data, "value");
        if (typeof paused === "boolean") playback.setPlaying(!paused);
      }
    },
  };
}
