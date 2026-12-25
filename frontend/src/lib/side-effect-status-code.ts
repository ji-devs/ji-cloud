// side_effect_status_code (frontend/apps/crates/utils/src/fetch.rs:494-506) for callers that take the status
// themselves: the uploads and create_jig, whose client helpers do not run it.
//
// Owns: the 401/403 redirect to /user/no-auth after which the caller never resumes. Every other helper of the typed
// client runs it inside. Consumers: lib/image-upload, lib/audio-upload, lib/asset.
// Cases: side-effect-status-code.test.ts.
import { redirectToNoAuth } from "./return-page";

export async function sideEffectStatusCode(status: number, leave: (status: number) => void = redirectToNoAuth): Promise<void> {
  if (status !== 401 && status !== 403) return;
  leave(status);
  // Legacy behavior: the awaiting caller is parked for good (frontend/apps/crates/utils/src/fetch.rs:497-506, PB-Q-_shared-chrome-12).
  await new Promise<never>(() => undefined);
}
