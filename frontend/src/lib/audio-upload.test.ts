import { expect, it, vi } from "vitest";
import type { Client } from "../contract/index";
import { STR_AUDIO_IS_TOO_LARGE, uploadAudio } from "./audio-upload";

const FILE = new File(["x"], "a.mp3", { type: "audio/mp3" });

it("creates the audio in one request; 413 alerts with the audio text", async () => {
  const alert = vi.spyOn(window, "alert").mockImplementation(() => undefined);
  const upload = vi
    .fn()
    .mockResolvedValueOnce({ result: { ok: true, value: { id: "a" } }, status: 201 })
    .mockResolvedValueOnce({ result: { ok: false, error: { kind: "Empty" } }, status: 413 });
  const client = { uploadFileWithAuthAbortable: upload as Client["uploadFileWithAuthAbortable"] };
  expect(await uploadAudio(FILE, null, client)).toEqual({ ok: true, value: "a" });
  expect(upload.mock.calls[0]).toEqual(["audio.user.Create", {}, FILE, undefined, null]);
  expect(await uploadAudio(FILE, null, client)).toEqual({ ok: false, error: "TooLarge" });
  expect(alert.mock.calls).toEqual([[STR_AUDIO_IS_TOO_LARGE]]);
  expect(STR_AUDIO_IS_TOO_LARGE).toBe("Audio is too large, limit is 5 MB");
});
