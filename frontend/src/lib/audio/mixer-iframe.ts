// The mixer of a module frame: it passes every message to the parent window and applies the answers
// (frontend/apps/crates/components/src/audio/mixer/mixer_iframe.rs).
//
// Owns: the frame-to-parent sender and the parent-to-frame receiver. Consumers: lib/audio/mixer only.
// Cases: audio/mixer.test.ts.
import { audioMessageFromTop, audioMessageToTop, audioMixerReceivers, tryDecode, type AudioHandleId, type AudioMessageFromTop, type AudioMessageToTop } from "../../contract/index";
import { panic } from "../crash";
import { encodeIframeMessage, tryPostMessageToParent } from "../iframe";

/** What the frame's mixer does with an answer from its parent. */
export interface FromTopTarget {
  donePlaying(handleId: AudioHandleId): void;
  setContextAvailable(available: boolean): void;
  messageAllIframes(message: AudioMessageFromTop): void;
}

export class AudioMixerIframe {
  constructor(target: FromTopTarget) {
    const { schema, version } = audioMixerReceivers["mixer-iframe"];
    window.addEventListener("message", (event) => {
      const decoded = tryDecode(schema, event.data, version);
      if (!decoded.ok) return;
      const message = decoded.value.data;
      if ("DonePlaying" in message) {
        target.donePlaying(message.DonePlaying);
      } else {
        target.setContextAvailable(message.ContextAvailable);
        // On to the frames inside this one.
        target.messageAllIframes({ ContextAvailable: message.ContextAvailable });
      }
    });
  }

  runAudioMessage(message: AudioMessageToTop): void {
    const posted = tryPostMessageToParent(audioMessageToTop, message);
    // todo!("{:?}", err) (mixer_iframe.rs:26).
    if (!posted.ok) panic(`not yet implemented: ${String(posted.error)}`);
  }
}

/** IframeAction::new(AudioMessageFromTop) as the bytes a frame gets. */
export function encodeFromTop(message: AudioMessageFromTop): unknown {
  return encodeIframeMessage(audioMessageFromTop, message);
}
