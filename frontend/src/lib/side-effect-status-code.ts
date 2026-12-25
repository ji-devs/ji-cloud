// side_effect_status_code (frontend/apps/crates/utils/src/fetch.rs:494-506) for callers that take the status
// themselves: the uploads and create_jig, whose client helpers do not run it.
//
// Owns: the 401/403 redirect to /user/no-auth after which the caller never resumes. Every other helper of the typed
// client runs it inside. Consumers: lib/image-upload, lib/audio-upload, lib/asset.
// Cases: side-effect-status-code.test.ts.
import { NO_AUTH_ROUTE, redirect } from "./routes";

export async function sideEffectStatusCode(status: number, redirectToNoAuth: () => void = () => redirect(NO_AUTH_ROUTE)): Promise<void> {
  if (status !== 401 && status !== 403) return;
  redirectToNoAuth();
  // Legacy behavior: the awaiting caller is parked for good (frontend/apps/crates/utils/src/fetch.rs:497-506, PB-Q-_shared-chrome-12).
  await new Promise<never>(() => undefined);
}
