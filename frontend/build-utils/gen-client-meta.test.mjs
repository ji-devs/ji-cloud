// Tests of the guards in gen-client-meta.mjs: one synthetic Rust snippet per outcome. Run with `node --test` (task frontend:test).
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkAllowlist, f32Hits, guardFields, indexRustSource, parseTypes, rustIndex } from './gen-client-meta.mjs';

const DERIVE = '#[derive(Serialize, Deserialize)]\n#[cfg_attr(feature = "ts", derive(ts_rs::TS))]\n';

/** Runs the field guard over one Rust struct `R` (or the given source) served as a Res, with its TS shape. */
function run(rustBody, tsDef, allowlist = [], { source, extraTypes = [] } = {}) {
  const index = indexRustSource(new Map(), source ?? `${DERIVE}pub struct R {\n${rustBody}\n}\n`, 'x.rs');
  const types = parseTypes([`export type R = ${tsDef};`, ...extraTypes].join('\n'));
  const endpoints = new Map([['a.Get', { req: 'null', res: 'R', err: 'null', reqIn: 'none' }]]);
  return guardFields(endpoints, types, index, allowlist);
}
const fails = (r, re) => assert.ok(r.failures.some((f) => re.test(f)), `expected ${re} in:\n${r.failures.join('\n')}`);
const passes = (r) => assert.deepEqual(r.failures, []);
const entry = (rule, field, type = 'R') => ({ type, field, rule, rust: 'x.rs', reason: 'r', handledBy: 'h.ts' });

test('R1: default only passes when types.ts shows the field required, fails when optional', () => {
  const r = run('    #[serde(default)]\n    pub n: u64,', '{ n: number, }');
  passes(r);
  assert.equal(r.counts.R1, 1);
  fails(run('    #[serde(default)]\n    pub n: u64,', '{ n?: number, }'), /R1 \(default only\) but types.ts shows it optional/);
});

test('R2: default with the matching predicate and an optional TS field passes', () => {
  const r = run('    #[serde(default)]\n    #[serde(skip_serializing_if = "Vec::is_empty")]\n    pub items: Vec<u32>,', '{ items?: Array<number>, }');
  passes(r);
  assert.equal(r.counts.R2, 1);
  assert.deepEqual(r.r2Fields, [{ type: 'R', field: 'items', default: [], inRequests: false }]);
});

test('R2 fails without default, and when types.ts shows the field required', () => {
  fails(run('    #[serde(skip_serializing_if = "Vec::is_empty")]\n    pub items: Vec<u32>,', '{ items?: Array<number>, }'), /R2 \(may be omitted\) without serde\(default\)/);
  fails(run('    #[serde(default, skip_serializing_if = "Vec::is_empty")]\n    pub items: Vec<u32>,', '{ items: Array<number>, }'), /R2 \(may be omitted\) but types.ts shows it required/);
});

test('R2 fails on a named default function and on a predicate that does not match the default', () => {
  fails(run('    #[serde(default = "five", skip_serializing_if = "Vec::is_empty")]\n    pub items: Vec<u32>,', '{ items?: Array<number>, }'), /named default function/);
  fails(run('    #[serde(default, skip_serializing_if = "Vec::is_empty")]\n    pub flag: bool,', '{ flag?: boolean, }'), /does not match the default of bool/);
  fails(run('    #[serde(default, skip_serializing_if = "is_zero")]\n    pub n: u32,', '{ n?: number, }'), /on a number/);
  passes(run('    #[serde(default, skip_serializing_if = "std::ops::Not::not")]\n    pub flag: bool,', '{ flag?: boolean, }'));
});

test('R2 reads fields of a struct variant of an enum', () => {
  const source = `${DERIVE}#[serde(rename_all = "camelCase")]\npub enum R {\n    Register {\n        csrf: String,\n        #[serde(default, skip_serializing_if = "std::ops::Not::not")]\n        needs_email_verification: bool,\n    },\n    Login(u32),\n}\n`;
  const r = run('', '{ "register": { csrf: string, needs_email_verification?: boolean, } } | { "login": number }', [], { source });
  passes(r);
  assert.equal(r.counts.R2, 1);
  assert.equal(r.r2Fields[0].default, false);
  fails(run('', '{ "register": { csrf: string, needs_email_verification: boolean, } } | { "login": number }', [], { source }), /types.ts shows it required/);
});

test('R3: a skipped field passes only absent from types.ts and allowlisted; a skip inside cfg_attr is caught', () => {
  const plain = '    #[serde(default)]\n    #[serde(skip)]\n    pub ui: bool,';
  const gated = '    #[serde(default)]\n    #[cfg_attr(feature = "backend", serde(skip))]\n    pub ui: bool,';
  passes(run(plain, '{ text: string, }', [entry('R3', 'ui')]));
  fails(run(plain, '{ text: string, }'), /R3 \(serde skip\) needs an allowlist entry/);
  const r = run(gated, '{ text: string, }');
  assert.equal(r.counts.R3, 1);
  fails(r, /R3 \(serde skip\) needs an allowlist entry/);
  fails(run(gated, '{ ui: boolean, }', [entry('R3', 'ui')]), /R3 \(serde skip\) but types.ts has the field/);
});

