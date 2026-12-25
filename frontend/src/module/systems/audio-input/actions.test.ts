import { afterEach, expect, it, vi } from "vitest";
import type { Audio } from "../../../contract/index";
import { uploadAudio } from "../../../lib/audio-upload";
import { PanicError } from "../../../lib/crash";
import { cancelUpload, fileChange, setAudio, setAudioExt } from "./actions";
import { timeToPercent } from "./components/player/actions";
import { createAudioInput } from "./state";

vi.mock("../../../lib/audio-upload");

const ID = "11111111-2222-4333-8444-555555555555";
const audio: Audio = { id: ID, lib: "User" };
const file = new File(["x"], "a.mp3", { type: "audio/mpeg" });

const onAdd = vi.fn();
const onDelete = vi.fn();
afterEach(() => vi.resetAllMocks());

it("tells the caller about an audio set here, and about a delete only when there was one", () => {
  const state = createAudioInput({ onAdd, onDelete });
  setAudio(state, null);
  expect(onDelete).not.toHaveBeenCalled();
  setAudio(state, audio);
  expect(onAdd.mock.calls).toEqual([[audio]]);
  expect(state.mode.get()).toEqual({ kind: "Stopped", audio });
  state.mode.set({ kind: "Playing", audio });
  setAudio(state, null);
  expect(onDelete).toHaveBeenCalledTimes(1);
  expect(state.mode.get()).toEqual({ kind: "Empty" });
});

it("only shows the caller's audio; the same one while playing stops it", () => {
  const state = createAudioInput({ onAdd, onDelete });
  setAudioExt(state, audio);
  const stopped = state.mode.get();
  setAudioExt(state, { ...audio });
  expect(state.mode.get()).toBe(stopped);
  state.mode.set({ kind: "Playing", audio });
  setAudioExt(state, audio);
  expect(state.mode.get()).toEqual({ kind: "Stopped", audio });
  setAudioExt(state, null);
  expect(onAdd).not.toHaveBeenCalled();
  expect(onDelete).not.toHaveBeenCalled();
});

it("uploads the file and adds the new user audio", async () => {
  vi.mocked(uploadAudio).mockResolvedValue({ ok: true, value: ID });
  const state = createAudioInput({ onAdd, onDelete });
  const done = fileChange(state, file);
  expect(state.mode.get()).toEqual({ kind: "Uploading" });
  await done;
  expect(vi.mocked(uploadAudio).mock.calls).toEqual([[file, state.aborter.signal]]);
  expect(onAdd.mock.calls).toEqual([[audio]]);
});

it("ends empty, without a callback, when the upload fails or is cancelled", async () => {
  const state = createAudioInput({ onAdd, onDelete });
  vi.mocked(uploadAudio).mockResolvedValueOnce({ ok: false, error: "Other" });
  await fileChange(state, file);
  expect(state.mode.get()).toEqual({ kind: "Empty" });
  vi.mocked(uploadAudio).mockImplementationOnce((_, signal) => new Promise((resolve) => signal?.addEventListener("abort", () => resolve({ ok: false, error: "Aborted" }))));
  const cancelled = fileChange(state, file);
  cancelUpload(state);
  await cancelled;
  expect(state.mode.get()).toEqual({ kind: "Empty" });
  expect(onAdd).not.toHaveBeenCalled();
  expect(onDelete).not.toHaveBeenCalled();
});

it("a second file during an upload crashes without a request, and the first upload is still saved", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  let finish = (): void => undefined;
  vi.mocked(uploadAudio).mockImplementationOnce(() => new Promise((resolve) => (finish = () => resolve({ ok: true, value: ID }))));
  const state = createAudioInput({ onAdd, onDelete });
  const first = fileChange(state, file);
  const { aborter } = state;
  // The caller's signal runs again without an audio: the file input is back.
  setAudioExt(state, null);
  await expect(fileChange(state, file)).rejects.toBeInstanceOf(PanicError);
  expect(log.mock.calls).toEqual([["panicked: RefCell already borrowed"]]);
  expect(document.body.innerHTML).toBe("<panic-message></panic-message>");
  expect(state.mode.get()).toEqual({ kind: "Uploading" });
  expect(state.aborter).toBe(aborter);
  expect(uploadAudio).toHaveBeenCalledTimes(1);
  finish();
  await first;
  expect(onAdd.mock.calls).toEqual([[audio]]);
  expect(state.mode.get()).toEqual({ kind: "Stopped", audio });
  // The first one has ended: the next file uploads, also after a failed one.
  vi.mocked(uploadAudio).mockResolvedValue({ ok: false, error: "Other" });
  await fileChange(state, file);
  await fileChange(state, file);
  expect(uploadAudio).toHaveBeenCalledTimes(3);
  document.body.innerHTML = "";
  log.mockRestore();
});

it("cuts the playback position to a whole percentage, 0 while the duration is not known", () => {
  expect(timeToPercent(3, 1)).toBe(33);
  expect(timeToPercent(Number.NaN, 0)).toBe(0);
});
