import { beforeEach, expect, it, vi } from "vitest";
import { createAudioRecorder } from "./recorder";

const vmsg = vi.hoisted(() => ({
  options: [] as unknown[],
  calls: [] as string[],
  initAudio: () => Promise.resolve(),
  initWorker: () => Promise.resolve(),
  close: (): void => undefined,
  stopRecording: () => Promise.resolve(new Blob(["mp3"], { type: "audio/mpeg" })),
}));
vi.mock("vmsg", () => ({
  Recorder: class {
    constructor(options: unknown) {
      vmsg.options.push(options);
    }
    initAudio() {
      vmsg.calls.push("initAudio");
      return vmsg.initAudio();
    }
    initWorker() {
      vmsg.calls.push("initWorker");
      return vmsg.initWorker();
    }
    startRecording() {
      vmsg.calls.push("startRecording");
    }
    stopRecording() {
      vmsg.calls.push("stopRecording");
      return vmsg.stopRecording();
    }
    close() {
      vmsg.calls.push("close");
      vmsg.close();
    }
  },
}));

const settings = vi.hoisted(() => ({ SETTINGS: { remoteTarget: "local" } }));
vi.mock("../../../lib/settings", () => settings);

beforeEach(() => {
  vmsg.options.length = 0;
  vmsg.calls.length = 0;
  vmsg.initAudio = () => Promise.resolve();
  vmsg.initWorker = () => Promise.resolve();
  vmsg.close = () => undefined;
  settings.SETTINGS.remoteTarget = "local";
});

it.each([
  ["local", "http://localhost:4104"],
  ["sandbox", "https://frontend.sandbox.jigzi.org"],
])("%s: the encoder comes from the frontend's own host, and nothing is asked for before the start", (target, host) => {
  settings.SETTINGS.remoteTarget = target;
  createAudioRecorder();
  expect(vmsg.options).toEqual([{ wasmURL: `${host}/static/vmsg.wasm` }]);
  expect(vmsg.calls).toEqual([]);
});

it("starts the microphone, then the encoder, then the recording, and gives the MP3 at the end", async () => {
  let micAllowed = (): void => undefined;
  vmsg.initAudio = () => new Promise((resolve) => (micAllowed = resolve));
  const recorder = createAudioRecorder();
  const started = recorder.start();
  expect(vmsg.calls).toEqual(["initAudio"]);
  micAllowed();
  await started;
  expect(vmsg.calls).toEqual(["initAudio", "initWorker", "startRecording"]);
  const file = await recorder.stop();
  expect(file).toBeInstanceOf(File);
  expect([file.type, file.size]).toEqual(["audio/mpeg", 3]);
});

it.each(["initAudio", "initWorker"] as const)("a failed %s rejects and nothing is recorded; the next start can work", async (step) => {
  const failure = new Error("NotAllowedError");
  vmsg[step] = () => Promise.reject(failure);
  const recorder = createAudioRecorder();
  await expect(recorder.start()).rejects.toBe(failure);
  expect(vmsg.calls).not.toContain("startRecording");
  vmsg[step] = () => Promise.resolve();
  await recorder.start();
  expect(vmsg.calls).toContain("startRecording");
});

it("closed while the browser asks about the microphone: lets go of it again and records nothing", async () => {
  let micAllowed = (): void => undefined;
  vmsg.initAudio = () => new Promise((resolve) => (micAllowed = resolve));
  const recorder = createAudioRecorder();
  const started = recorder.start();
  vmsg.close = () => { throw new Error("already closed"); };
  recorder.close();
  micAllowed();
  await expect(started).rejects.toThrow("closed");
  expect(vmsg.calls).toEqual(["initAudio", "close", "initWorker", "close"]);
});

it("closed right after the end of a recording: the file still comes, and then the encoder goes", async () => {
  let encoded = (_: Blob): void => undefined;
  vmsg.stopRecording = () => new Promise((resolve) => (encoded = resolve));
  const recorder = createAudioRecorder();
  await recorder.start();
  const file = recorder.stop();
  recorder.close();
  expect(vmsg.calls).not.toContain("close");
  encoded(new Blob(["mp3"], { type: "audio/mpeg" }));
  expect((await file).size).toBe(3);
  expect(vmsg.calls.at(-1)).toBe("close");
});

it("a recording that cannot be ended rejects", async () => {
  vmsg.stopRecording = () => Promise.reject(new Error("no worker"));
  await expect(createAudioRecorder().stop()).rejects.toThrow("no worker");
});
