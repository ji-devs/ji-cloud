// Test support of the classroom pages: a JIG of three activities, its code, a session that played them, and a client
// that answers from a table.
import { flush } from "solid-js";
import { vi } from "vitest";
import {
  fixtures,
  type Body,
  type JigCodeResponse,
  type JigCodeSessionResponse,
  type JigPlaySession,
  type JigResponse,
  type ModuleKind,
  type ModuleResponse,
} from "../../contract/index";
import { handleCrash } from "../../lib/crash";

export const JIG_ID = "00000000-0000-4000-8000-000000000001";
export const CODE = 123;

export const moduleId = (at: number): string => `00000000-0000-4000-8000-0000000000a${at}`;
export const stableId = (at: number): string => `00000000-0000-4000-8000-0000000000b${at}`;

export function makeJig(kinds: readonly ModuleKind[] = ["Cover", "FindAnswer", "WordPuzzles"], data: Partial<JigResponse["jigData"]> = {}): JigResponse {
  const modules = kinds.map((kind, at) => ({ id: moduleId(at), stable_id: stableId(at), kind, is_complete: true }));
  return { ...fixtures.jigResponse, id: JIG_ID, publishedAt: "2024-01-01T00:00:00Z", jigData: { ...fixtures.jigResponse.jigData, displayName: "My JIG", modules, ...data } };
}

export function makeCode(code: Partial<JigCodeResponse> = {}): JigCodeResponse {
  return {
    index: CODE,
    jig_id: JIG_ID,
    name: "Class A",
    settings: { direction: "ltr", scoring: true, dragAssist: false },
    created_at: "2024-02-03T12:00:00Z",
    expires_at: "2024-03-03T12:00:00Z",
    ...code,
  };
}

export function makeModuleResponse(at: number, body: Body): ModuleResponse {
  return {
    module: { id: moduleId(at), stable_id: stableId(at), body, is_complete: true, is_updated: false, created_at: "2024-01-01T00:00:00Z", updated_at: "2024-01-01T00:00:00Z" },
  };
}

/** Played the second and third activity and looked at the first. */
export const PLAYED: JigPlaySession = {
  visited: [stableId(0)],
  modules: [
    { FindAnswer: { stable_module_id: stableId(1), items: [{ failed_tries: 0 }, { failed_tries: 1 }, { failed_tries: 4 }] } },
    { WordPuzzles: { stable_module_id: stableId(2), best_score: 55, words_total: 6, best_words_found: 4, hints_used_on_best: 1, best_words: [] } },
  ],
};

export function makeSession(session: Partial<JigCodeSessionResponse> = {}): JigCodeSessionResponse {
  return { code: CODE, players_name: "Dana", started_at: "2024-02-04T10:00:00Z", finished_at: "2024-02-04T10:05:00Z", info: PLAYED, ...session };
}

export const FAILED = { ok: false, error: { kind: "Connection" } } as const;

export interface FakeClient {
  /** [endpoint, path, request] of every request, in order. */
  readonly calls: unknown[][];
  /** The answers by endpoint; an endpoint without one fails. A function gets the path. */
  answers: Record<string, unknown>;
}

/** The mock of lib/async-loader whose client is `fake`. */
export function loaderOf(fake: FakeClient): object {
  const withAuth = (key: string, ...rest: unknown[]): Promise<unknown> => {
    fake.calls.push([key, ...rest]);
    const value = fake.answers[key];
    if (value === undefined) return Promise.resolve(FAILED);
    return Promise.resolve(typeof value === "function" ? (value as (path: unknown) => unknown)(rest[0]) : { ok: true, value });
  };
  const withAuthStatus = async (key: string, ...rest: unknown[]): Promise<object> => ({ result: await withAuth(key, ...rest), status: 0 });
  const load = (task: (run: <T>(wait: T) => T, client: object) => Promise<void>): void => void task((wait) => wait, { withAuth, withAuthStatus, noAuth: withAuth }).then(undefined, handleCrash);
  return { createAsyncLoader: () => ({ load, cancel: vi.fn(), isLoading: () => false }) };
}

export async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve));
  flush();
}

/** The text of an element with its white space made one. */
export const textOf = (element: Element | null | undefined): string => (element?.textContent ?? "").replace(/\s+/g, " ").trim();
