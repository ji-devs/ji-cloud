// Test support of ClassMate: a class of two students, a given JIG, a creation, and a client that answers from a table.
import { flush } from "solid-js";
import { fixtures, type Class, type ClassCreation, type GivenJig, type JigResponse } from "../../../contract/index";
import { handleCrash } from "../../../lib/crash";
import { click } from "../../../ui/overlay/testing";

export const CLASS_ID = "00000000-0000-4000-8000-0000000000c1";
export const JIG_ID = "00000000-0000-4000-8000-000000000001";
export const CREATION_ID = "00000000-0000-4000-8000-0000000000e1";
export const GIVEN_ID = "00000000-0000-4000-8000-0000000000d1";
export const NOA = { id: "00000000-0000-4000-8000-0000000000a1", name: "Noa Example", character: 0, password: "1234", cardToken: "t1" };
export const DAN = { id: "00000000-0000-4000-8000-0000000000a2", name: "Dan Sample", character: 6, password: "5678", cardToken: "t2" };

export function makeClass(change: Partial<Class> = {}): Class {
  return {
    id: CLASS_ID,
    name: "Class Alef",
    code: 4518,
    ageRange: "upToSix",
    studentCount: 2,
    archivedAt: null,
    createdAt: "2026-12-01T00:00:00Z",
    modules: ["Matching", "Memory"],
    students: [NOA, DAN],
    ...change,
  };
}

export function makeCreation(change: Partial<ClassCreation> = {}): ClassCreation {
  return {
    id: CREATION_ID,
    studentId: NOA.id,
    title: "My game",
    kind: "Memory",
    state: "submitted",
    shownAt: "2026-12-02T00:00:00Z",
    changed: false,
    feedback: [],
    familyToken: null,
    ...change,
  };
}

export function makeGiven(change: Partial<GivenJig> = {}): GivenJig {
  return {
    id: GIVEN_ID,
    title: "Colors",
    jig: { id: JIG_ID, module: null },
    code: 77,
    codeExpiresAt: null,
    instructions: "",
    instructionsAudio: null,
    playedCount: 1,
    ...change,
  };
}

export function makeJig(id: string, displayName: string, authorName: string | null = null): JigResponse {
  return { ...fixtures.jigResponse, id, authorName, jigData: { ...fixtures.jigResponse.jigData, displayName, modules: [] } };
}

/** A refusal of a `_status` helper. */
export class Refused {
  constructor(readonly status: number) {}
}

export interface FakeApi {
  /** [endpoint, path, request] of every request, in order. */
  readonly calls: unknown[][];
  /** The answers by endpoint; a function gets the path and the request, and may return a promise. */
  answers: Record<string, unknown>;
}

/** The mock of lib/async-loader whose client is `fake`. */
export function loaderOf(fake: FakeApi): object {
  const answer = async (key: string, rest: readonly unknown[]): Promise<{ result: object; status: number }> => {
    fake.calls.push([key, ...rest]);
    if (!(key in fake.answers)) throw new Error(`no answer for ${key}`);
    const entry = fake.answers[key];
    const value: unknown = await (typeof entry === "function" ? (entry as (...args: unknown[]) => unknown)(...rest) : entry);
    if (value instanceof Refused) return { result: { ok: false, error: { kind: "Parse" } }, status: value.status };
    return { result: { ok: true, value }, status: 200 };
  };
  const client = {
    withAuthStatus: (key: string, ...rest: unknown[]) => answer(key, rest),
    withAuth: async (key: string, ...rest: unknown[]) => (await answer(key, rest)).result,
  };
  const load = (task: (run: <T>(wait: T) => T, client: object) => Promise<void>): void => void task((wait) => wait, client).then(undefined, handleCrash);
  return { createAsyncLoader: () => ({ load, cancel: () => undefined, isLoading: () => false }) };
}

/** Lets every answer that is there arrive, and draws. */
export async function settle(): Promise<void> {
  for (let turn = 0; turn < 30; turn += 1) await Promise.resolve();
  flush();
}

export const endpointsOf = (fake: FakeApi): unknown[] => fake.calls.map(([key]) => key);

/** The button with this name: its label, else its text. */
export function button(name: string, root: ParentNode = document): HTMLButtonElement {
  const found = [...root.querySelectorAll("button")].find((element) => (element.getAttribute("aria-label") ?? element.textContent.trim()) === name);
  if (found === undefined) throw new Error(`no button ${name}`);
  return found;
}

export async function press(name: string, root?: ParentNode): Promise<void> {
  click(button(name, root));
  await settle();
}

export function type(field: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  field.value = value;
  field.dispatchEvent(new Event("input", { bubbles: true }));
  flush();
}

export const textOf = (selector: string, root: ParentNode = document): string => (root.querySelector(selector)?.textContent ?? "").replace(/\s+/g, " ").trim();
