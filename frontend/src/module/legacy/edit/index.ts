// The editor of the Legacy kind, which does not exist (frontend/apps/crates/entry/module/legacy/edit/src/lib.rs).
// Legacy behavior: entry/module/legacy/edit/src/lib.rs:14 (PB-Q-legacy-33): a legacy module cannot be edited; the page
// stays blank, after the start that every bundle has.
// Consumers: entries/module/legacy/edit. Cases: index.test.ts.
import { init } from "../../../lib/init";

export function startLegacyEdit(): Promise<void> {
  return init();
}
