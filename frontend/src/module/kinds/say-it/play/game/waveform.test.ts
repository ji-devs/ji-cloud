import { afterEach, expect, it, vi } from "vitest";
import { barsOf, waveformOf } from "./waveform";

afterEach(() => vi.unstubAllGlobals());

it("shows how loud each part is, next to the loudest", () => {
  expect(barsOf(Float32Array.from([0, 0.25, -0.5, 0.1, 0, 0]), 3)).toEqual([0.5, 1, 0]);
  expect(barsOf(new Float32Array(9), 3)).toEqual([]);
});

it("has no picture of a sound that can't be read", async () => {
  const file = new File(["voice"], "me.mp3");
  file.arrayBuffer = () => Promise.resolve(new ArrayBuffer(8));
  vi.stubGlobal("OfflineAudioContext", class { decodeAudioData = () => Promise.resolve({ getChannelData: () => Float32Array.from([0.5, 1]) }); });
  expect(await waveformOf(file, 2)).toEqual([0.5, 1]);
  vi.stubGlobal("OfflineAudioContext", class { decodeAudioData = () => Promise.reject(new DOMException("not a sound", "EncodingError")); });
  expect(await waveformOf(file, 2)).toEqual([]);
});
