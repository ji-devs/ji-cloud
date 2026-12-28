// Test support for the wire fixture tests (not part of the wire surface; index.ts does not export it).
//
// Owns: the choice of test runner and fixture loading. The same *.test.ts files run under `node --test` (task
// contract:wire, Node's native type stripping) and under vitest, which collects src/**/*.test.ts for the frontend
// suite and sets VITEST in the environment.
// Consumers: the *.test.ts files of this directory.
// Cases: none.
import { readFileSync } from "node:fs";

type TestBody = () => void | Promise<void>;
type Runner = (name: string, body: TestBody) => unknown;

const runner: Runner = process.env["VITEST"] !== undefined ? (await import("vitest")).test : (await import("node:test")).test;

const FIXTURES = new URL("./fixtures/", import.meta.url);

/** Declares one test with whichever runner loaded the file. */
export function test(name: string, body: TestBody): void {
  runner(name, body);
}

/** The parsed JSON of a file under fixtures/. */
export function readFixture(name: string): unknown {
  return JSON.parse(readFileSync(new URL(name, FIXTURES), "utf8"));
}

/** The text of a file under fixtures/. */
export function readFixtureText(name: string): string {
  return readFileSync(new URL(name, FIXTURES), "utf8");
}

/**
 * A copy of a typed value that an encoder must normalize: every object's keys in reverse order, an `extra` key added
 * to every object of two or more keys (a struct, never a one-key enum or envelope), and keys holding undefined left
 * out of those objects. An identity encoder turns it into different bytes.
 */
export function scrambled(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(scrambled);
  if (value instanceof Map) return new Map([...value].map(([k, v]) => [k, scrambled(v)]));
  if (value === null || typeof value !== "object" || value instanceof Set) return value;
  const entries = Object.entries(value).reverse();
  if (entries.length < 2) return Object.fromEntries(entries.map(([k, v]) => [k, scrambled(v)]));
  return Object.fromEntries([...entries.filter(([, v]) => v !== undefined).map(([k, v]) => [k, scrambled(v)]), ["extra", "ignored"]]);
}
