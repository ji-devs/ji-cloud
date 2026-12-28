import { expect, it, vi } from "vitest";
import type { Client } from "../contract/index";
import { uploadAudio } from "./audio-upload";
import { setLimits } from "./limits";

const FILE = new File(["x"], "a.mp3", { type: "audio/mp3" });

it("creates the audio in one request; 413 says how large a sound can be", async () => {
  setLimits({ soundMb: 20 });
  const alert = vi.spyOn(window, "alert").mockImplementation(() => undefined);
  const upload = vi
    .fn()
    .mockResolvedValueOnce({ result: { ok: true, value: { id: "a" } }, status: 201 })
    .mockResolvedValueOnce({ result: { ok: false, error: { kind: "Empty" } }, status: 413 });
  const client = { uploadFileWithAuthAbortable: upload as Client["uploadFileWithAuthAbortable"] };
  expect(await uploadAudio(FILE, null, client)).toEqual({ ok: true, value: "a" });
  expect(upload.mock.calls[0]).toEqual(["audio.user.Create", {}, FILE, undefined, null]);
  expect(await uploadAudio(FILE, null, client)).toEqual({ ok: false, error: "TooLarge" });
  expect(alert.mock.calls).toEqual([["This sound is too large. A sound can have up to 20 MB."]]);
});
