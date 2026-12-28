// The picture of a recording: how loud each part of it is.
//
// Consumers: ../view/score-screen.tsx. Cases: ./waveform.test.ts.
import type { Audio } from "../../../../../contract/index";
import { audioPathLib } from "../../../../../lib/audio";
import { rethrowIfCrash } from "../../../../../lib/crash";

/** Enough to decode a sound; what it holds is not played. */
const RATE = 8000;

/** `count` numbers from 0 to 1, the loudest part being 1; none for a sound that can't be read. */
export async function waveformOf(source: Audio | File, count: number): Promise<readonly number[]> {
  try {
    const data = source instanceof File ? await source.arrayBuffer() : await (await fetch(audioPathLib(source).url)).arrayBuffer();
    const sound = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(data);
    return barsOf(sound.getChannelData(0), count);
  } catch (error) {
    rethrowIfCrash(error);
    return [];
  }
}

export function barsOf(samples: Float32Array, count: number): readonly number[] {
  const each = samples.length / count;
  const peaks = Array.from({ length: count }, (_, at) =>
    samples.subarray(Math.floor(at * each), Math.floor((at + 1) * each)).reduce((most, sample) => Math.max(most, Math.abs(sample)), 0),
  );
  const loudest = Math.max(...peaks);
  return loudest === 0 ? [] : peaks.map((peak) => peak / loudest);
}