test('R4: an alias on a variant or a field passes and is counted', () => {
  const source = `${DERIVE}pub enum R {\n    #[serde(alias = "rect")]\n    Rect(f64, f64),\n    Path(u8),\n}\n`;
  const r = run('', '{ "Rect": [number, number] } | { "Path": number }', [], { source });
  passes(r);
  assert.equal(r.counts.R4, 1);
});

test('R5: passthrough JSON fails unless allowlisted, and the entry holds only while types.ts says unknown', () => {
  const field = '    #[serde(default, skip_serializing_if = "Option::is_none")]\n    pub location: Option<serde_json::Value>,';
  fails(run(field, '{ location?: unknown, }'), /R5 \(passthrough JSON/);
  passes(run(field, '{ location?: unknown, }', [entry('R5', 'location')]));
  fails(run(field, '{ location?: Place, }', [entry('R5', 'location')], { extraTypes: ['export type Place = { x: number, };'] }), /allowlisted only while types.ts types it unknown/);
  const imported = `use serde_json::Value;\n${DERIVE}pub struct R {\n    pub location: Option<Value>,\n}\n`;
  fails(run('', '{ location: unknown | null, }', [], { source: imported }), /R5/);
});

test('a stale allowlist entry fails, and so does an unknown serde attribute', () => {
  fails(run('    pub n: u64,', '{ n: number, }', [entry('R3', 'gone')]), /stale entry R\.gone \(R3\)/);
  fails(run('    #[serde(deserialize_with = "odd")]\n    pub n: u64,', '{ n: number, }'), /serde\(deserialize_with\) is not understood/);
});

test('the allowlist format: R3 or R5 only, no wildcards, paths without line numbers, existing files', () => {
  const ok = { type: 'R', field: 'f', rule: 'R5', rust: 'a.rs', reason: 'r', handledBy: 'b.ts note' };
  const exists = (p) => ['a.rs', 'b.ts'].includes(p);
  assert.deepEqual(checkAllowlist([ok], exists), []);
  assert.ok(checkAllowlist([{ ...ok, rule: 'R1' }], exists).some((m) => /R3 or R5/.test(m)));
  assert.ok(checkAllowlist([{ ...ok, field: '*' }], exists).some((m) => /no wildcards/.test(m)));
  assert.ok(checkAllowlist([{ ...ok, rust: 'a.rs:12' }], exists).some((m) => /without a line number/.test(m)));
  assert.ok(checkAllowlist([{ ...ok, handledBy: 'nowhere.ts' }], exists).some((m) => /existing file/.test(m)));
  assert.ok(checkAllowlist([{ ...ok, reason: ' ' }], exists).some((m) => /reason is empty/.test(m)));
});

test('f32 in a query type, directly or nested, fails; f64 and integers pass', () => {
  const types = parseTypes(['export type Q = { page?: number, inner?: Inner, };', 'export type Inner = { score: number, };'].join('\n'));
  const endpoints = new Map([['a.Get', { req: 'Q', res: 'null', err: 'null', reqIn: 'query' }]]);
  const def = (fields) => [{ file: 'x.rs', line: 1, fields }];
  const index = new Map([['Q', def([{ name: 'page', type: 'Option<u32>', serde: [] }])], ['Inner', def([{ name: 'score', type: 'f32', serde: [] }])]]);
  assert.equal(f32Hits(endpoints, types, index).length, 1);
  index.set('Inner', def([{ name: 'score', type: 'f64', serde: [] }]));
  assert.deepEqual(f32Hits(endpoints, types, index), []);
});

test('the query of a raw upload counts as a query type, until the endpoint has a request of its own', () => {
  const types = parseTypes('export type SourceFileQuery = { name: string, };');
  const index = new Map([['SourceFileQuery', [{ file: 'x.rs', line: 1, fields: [{ name: 'name', type: 'f32', serde: [] }] }]]]);
  const hits = (reqIn) => f32Hits(new Map([['ai_creator.SourceFile', { req: 'null', res: 'null', err: 'null', reqIn }]]), types, index);
  assert.equal(hits('none').length, 1);
  assert.throws(() => hits('query'), /take it out of RAW_BODY_QUERIES/);
});

test('the Rust index reads the real definitions with their ts rename and their variant fields', () => {
  const index = rustIndex();
  assert.ok(index.get('CircleOrderBy')?.[0]?.file.endsWith('shared/rust/src/domain/circle.rs'));
  assert.ok(index.get('UserProfile')?.[0]?.fields.some((f) => f.name === 'username'));
  assert.ok(index.get('CreateSessionResponse')?.[0]?.fields.some((f) => f.name === 'Register.needs_email_verification'));
});
