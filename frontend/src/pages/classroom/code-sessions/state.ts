// The sessions of one student code: what is loaded, the CSV file and the QR code
// (frontend/apps/crates/entry/classroom/src/codes/jig_code_sessions/{state,actions}.rs).
//
// Consumers: code-sessions, sessions-table. Cases: code-sessions.test.tsx.
import type {
  Answer,
  Client,
  JigCode,
  JigCodeResponse,
  JigCodeSessionResponse,
  JigId,
  JigResponse,
  ModuleResponse,
  QuestionBankResponse,
  Res,
  StableModuleId,
} from "../../../contract/index";
import { createAsyncLoader, type Run } from "../../../lib/async-loader";
import { panic, unwrapSome } from "../../../lib/crash";
import { downloadUrl } from "../../../lib/download-url";
import { isDebugLog, REMOTE_TARGET } from "../../../lib/env";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { jigCodeToString } from "../../../lib/routes";
import { qrFileName } from "../../../ui/qr-dialog/qr-dialog";
import { toastOnErr } from "../../../ui/toasts/toasts";
import { sessionsCsv } from "./csv";

export interface JigWithModules {
  readonly jig: JigResponse;
  readonly modules: ReadonlyMap<StableModuleId, ModuleResponse>;
}

/** What one opening of the QR dialog shows. */
export interface QrCode {
  readonly jigName: string;
  readonly codeName: string | null;
}

export interface CodeSessionsState {
  readonly jigId: JigId;
  readonly code: JigCode;
  /** The three are null until they have loaded, and for good after an error. */
  readonly codeResponse: Mutable<JigCodeResponse | null>;
  readonly jig: Mutable<JigWithModules | null>;
  /** The question bank of an Assess & Review JIG. */
  readonly bank: Mutable<QuestionBankResponse | null>;
  readonly sessions: Mutable<readonly JigCodeSessionResponse[]>;
  readonly isPreviewOpen: Mutable<boolean>;
  readonly qrCode: Mutable<QrCode | null>;
  /** What a crash left locked (setLoaded). */
  readonly locked: Set<object>;
}

export function createCodeSessionsState(jigId: JigId, code: JigCode): CodeSessionsState {
  return {
    jigId,
    code,
    codeResponse: createMutable<JigCodeResponse | null>(null),
    jig: createMutable<JigWithModules | null>(null),
    bank: createMutable<QuestionBankResponse | null>(null),
    sessions: createMutable<readonly JigCodeSessionResponse[]>([]),
    isPreviewOpen: createMutable(false),
    qrCode: createMutable<QrCode | null>(null),
    locked: new Set(),
  };
}

/**
 * Legacy behavior: a click on QR code or Export that crashed holds the code, and the JIG with it, for good. What then
 * arrives for it is a second crash, which ends the loading: the JIG or its sessions never show
 * (actions.rs:99-109, 195-207, PB-Q-classroom-37).
 */
function setLoaded<T>(state: CodeSessionsState, field: Mutable<T | null>, value: T): void {
  if (state.locked.has(field)) panic("rwlock locked for reading");
  field.set(value);
}

function lock(state: CodeSessionsState, ...fields: readonly object[]): void {
  for (const field of fields) state.locked.add(field);
}

/**
 * Legacy behavior: the JIG comes from the URL and the sessions from the code, also when the code belongs to another JIG
 * (actions.rs:28-96, PB-Q-classroom-24).
 */
export function loadData(state: CodeSessionsState): void {
  // Not cancelled on removal: the task holds the state (actions.rs:29-36).
  createAsyncLoader().load(async (run, client) => {
    await Promise.all([loadCode(state, run, client), loadJig(state, run, client), loadSessions(state, run, client)]);
  });
}

async function loadCode(state: CodeSessionsState, run: Run, client: Client): Promise<void> {
  const answer = toastOnErr(await run(client.withAuth("jig.codes.GetJigCode", { jig_code: state.code })));
  if (answer.ok) setLoaded(state, state.codeResponse, answer.value);
}

/**
 * Legacy behavior: when one module cannot be loaded the JIG counts as not loaded, and the progress bar stays
 * (actions.rs:55-66, PB-Q-classroom-19).
 */
async function loadJig(state: CodeSessionsState, run: Run, client: Client): Promise<void> {
  const answer = toastOnErr(await run(client.withAuth("jig.GetLive", { jig_id: state.jigId })));
  if (!answer.ok) return;
  const jig = answer.value;
  const modules = toastOnErr(await run(loadModules(jig)));
  if (!modules.ok) return;
  setLoaded(state, state.jig, { jig, modules: new Map(modules.value.map((module) => [module.module.stable_id, module])) });
  if (jig.jigData.assessReview === undefined) return;
  // The bank is optional: without it the page is as for any JIG.
  // Legacy behavior: a 401 or 403 still leaves the page (actions.rs:75-84, PB-Q-classroom-34).
  const bank = await run(client.withAuth("ai_creator.QuestionBankGetLive", { jig_id: state.jigId }));
  if (bank.ok) state.bank.set(bank.value);
  else if (isDebugLog(REMOTE_TARGET)) console.warn("No question bank for the per-question view:", bank.error);
}

type ModulesAnswer = { readonly ok: true; readonly value: Res<"module.GetLive">[] } | Extract<Answer<"module.GetLive">, { ok: false }>;

/** try_join_all: all requests at once. The first error is the answer and aborts the other requests. */
function loadModules(jig: JigResponse): Promise<ModulesAnswer> {
  return new Promise((resolve) => {
    const loader = createAsyncLoader();
    loader.load(async (run, client) => {
      const modules = await Promise.all(
        jig.jigData.modules.map(async ({ id }) => {
          const answer = await run(client.withAuth("module.GetLive", { asset_type: "jig", module_id: id }));
          if (answer.ok) return answer.value;
          resolve(answer);
          loader.cancel();
          return run(new Promise<never>(() => undefined));
        }),
      );
      resolve({ ok: true, value: modules });
    });
  });
}

async function loadSessions(state: CodeSessionsState, run: Run, client: Client): Promise<void> {
  const answer = toastOnErr(await run(client.withAuth("jig.codes.JigCodeSessions", { jig_code: state.code })));
  if (answer.ok) state.sessions.update((sessions) => [...sessions, ...answer.value.sessions]);
}

/**
 * Legacy behavior: nothing happens without the code, and without the JIG it is a crash (actions.rs:98-120,
 * PB-Q-classroom-11).
 */
export function showQrCode(state: CodeSessionsState): void {
  const code = state.codeResponse.get();
  if (code === null) return;
  const jig = state.jig.get();
  if (jig === null) lock(state, state.codeResponse, state.jig);
  state.qrCode.set({ jigName: unwrapSome(jig).jig.jigData.displayName, codeName: code.name });
}

/**
 * Legacy behavior: before the code and the JIG have loaded it is a crash (actions.rs:195-205, PB-Q-classroom-12), and the
 * file name has no extension (actions.rs:211-219, PB-Q-classroom-14).
 */
export function exportSessions(state: CodeSessionsState): void {
  const jig = state.jig.get();
  const csv = jig === null ? "" : sessionsCsv(jig.jig, state.sessions.get());
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const code = state.codeResponse.get();
  if (code === null) lock(state, state.codeResponse);
  else if (jig === null) lock(state, state.codeResponse, state.jig);
  const codeName = unwrapSome(code).name;
  downloadUrl(qrFileName(jigCodeToString(state.code), unwrapSome(jig).jig.jigData.displayName, codeName), url);
}
