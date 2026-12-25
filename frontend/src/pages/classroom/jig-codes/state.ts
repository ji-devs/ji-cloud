// The student codes of one JIG (frontend/apps/crates/entry/classroom/src/codes/jig_codes/{state,actions}.rs).
//
// Consumers: jig-codes. Cases: jig-codes.test.tsx.
import type { Client, JigCode, JigCodeResponse, JigId, JigResponse } from "../../../contract/index";
import { createAsyncLoader, type Run } from "../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { toastOnErr } from "../../../ui/toasts/toasts";

export interface JigCodesState {
  readonly jigId: JigId;
  /** null until it has loaded. */
  readonly jig: Mutable<JigResponse | null>;
  readonly codes: Mutable<readonly JigCodeResponse[]>;
}

export function createJigCodesState(jigId: JigId): JigCodesState {
  return { jigId, jig: createMutable<JigResponse | null>(null), codes: createMutable<readonly JigCodeResponse[]>([]) };
}

export function loadData(state: JigCodesState): void {
  // Not cancelled on removal: the task holds the state (actions.rs:18-26).
  createAsyncLoader().load(async (run, client) => {
    await Promise.all([loadCodes(state, run, client), loadJig(state, run, client)]);
  });
}

/**
 * Legacy behavior: a failed request shows nothing, as for a JIG without codes
 * (frontend/apps/crates/entry/classroom/src/codes/jig_codes/actions.rs:31-34, PB-Q-classroom-05).
 */
async function loadCodes(state: JigCodesState, run: Run, client: Client): Promise<void> {
  const answer = await run(client.withAuth("jig.codes.JigCodeList", {}, { jigId: state.jigId }));
  if (answer.ok) state.codes.update((codes) => [...codes, ...answer.value.codes]);
}

async function loadJig(state: JigCodesState, run: Run, client: Client): Promise<void> {
  const answer = toastOnErr(await run(client.withAuth("jig.GetLive", { jig_id: state.jigId })));
  if (answer.ok) state.jig.set(answer.value);
}

export function saveName(code: JigCode, name: string): void {
  createAsyncLoader().load(async (run, client) => {
    toastOnErr(await run(client.withAuth("jig.codes.Update", { jig_code: code }, { name, settings: null })));
  });
}
