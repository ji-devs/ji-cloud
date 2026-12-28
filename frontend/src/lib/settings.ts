// The page's settings (frontend/apps/crates/utils/src/init/settings.rs).
//
// Owns: SETTINGS, which holds the remote target only. The target is fixed at build time (lib/env), so there is no
// init step to wait for and no unset state. Consumers: lib/path, lib/screenshot, lib/ai-creator.
// Cases: env.test.ts covers the target's URLs.
import { REMOTE_TARGET, type RemoteTarget } from "./env";

export interface Settings {
  readonly remoteTarget: RemoteTarget;
}

export const SETTINGS: Settings = { remoteTarget: REMOTE_TARGET };
