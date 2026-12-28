// What an image and an audio upload share: the outcome type and the reading of the upload answer
// (UploadError in components/src/image/upload.rs:20-44 and components/src/audio/upload.rs:18-42).
//
// Owns: UploadFailure and readUpload. Consumers: lib/image-upload, lib/audio-upload, lib/pdf-upload.
// Cases: image-upload.test.ts, audio-upload.test.ts, pdf-upload.test.ts.
import { isAborted, type Aborted, type Result, type UploadError, type WithStatus } from "../contract/index";
import { askLimit, type PublicLimit } from "./limits";
import { sideEffectStatusCode } from "./side-effect-status-code";

/** UploadError: the caller aborted, the server answered 413 (already alerted), or anything else. */
export type UploadFailure = "Aborted" | "TooLarge" | "Other";

/** Runs the 401/403 side effect, says on 413 how large such a file can be, and reads the rest into the outcome. */
export async function readUpload<T>(
  answer: Aborted | WithStatus<Result<T, UploadError>>,
  size: PublicLimit,
  strTooLarge: (mb: number) => string,
): Promise<Result<T, UploadFailure>> {
  if (isAborted(answer)) return { ok: false, error: "Aborted" };
  await sideEffectStatusCode(answer.status);
  if (answer.status === 413) {
    window.alert(strTooLarge(await askLimit(size)));
    return { ok: false, error: "TooLarge" };
  }
  return answer.result.ok ? answer.result : { ok: false, error: "Other" };
}
