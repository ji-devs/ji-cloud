// The sounds of the dig, made in the browser: there is nothing to load, and each comes the moment a tool hits the ground.
//
// The teacher's recordings are not among them (./voice.ts). The student can turn these off.
// Consumers: ./state.ts. Cases: none of its own.
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import { random } from "../../../../../lib/random";

export interface Sounds {
  readonly isOn: Mutable<boolean>;
  /** Within a click, before the first sound: a browser lets no page make a sound by itself. */
  unlock(): void;
  pick(): void;
  shovel(): void;
  brush(): void;
  /** Not that tool, or not there. */
  soft(): void;
  empty(): void;
  found(): void;
  collected(): void;
  finished(): void;
  dispose(): void;
}

interface Tone {
  readonly frequency: number;
  /** The frequency at its end; the same without it. */
  readonly to?: number;
  readonly after?: number;
  readonly seconds: number;
  readonly volume: number;
  readonly type?: OscillatorType;
}

interface Noise {
  readonly seconds: number;
  readonly frequency: number;
  readonly volume: number;
  readonly type?: BiquadFilterType;
}

/** The two layers of a stroke of the brush: from and to frequency, width and volume. A stroke back is the other way round. */
const BRISTLES = [
  { from: 1100, to: 3000, width: 0.9, volume: 0.95 },
  { from: 5200, to: 7200, width: 0.7, volume: 0.3 },
];
const STROKE_SECONDS = 0.34;
const SILENCE = 0.0001;

export function createSounds(): Sounds {
  const isOn = createMutable(true);
  let context: AudioContext | undefined;
  let isBackStroke = false;

  /** Undefined while the sounds are off, or where a browser has none. */
  const audio = (): AudioContext | undefined => {
    if (!isOn.get() || typeof AudioContext === "undefined") return undefined;
    context ??= new AudioContext();
    if (context.state === "suspended") void context.resume();
    return context;
  };

  function tone({ frequency, to, after = 0, seconds, volume, type = "sine" }: Tone): void {
    const output = audio();
    if (output === undefined) return;
    const [oscillator, gain, start] = [output.createOscillator(), output.createGain(), output.currentTime + after];
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (to !== undefined) oscillator.frequency.exponentialRampToValueAtTime(to, start + seconds);
    gain.gain.setValueAtTime(SILENCE, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(SILENCE, start + seconds);
    oscillator.connect(gain).connect(output.destination);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.05);
  }

  function hiss(output: AudioContext, seconds: number, fades: boolean): AudioBufferSourceNode {
    const buffer = output.createBuffer(1, Math.ceil(output.sampleRate * seconds), output.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let index = 0; index < samples.length; index += 1) samples[index] = (random.next() * 2 - 1) * (fades ? 1 - index / samples.length : 1);
    const source = output.createBufferSource();
    source.buffer = buffer;
    return source;
  }

  function noise({ seconds, frequency, volume, type = "bandpass" }: Noise): void {
    const output = audio();
    if (output === undefined) return;
    const [source, filter, gain] = [hiss(output, seconds, true), output.createBiquadFilter(), output.createGain()];
    filter.type = type;
    filter.frequency.value = frequency;
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(output.destination);
    source.start();
  }

  const melody = (frequencies: readonly number[], apart: number, seconds: number, volume: number): void => {
    for (const [index, frequency] of frequencies.entries()) tone({ frequency, after: index * apart, seconds, volume, type: "triangle" });
  };

  return {
    isOn,
    unlock: () => void audio(),
    pick() {
      noise({ seconds: 0.12, frequency: 900, volume: 0.6, type: "lowpass" });
      tone({ frequency: 150, to: 55, seconds: 0.12, volume: 0.35, type: "triangle" });
    },
    shovel() {
      noise({ seconds: 0.26, frequency: 1500, volume: 0.75 });
      noise({ seconds: 0.1, frequency: 420, volume: 0.5, type: "lowpass" });
      tone({ frequency: 120, to: 60, after: 0.02, seconds: 0.1, volume: 0.22 });
    },
    brush() {
      const output = audio();
      if (output === undefined) return;
      const start = output.currentTime;
      const end = start + STROKE_SECONDS;
      isBackStroke = !isBackStroke;
      for (const { from, to, width, volume } of BRISTLES) {
        const [source, filter, gain] = [hiss(output, STROKE_SECONDS, false), output.createBiquadFilter(), output.createGain()];
        filter.type = "bandpass";
        filter.Q.value = width;
        filter.frequency.setValueAtTime(isBackStroke ? to : from, start);
        filter.frequency.exponentialRampToValueAtTime(isBackStroke ? from : to, end);
        gain.gain.setValueAtTime(SILENCE, start);
        gain.gain.linearRampToValueAtTime(volume, start + 0.09);
        gain.gain.exponentialRampToValueAtTime(0.001, end);
        source.connect(filter).connect(gain).connect(output.destination);
        source.start(start);
      }
    },
    soft: () => tone({ frequency: 220, seconds: 0.12, volume: 0.18 }),
    empty() {
      for (const [index, frequency] of [330, 311, 294].entries()) tone({ frequency, to: frequency * 0.97, after: index * 0.24, seconds: 0.22, volume: 0.26, type: "triangle" });
      tone({ frequency: 277, to: 185, after: 0.72, seconds: 0.8, volume: 0.28, type: "triangle" });
    },
    found() {
      tone({ frequency: 1319, seconds: 1.3, volume: 0.3 });
      tone({ frequency: 2637, seconds: 0.8, volume: 0.12 });
      tone({ frequency: 3951, after: 0.01, seconds: 0.4, volume: 0.05 });
    },
    collected: () => melody([523, 659, 784, 1047], 0.09, 0.35, 0.2),
    finished: () => melody([523, 523, 659, 784, 659, 1047], 0.15, 0.4, 0.22),
    dispose() {
      if (context !== undefined) void context.close();
      context = undefined;
    },
  };
}
