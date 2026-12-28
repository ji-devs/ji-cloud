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
  /** null until they have loaded. */
  readonly codes: Mutable<readonly JigCodeResponse[] | null>;
  readonly hasFailed: Mutable<boolean>;
  /** Saves the name that is being edited; only one is at a time. */
  readonly saveEdited: Mutable<(() => void) | null>;
}

export function createJigCodesState(jigId: JigId): JigCodesState {
  return {
    jigId,
    jig: createMutable<JigResponse | null>(null),
    codes: createMutable<readonly JigCodeResponse[] | null>(null),
    hasFailed: createMutable(false),
    saveEdited: createMutable<(() => void) | null>(null),
  };
}

export function loadData(state: JigCodesState): void {
  state.hasFailed.set(false);
  // Not cancelled on removal: the task holds the state (actions.rs:18-26).
  createAsyncLoader().load(async (run, client) => {
    await Promise.all([loadCodes(state, run, client), loadJig(state, run, client)]);
  });
}

async function loadCodes(state: JigCodesState, run: Run, client: Client): Promise<void> {
  const answer = await run(client.withAuth("jig.codes.JigCodeList", {}, { jigId: state.jigId }));
  if (answer.ok) state.codes.set(answer.value.codes);
  else state.hasFailed.set(true);
}

async function loadJig(state: JigCodesState, run: Run, client: Client): Promise<void> {
  const answer = toastOnErr(await run(client.withAuth("jig.GetLive", { jig_id: state.jigId })));
  if (answer.ok) state.jig.set(answer.value);
}

/** `onFailed` runs after the message that the name could not be saved. */
export function saveName(code: JigCode, name: string, onFailed: () => void): void {
  createAsyncLoader().load(async (run, client) => {
    const answer = toastOnErr(await run(client.withAuth("jig.codes.Update", { jig_code: code }, { name, settings: null })));
    if (!answer.ok) onFailed();
  });
}
