// Unit test of check-env.mjs on a synthetic .env (run by `task tasks:check`).
// Covers the forms Task reads differently and the forms both read alike.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { findDifferences } from './check-env.mjs';

const script = path.join(path.dirname(fileURLToPath(import.meta.url)), 'check-env.mjs');
const SECRET = 'S3cr3tV4lue';

const good = [
  '# a comment',
  '',
  'PLAIN=value',
  'SPACES="a value with spaces"',
  'COMMENTED=value #comment after a space',
  'EMPTY=',
  'EMPTY_QUOTED=""',
  'URL=https://api.sandbox.jigzi.org/v1?a=b',
  'SPACED_KEY = v',
  'NEWLINE="a\\nb"',
  'RETURN="a\\rb"',
  'EQUALS=a=b',
  "SINGLE_BACKSLASH='C:\\Users\\x'",
  "SINGLE_HASH='abc#def'",
  "SINGLE_DOLLAR='a$HOME'",
  `export EXPORTED=${SECRET}`,
];
const bad = [
  ['BACKSLASH', `"C:\\Users\\${SECRET}"`, 1],
  ['DOUBLE_BACKSLASH', `"E:\\\\ji\\\\${SECRET}"`, 1],
  ['HASH', `abc#${SECRET}`, 2],
  ['HASH_FIRST', `#${SECRET}`, 2],
  ['DOLLAR', `"a$HOME${SECRET}"`, 3],
  ['UNQUOTED_DOLLAR', `a$HOME${SECRET}`, 4],
];

const text = [...good, ...bad.map(([k, v]) => `${k}=${v}`)].join('\n') + '\n';
const goodCount = good.length;

// 1. The parser.
const found = findDifferences(text);
assert.deepEqual(
  found.map((f) => [f.key, f.form, f.line]),
  bad.map(([k, , form], i) => [k, form, goodCount + i + 1]),
  'findDifferences must flag exactly the differing forms, on the right lines',
);
assert.deepEqual(findDifferences(good.join('\n')), [], 'forms read alike by both loaders must pass');
assert.deepEqual(findDifferences('MULTI="line one\nline \\x two"\nNEXT=ok'), [{ line: 1, key: 'MULTI', form: 1, reason: found[0].reason }], 'multi-line double-quoted values are checked as a whole');

assert.deepEqual(
  findDifferences(`COLON: ${SECRET}\nexport COLON_EXPORT:${SECRET}\n# COMMENT: x\nURL=http://a:1`).map((f) => [f.key, f.form, f.line]),
  [['COLON', 5, 1], ['COLON_EXPORT', 5, 2]],
  'a colon instead of an equals sign is flagged; a colon inside a value or a comment is not',
);

// 2. The CLI: exit codes, key names and line numbers, never a value.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'check-env-test-'));
try {
  const badFile = path.join(dir, 'bad.env');
  fs.writeFileSync(badFile, text);
  const r = spawnSync(process.execPath, [script, badFile], { encoding: 'utf8' });
  assert.equal(r.status, 1, 'a file with differing values must fail');
  const out = r.stdout + r.stderr;
  for (const [k] of bad) assert.match(out, new RegExp(`:\\d+ ${k}:`), `the report must name ${k}`);
  assert.ok(!out.includes(SECRET) && !out.includes('S3cr') && !out.includes('HOME'), 'the report must not contain any part of a value');
  assert.match(out, /wrap the value in single quotes/);

  const goodFile = path.join(dir, 'good.env');
  fs.writeFileSync(goodFile, good.join('\n') + '\n');
  const g = spawnSync(process.execPath, [script, goodFile], { encoding: 'utf8' });
  assert.equal(g.status, 0, `a file with only safe forms must pass:\n${g.stdout}${g.stderr}`);

  const missing = spawnSync(process.execPath, [script, path.join(dir, 'absent.env')], { encoding: 'utf8' });
  assert.equal(missing.status, 0, 'a missing file passes');
  assert.match(missing.stdout, /does not exist/);
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
console.log('check-env.test: ok (differing forms flagged, safe forms pass, no value printed)');
