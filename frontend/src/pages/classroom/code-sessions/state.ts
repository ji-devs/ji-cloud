// The sessions of one student code: what is loaded, the CSV file and the QR code
// (frontend/apps/crates/entry/classroom/src/codes/jig_code_sessions/{state,actions}.rs).
//
// Consumers: code-sessions, sessions-table. Cases: code-sessions.test.tsx.
import type {
  Client,
  JigCode,
  JigCodeResponse,
  JigCodeSessionResponse,
  JigId,
  JigResponse,
  ModuleResponse,
  QuestionBankResponse,
  StableModuleId,
} from "../../../contract/index";
import { createAsyncLoader, type Run } from "../../../lib/async-loader";
import { downloadUrl } from "../../../lib/download-url";
import { isDebugLog, REMOTE_TARGET } from "../../../lib/env";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { jigCodeToString } from "../../../lib/routes";
import { qrFileName } from "../../../ui/qr-dialog/qr-dialog";
import { toastOnErr } from "../../../ui/toasts/toasts";
import { sessionsCsv } from "./csv";

export interface JigWithModules {
  readonly jig: JigResponse;
  /** Without the ones that could not be loaded. */
  readonly modules: ReadonlyMap<StableModuleId, ModuleResponse>;
}

/** What one opening of the QR dialog shows. */
export interface QrCode {
  readonly jigName: string;
  readonly codeName: string | null;
}

/** "notFound": the code belongs to another JIG than the address says. */
export type PageStatus = "shown" | "failed" | "notFound";

export interface CodeSessionsState {
  readonly jigId: JigId;
  readonly code: JigCode;
  readonly status: Mutable<PageStatus>;
  /** null until they have loaded. */
  readonly codeResponse: Mutable<JigCodeResponse | null>;
  readonly jig: Mutable<JigWithModules | null>;
  /** The question bank of an Assess & Review JIG. */
  readonly bank: Mutable<QuestionBankResponse | null>;
  readonly sessions: Mutable<readonly JigCodeSessionResponse[] | null>;
  readonly isPreviewOpen: Mutable<boolean>;
  readonly qrCode: Mutable<QrCode | null>;
}

export function createCodeSessionsState(jigId: JigId, code: JigCode): CodeSessionsState {
  return {
    jigId,
    code,
    status: createMutable<PageStatus>("shown"),
    codeResponse: createMutable<JigCodeResponse | null>(null),
    jig: createMutable<JigWithModules | null>(null),
    bank: createMutable<QuestionBankResponse | null>(null),
    sessions: createMutable<readonly JigCodeSessionResponse[] | null>(null),
    isPreviewOpen: createMutable(false),
    qrCode: createMutable<QrCode | null>(null),
  };
}

export function loadData(state: CodeSessionsState): void {
  state.status.set("shown");
  // Not cancelled on removal: the task holds the state (actions.rs:29-36).
  createAsyncLoader().load(async (run, client) => {
    await Promise.all([loadCode(state, run, client), loadJig(state, run, client), loadSessions(state, run, client)]);
  });
}

function setFailed(state: CodeSessionsState): void {
  if (state.status.get() === "shown") state.status.set("failed");
}

async function loadCode(state: CodeSessionsState, run: Run, client: Client): Promise<void> {
  const answer = toastOnErr(await run(client.withAuth("jig.codes.GetJigCode", { jig_code: state.code })));
  if (!answer.ok) setFailed(state);
  else if (answer.value.jig_id !== state.jigId) state.status.set("notFound");
  else state.codeResponse.set(answer.value);
}

async function loadJig(state: CodeSessionsState, run: Run, client: Client): Promise<void> {
  const answer = toastOnErr(await run(client.withAuth("jig.GetLive", { jig_id: state.jigId })));
  if (!answer.ok) {
    setFailed(state);
    return;
  }
  const jig = answer.value;
  state.jig.set({ jig, modules: await loadModules(jig, run, client) });
  if (jig.jigData.assessReview === undefined) return;
  // The bank is optional: without it the page is as for any JIG, also when it is refused.
  const { result: bank } = await run(client.withAuthStatus("ai_creator.QuestionBankGetLive", { jig_id: state.jigId }));
  if (bank.ok) state.bank.set(bank.value);
  else if (isDebugLog(REMOTE_TARGET)) console.warn("No question bank for the per-question view:", bank.error);
}

/** All at once. The reports only name things of a module in an open row, so one that cannot be loaded is left out. */
async function loadModules(jig: JigResponse, run: Run, client: Client): Promise<ReadonlyMap<StableModuleId, ModuleResponse>> {
  const answers = await Promise.all(jig.jigData.modules.map(({ id }) => run(client.withAuth("module.GetLive", { asset_type: "jig", module_id: id }))));
  const failed = answers.find((answer) => !answer.ok);
  if (failed !== undefined) toastOnErr(failed);
  return new Map(answers.flatMap((answer) => (answer.ok ? [[answer.value.module.stable_id, answer.value] as const] : [])));
}

async function loadSessions(state: CodeSessionsState, run: Run, client: Client): Promise<void> {
  const answer = toastOnErr(await run(client.withAuth("jig.codes.JigCodeSessions", { jig_code: state.code })));
  if (answer.ok) state.sessions.set(answer.value.sessions);
  else setFailed(state);
}

/** Does nothing before the code and the JIG have loaded; its button is off until then. */
export function showQrCode(state: CodeSessionsState): void {
  const code = state.codeResponse.get();
  const jig = state.jig.get();
  if (code !== null && jig !== null) state.qrCode.set({ jigName: jig.jig.jigData.displayName, codeName: code.name });
}

/** Does nothing before everything has loaded; its button is off until then. */
export function exportSessions(state: CodeSessionsState): void {
  const jig = state.jig.get();
  const code = state.codeResponse.get();
  const sessions = state.sessions.get();
  if (jig === null || code === null || sessions === null) return;
  const url = URL.createObjectURL(new Blob([sessionsCsv(jig.jig, sessions)], { type: "text/csv" }));
  downloadUrl(qrFileName(jigCodeToString(state.code), jig.jig.jigData.displayName, code.name, "csv"), url);
}
