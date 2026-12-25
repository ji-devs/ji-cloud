// The JIGs that have student codes (frontend/apps/crates/entry/classroom/src/codes/jigs/{state,actions}.rs).
//
// Consumers: jigs. Cases: jigs.test.tsx.
import type { JigWithCodes } from "../../../contract/index";
import { createAsyncLoader } from "../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../lib/mutable";

export interface JigsState {
  /** null until it has loaded. */
  readonly jigs: Mutable<readonly JigWithCodes[] | null>;
}

export function createJigsState(): JigsState {
  return { jigs: createMutable<readonly JigWithCodes[] | null>(null) };
}

/**
 * Legacy behavior: a failed request shows nothing and the progress bar stays
 * (frontend/apps/crates/entry/classroom/src/codes/jigs/actions.rs:19-22, PB-Q-classroom-04).
 */
export function loadData(state: JigsState): void {
  // Not cancelled on removal: the task holds the state (actions.rs:12-15).
  createAsyncLoader().load(async (run, client) => {
    const answer = await run(client.withAuth("jig.codes.JigsWithCodes", {}));
    if (answer.ok) state.jigs.set(answer.value.jigs);
  });
}
