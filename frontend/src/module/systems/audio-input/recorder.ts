// The microphone recorder of the audio input (components/src/audio/input/recorder.rs).
//
// Owns: createAudioRecorder, the only user of the npm package vmsg. Consumers: the audio input, the studio of KidZone, the
// player of Say It.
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
  /** How loud it is now, 0 to 1. 0 while it does not record. */
  loudness(): number;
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

/** Speech at a usual distance from the microphone is far quieter than the most a recording can hold. */
const USUAL_SPEECH = 0.25;

/** A meter on what vmsg records: `gainNode` is there from `initAudio` on, though its types don't name it. */
function meterOf(recorder: object): AnalyserNode | undefined {
  if (!("gainNode" in recorder) || !(recorder.gainNode instanceof AudioNode)) return undefined;
  const meter = recorder.gainNode.context.createAnalyser();
  recorder.gainNode.connect(meter);
  return meter;
}

function loudnessOf(meter: AnalyserNode): number {
  const samples = new Float32Array(meter.fftSize);
  meter.getFloatTimeDomainData(samples);
  const loudest = samples.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0);
  return Math.min(1, loudest / USUAL_SPEECH);
}

export function createAudioRecorder(): AudioRecorder {
  const recorder = new Recorder({ wasmURL: staticUrl(SETTINGS.remoteTarget, "vmsg.wasm") });
  let isClosed = false;
  let isStopping = false;
  let meter: AnalyserNode | undefined;
  /** Settles once the recording that is being ended has let go of the microphone. */
  let ending: Promise<unknown> | undefined;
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
      // vmsg has one microphone: the end of the recording before would take the new one's away.
      if (ending !== undefined) await ending;
      await recorder.initAudio();
      await recorder.initWorker();
      // They may have left while the browser was still asking them about the microphone.
      if (isClosed) {
        close();
        throw new Error("closed");
      }
      recorder.startRecording();
      meter = typeof AudioNode === "undefined" ? undefined : meterOf(recorder);
    },
    loudness: () => (meter === undefined ? 0 : loudnessOf(meter)),
    stop: async () => {
      isStopping = true;
      meter = undefined;
      let end = (): void => undefined;
      ending = new Promise<void>((resolve) => (end = resolve));
      try {
        return blobToFile(await recorder.stopRecording());
      } finally {
        isStopping = false;
        // stopRecording closed it, and vmsg's close() would close it once more, which fails.
        Object.assign(recorder, { audioCtx: null });
        if (isClosed) close();
        ending = undefined;
        end();
      }
    },
    close,
  };
}
