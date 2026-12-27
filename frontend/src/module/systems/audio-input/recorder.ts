// The microphone recorder of the audio input (components/src/audio/input/recorder.rs).
//
// Owns: createAudioRecorder, the only user of the npm package vmsg. Consumer: the audio input.
// Cases: recorder.test.ts, C-3p-3p-vmsg.
// External contract: the encoder is /static/vmsg.wasm on the frontend's host (recorder.rs:55-61). The build and
// .github/workflows/frontend.yml put the file there.
import { Recorder } from "vmsg";
import { rethrowIfCrash } from "../../../lib/crash";
import { staticUrl } from "../../../lib/env";
import { SETTINGS } from "../../../lib/settings";

export interface AudioRecorder {
  /**
   * Asks for the microphone, loads the encoder and records. Rejects when there is no microphone, the person does not
   * allow it, the encoder does not load, or the recorder was closed meanwhile.
   */
  start(): Promise<void>;
  /** Ends the recording and gives the MP3 file; rejects when there is none. */
  stop(): Promise<File>;
  /**
   * Lets go of the microphone for good, also while recording or while the browser still asks about it. A recording that was
   * ended just before still gives its file.
   */
  close(): void;
}

/**
 * External contract: vmsg gives a Blob without a name, which recorder.rs:78-80 calls a File without a check. The upload
 * reads only its size, its type and its bytes; the type is audio/mpeg.
 */
function blobToFile(blob: Blob): File {
  return new File([blob], "", { type: blob.type });
}

export function createAudioRecorder(): AudioRecorder {
  const recorder = new Recorder({ wasmURL: staticUrl(SETTINGS.remoteTarget, "vmsg.wasm") });
  let isClosed = false;
  let isStopping = false;
  const close = (): void => {
    isClosed = true;
    // The microphone is off by now; the encoder still makes the file.
    if (isStopping) return;
    try {
      recorder.close();
    } catch (error) {
      // It was already let go of.
      rethrowIfCrash(error);
    }
  };
  return {
    start: async () => {
      await recorder.initAudio();
      await recorder.initWorker();
      // They may have left while the browser was still asking them about the microphone.
      if (isClosed) {
        close();
        throw new Error("closed");
      }
      recorder.startRecording();
    },
    stop: async () => {
      isStopping = true;
      try {
        return blobToFile(await recorder.stopRecording());
      } finally {
        isStopping = false;
        // stopRecording closed it, and vmsg's close() would close it once more, which fails.
        Object.assign(recorder, { audioCtx: null });
        if (isClosed) close();
      }
    },
    close,
  };
}
