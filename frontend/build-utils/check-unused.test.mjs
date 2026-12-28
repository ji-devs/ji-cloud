// Tests of the unused-code check (run by `task frontend:test`).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findUnused } from './check-unused.mjs';

const PAGE = 'src/entries/home/index.tsx';
const unused = (files, forTests) => findUnused(new Map(Object.entries(files)), [PAGE], forTests);

test('nothing to say about code that the page uses, by whatever import', () => {
  assert.deepEqual(unused({
    [PAGE]: `import { a, type T } from "../../lib/a"; import * as b from "../../lib/b"; import "../../lib/side"; import styles from "./home.module.css";
      const later = import("../../lib/later"); type Far = import("../../lib/far").Far; const file = new URL("./worker.ts", import.meta.url);
      export const page = [a, b.used, later, file, styles]; export type All = T | Far;`,
    'src/lib/a.ts': 'export { a } from "./deep"; export type { T } from "./deep";',
    'src/lib/deep.ts': 'export const a = 1; export interface T { x: 1 }',
    'src/lib/b.ts': 'export const used = 1;',
    'src/lib/side.ts': 'window.x = 1;',
    'src/lib/later.ts': 'export const anything = 1;',
    'src/lib/far.ts': 'export type Far = 1;',
    'src/entries/home/worker.ts': 'export {};',
    'src/entries/home/home.module.css': '.a { composes: b from "./base.module.css"; }',
    'src/entries/home/base.module.css': '.b { color: red; }',
  }), []);
});

test('an export that nothing imports, and one that only a test imports', () => {
  assert.deepEqual(unused({
    [PAGE]: 'import { a } from "../../lib/a"; a();',
    'src/lib/a.ts': 'export const a = 1;\nexport const planted = 2;\nexport function tested() {}\nexport const [one, two] = [a, a];\nexport { a as again };',
    'src/lib/a.test.ts': 'import { a, tested } from "./a"; tested(a);',
  }), [
    'src/lib/a.ts:2: nothing of the product uses the export planted',
    'src/lib/a.ts:3: nothing of the product uses the export tested, only tests do',
    'src/lib/a.ts:4: nothing of the product uses the export one',
    'src/lib/a.ts:4: nothing of the product uses the export two',
  ]);
});

test('a member of a namespace import that nobody reads', () => {
  assert.deepEqual(unused({ [PAGE]: 'import * as a from "../../lib/a"; a.x();', 'src/lib/a.ts': 'export const x = 1; export const y = 2;' }), [
    'src/lib/a.ts:1: nothing of the product uses the export y',
  ]);
});

test('a file that nothing imports, one that only a test imports, and what only they import', () => {
  assert.deepEqual(unused({
    [PAGE]: 'export {};',
    'src/ui/alone.tsx': 'import { b } from "./b"; export const alone = b;',
    'src/ui/b.ts': 'export const b = 1;',
    'src/ui/tested.ts': 'export const tested = 1;',
    'src/ui/tested.test.ts': 'import { tested } from "./tested"; tested;',
    'src/ui/alone.module.css': '.a {}',
  }), [
    'src/ui/alone.tsx: nothing of the product uses this file',
    'src/ui/b.ts: nothing of the product uses this file',
    'src/ui/tested.ts: nothing of the product uses this file, only tests do',
    'src/ui/alone.module.css: nothing of the product uses this file',
  ]);
});

test('a name passed on for nobody', () => {
  assert.deepEqual(unused({ [PAGE]: 'import { a } from "../../lib"; a;', 'src/lib/index.ts': 'export { a, b } from "./a";', 'src/lib/a.ts': 'export const a = 1; export const b = a + 1; b;' }), [
    'src/lib/index.ts:1: nothing of the product imports the re-export b',
  ]);
});

test('an export that its own file uses is left alone', () => {
  assert.deepEqual(unused({ [PAGE]: 'import { a } from "../../lib/a"; a;', 'src/lib/a.ts': 'export interface Props { x: 1 }\nexport const a = (props: Props) => props;' }), []);
});

test('under src/contract the use by a test is enough, but some use there must be', () => {
  assert.deepEqual(unused({
    [PAGE]: 'import { a } from "../../contract/index"; a;',
    'src/contract/index.ts': 'export * from "./wire/a";',
    'src/contract/wire/a.ts': 'export const a = 1; export const encode = 2; export const nobody = 3;',
    'src/contract/wire/a.test.ts': 'import { encode } from "./a"; encode;',
    'src/contract/generated/types.ts': 'export type Unused = 1;',
  }), ['src/contract/wire/a.ts:1: nothing of the product uses the export nobody']);
});

test('a name kept for tests is accepted; an entry that is not needed is a finding', () => {
  const files = { [PAGE]: 'import { a } from "../../lib/a"; a;', 'src/lib/a.ts': 'export const a = 1; export const reset = 2;', 'src/lib/a.test.ts': 'import { reset } from "./a"; reset;' };
  assert.deepEqual(unused(files, { 'src/lib/a.ts#reset': 'why' }), []);
  assert.deepEqual(unused(files, { 'src/lib/a.ts#reset': 'why', 'src/lib/a.ts#a': 'why' }), ['src/lib/a.ts#a: the entry in FOR_TESTS (build-utils/check-unused.mjs) is not needed']);
});
