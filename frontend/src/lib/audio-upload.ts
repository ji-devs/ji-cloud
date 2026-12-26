// Audio uploads (frontend/apps/crates/components/src/audio/upload.rs).
//
// Owns: the upload request of a user audio file and its outcome. Consumers: module/systems/audio-input.
// Cases: audio-upload.test.ts.
import { type AudioId, type Client, type Result } from "../contract/index";
import { api } from "./api";
import { readUpload, type UploadFailure } from "./media-upload";

/** The same limit as the file input before it has. */
export const STR_AUDIO_IS_TOO_LARGE = "Audio is too large, limit is 5 MB";

/** upload_audio: creates a user audio from the file, in one request. */
export async function uploadAudio(file: File, signal: AbortSignal | null, client: Pick<Client, "uploadFileWithAuthAbortable"> = api): Promise<Result<AudioId, UploadFailure>> {
  const answer = await client.uploadFileWithAuthAbortable("audio.user.Create", {}, file, undefined, signal);
  const result = await readUpload(answer, STR_AUDIO_IS_TOO_LARGE);
  return result.ok ? { ok: true, value: result.value.id } : result;
}
