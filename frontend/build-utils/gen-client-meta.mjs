// Derives src/contract/client-meta.ts from the generated contract (src/contract/generated/endpoints.ts and
// types.ts), so the typed client knows two facts the runtime registry does not carry:
//   - resIsUnit: whether `Res` is `()`. The old client parsed an empty success body as `null` only then
//     (frontend/apps/crates/utils/src/fetch.rs:346-350) and otherwise failed with Parse.
//   - queryFields: the field order of each query request, which is the order serde_qs writes the keys in
//     (the Rust declaration order, which ts-rs keeps in types.ts). JSON values carry no reliable order.
//     An upload has the file as its body, so its query is no `Req` of the contract: RAW_BODY_QUERIES names it.
//   - errorShapes: what each error type's serde Deserialize accepts, so an error body decodes (or fails with
//     Parse) exactly as the old client's ApiError<E> did (a plain {"message"} body is
//     accepted by EmptyError and fails to parse for the other error types).
//
//   node build-utils/gen-client-meta.mjs           write src/contract/client-meta.ts
//   node build-utils/gen-client-meta.mjs --check   fail if the file differs from what the contract gives
//
// A query field whose type this script cannot classify fails the run: extend `classify` with a test first.
//
// It also guards what the TypeScript output cannot carry, reading the Rust definitions under shared/rust/src:
//   - a query type with an f32 field (Rust prints the shortest f32 digits, which JavaScript cannot reproduce);
//   - rules R1-R5 on every field and variant of every endpoint `Err` type and every type reachable from a `Res`
//     (see guardFields), with R3 and R5 exceptions only in client-meta-allowlist.json, and a failure on any serde
//     attribute the rules do not know.
// The R2 fields and their defaults go into client-meta.ts (r2Fields) for readers and the request write path.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const frontendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const generatedDir = path.join(frontendDir, 'src/contract/generated');
export const OUT = path.join(frontendDir, 'src/contract/client-meta.ts');

/**
 * The query types of endpoints whose body is a raw file. Their Rust endpoint has `Req = ()` and names the query only in
 * its documentation (shared/rust/src/api/endpoints/ai_creator.rs:120-137); the old client was given it apart.
 */
export const RAW_BODY_QUERIES = { 'ai_creator.SourceFile': 'SourceFileQuery', 'say_it.Listen': 'ListenQuery' };

/** The query type of an endpoint, or undefined. */
function queryTypeOf(key, ep) {
  if (!Object.hasOwn(RAW_BODY_QUERIES, key)) return ep.reqIn === 'query' ? ep.req : undefined;
  if (ep.reqIn !== 'none') throw new Error(`gen-client-meta: ${key} has a request of its own now: take it out of RAW_BODY_QUERIES`);
  return RAW_BODY_QUERIES[key];
}

/** Splits on `sep` at nesting depth 0 of <>, {}, (), [] and outside string literals. */
function splitTop(text, sep) {
  const out = [];
  let depth = 0;
  let quote = '';
  let cur = '';
  for (const ch of text) {
    if (quote) { if (ch === quote) quote = ''; cur += ch; continue; }
    if (ch === '"' || ch === "'") { quote = ch; cur += ch; continue; }
    if ('<{(['.includes(ch)) depth++;
    if ('>})]'.includes(ch)) depth--;
    if (ch === sep && depth === 0) { out.push(cur); cur = ''; continue; }
    cur += ch;
  }
  if (cur.trim()) out.push(cur);
  return out.map((s) => s.trim()).filter(Boolean);
}

export function parseTypes(src) {
  const types = new Map();
  for (const m of src.matchAll(/^export type (\w+)(?:<[^=]*>)? = (.*);$/gm)) types.set(m[1], m[2]);
  return types;
}

export function parseEndpoints(src) {
  const start = src.indexOf('export type Endpoints = {');
  const end = src.indexOf('\nexport type EndpointKey');
  if (start < 0 || end < 0) throw new Error('gen-client-meta: endpoints.ts has no Endpoints type map');
  const out = new Map();
  for (const m of src.slice(start, end).matchAll(/^ {2}"([\w.]+)": \{\n([\s\S]*?)\n {2}\};$/gm)) {
    const field = (name) => m[2].match(new RegExp(`^ {4}${name}: (.*);$`, 'm'))?.[1];
    out.set(m[1], { req: field('req'), res: field('res'), err: field('err'), reqIn: field('reqIn')?.replace(/"/g, '') });
  }
  if (out.size === 0) throw new Error('gen-client-meta: no endpoint entries found');
  return out;
}

function objectFields(body) {
  const inner = body.trim().replace(/^\{/, '').replace(/\}$/, '');
  return splitTop(inner, ',').map((f) => {
    const m = f.match(/^"?(\w+)"?\??\s*:\s*([\s\S]+)$/);
    if (!m) throw new Error(`gen-client-meta: cannot read field "${f}"`);
    return { name: m[1], type: m[2].trim() };
  });
}

/**
 * The fields of a struct, or of an enum whose variants are single-key objects ({ "jigId": JigId } | ...,
 * written by serde_qs as `variant=value`, the same as a struct with only that field set). The ts-rs arm
 * `{ [K in ...]?: never }` (no variant) adds no field. Returns null when `def` is neither.
 */
export function fieldsOf(def) {
  const out = [];
  for (let part of splitTop(def, '|')) {
    while (/^\(.*\)$/.test(part)) part = part.slice(1, -1).trim();
    if (splitTop(part, '|').length > 1) {
      const inner = fieldsOf(part);
      if (inner === null) return null;
      out.push(...inner);
    } else if (/^\{\s*\[K in /.test(part)) continue;
    else if (part.startsWith('{')) out.push(...objectFields(part));
    else return null;
  }
  return out.length ? out : null;
}

/** null for a leaf (string, number, boolean, string-literal union, or an alias of one), else nested fields. */
export function classify(type, types, where) {
  const parts = splitTop(type, '|').filter((p) => p !== 'null');
  if (parts.length === 0) throw new Error(`${where}: only null`);
  const kinds = parts.map((p) => {
    if (/^(string|number|boolean)$/.test(p) || /^"[^"]*"$/.test(p)) return null;
    const arr = p.match(/^Array<(.+)>$/);
    if (arr) return classify(arr[1], types, `${where}[]`);
    if (types.has(p)) {
      const def = types.get(p);
      const fields = fieldsOf(def);
      if (fields !== null) return fields.map(({ name, type: t }) => [name, classify(t, types, `${where}.${name}`)]);
      return classify(def, types, `${where} (${p})`);
    }
    throw new Error(`${where}: query field type "${p}" is not supported by the query encoder`);
  });
  const first = JSON.stringify(kinds[0]);
  if (!kinds.every((k) => JSON.stringify(k) === first)) throw new Error(`${where}: mixed leaf and struct union "${type}"`);
  return kinds[0];
}

/**
 * What serde accepts for a TS type of types.ts, as data the client interprets (decode.ts):
 * str, num, bool, null, any (unknown), anyObject ({ [key in string]?: unknown }), lit, array, struct (fields
 * with `optional` when serde may leave them out: `?` or an Option/null type), tagged (an externally tagged
 * variant: an object with exactly that key), union, ref (a named type in the same table).
 */
export function describe(type, types, table, where) {
  const parts = splitTop(type, '|');
  if (parts.length > 1) return { k: 'union', of: parts.map((p) => describe(p, types, table, where)) };
  let t = parts[0];
  while (/^\(.*\)$/.test(t)) t = t.slice(1, -1).trim();
  if (splitTop(t, '|').length > 1) return describe(t, types, table, where);
  if (t === 'string') return { k: 'str' };
  if (t === 'number') return { k: 'num' };
  if (t === 'boolean') return { k: 'bool' };
  if (t === 'null') return { k: 'null' };
  if (t === 'unknown') return { k: 'any' };
  if (/^"[^"]*"$/.test(t)) return { k: 'lit', v: t.slice(1, -1) };
  const arr = t.match(/^Array<(.+)>$/);
  if (arr) return { k: 'array', of: describe(arr[1], types, table, `${where}[]`) };
  if (/^\{\s*\[key in string\]\?: unknown\s*\}$/.test(t)) return { k: 'anyObject' };
  const tagged = t.match(/^\{\s*"(\w+)":\s*([\s\S]+?)\s*\}$/);
  if (tagged && splitTop(t.slice(1, -1), ',').length === 1) return { k: 'tagged', tag: tagged[1], of: describe(tagged[2], types, table, `${where}.${tagged[1]}`) };
  if (t.startsWith('{')) {
    const inner = t.slice(1, -1).trim();
    const fields = inner === '' ? [] : objectFields(t).map(({ name, type: ft }) => {
      const optional = new RegExp(`(^|[\\s{,])"?${name}"?\\?\\s*:`).test(inner) || splitTop(ft, '|').includes('null');
      return [name, describe(ft, types, table, `${where}.${name}`), optional];
    });
    return { k: 'struct', fields };
  }
  if (types.has(t)) {
    if (!table.has(t)) {
      table.set(t, null);
      table.set(t, describe(types.get(t), types, table, t));
    }
    return { k: 'ref', name: t };
  }
  throw new Error(`gen-client-meta: ${where}: type "${t}" has no decode rule`);
}

// ---------- Rust definitions (for the guards) ----------

const rustDir = path.resolve(frontendDir, '../shared/rust/src');

function rustFiles(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...rustFiles(p));
    else if (e.name.endsWith('.rs')) out.push(p);
  }
  return out;
}

/** The text between the brace at `open` and its match. */
function braceBody(text, open) {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === '{') depth++;
    else if (text[i] === '}' && --depth === 0) return text.slice(open + 1, i);
  }
  throw new Error('gen-client-meta: unbalanced braces in a Rust definition');
}

/** The `#[...]` attributes at the start of `text` (brackets and strings respected) and the text after them. */
function takeAttributes(text) {
  const attrs = [];
  let i = 0;
  for (;;) {
    while (i < text.length && /\s/.test(text[i])) i++;
    if (text[i] !== '#' || text[i + 1] !== '[') break;
    let depth = 0;
    let j = i + 1;
    for (; j < text.length; j++) {
      const ch = text[j];
      if (ch === '"') { j++; while (j < text.length && text[j] !== '"') { if (text[j] === '\\') j++; j++; } continue; }
      if (ch === '[') depth++;
      else if (ch === ']' && --depth === 0) break;
    }
    attrs.push(text.slice(i + 2, j));
    i = j + 1;
  }
  return { attrs, rest: text.slice(i).trim() };
}

/** Splits on commas at depth 0 of (), [], {}, <> and outside strings. */
function splitRust(text) {
  const out = [];
  let depth = 0;
  let cur = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      let j = i + 1;
      while (j < text.length && text[j] !== '"') { if (text[j] === '\\') j++; j++; }
      cur += text.slice(i, j + 1);
      i = j;
      continue;
    }
    if ('([{<'.includes(ch)) depth++;
    if (')]}>'.includes(ch) && !(ch === '>' && text[i - 1] === '-')) depth--;
    if (ch === ',' && depth === 0) { out.push(cur); cur = ''; continue; }
    cur += ch;
  }
  if (cur.trim()) out.push(cur);
  return out.map((x) => x.trim()).filter(Boolean);
}

/** Every serde argument in the attributes, including those inside cfg_attr(...), with the cfg feature if any. */
export function serdeArgs(attrs) {
  const out = [];
  for (const attr of attrs) {
    const feature = attr.match(/^\s*cfg_attr\s*\(\s*feature\s*=\s*"([^"]+)"/)?.[1] ?? null;
    for (const m of attr.matchAll(/\bserde\s*\(/g)) {
      let depth = 1;
      let j = (m.index ?? 0) + m[0].length;
      const start = j;
      for (; j < attr.length && depth > 0; j++) {
        if (attr[j] === '"') { j++; while (j < attr.length && attr[j] !== '"') { if (attr[j] === '\\') j++; j++; } continue; }
        if (attr[j] === '(') depth++;
        else if (attr[j] === ')') depth--;
      }
      for (const arg of splitRust(attr.slice(start, j - 1))) {
        out.push({ name: arg.match(/^([a-z_]+)/)?.[1] ?? arg, raw: arg, feature });
      }
    }
  }
  return out;
}

/** Rust fields of a struct body, and the variants (with their struct fields) of an enum body. */
function rustFields(body) {
  const clean = body.replace(/\/\/[^\n]*/g, '');
  const fields = [];
  for (const piece of splitRust(clean)) {
    const { attrs, rest } = takeAttributes(piece);
    const serde = serdeArgs(attrs);
    const variant = rest.match(/^(\w+)\s*\{([\s\S]*)\}$/);
    if (variant) {
      fields.push({ name: variant[1], type: '(enum variant)', serde, variant: true });
      fields.push(...rustFields(variant[2]).map((f) => ({ ...f, name: `${variant[1]}.${f.name}`, inVariant: variant[1] })));
      continue;
    }
    const m = rest.match(/^(?:pub(?:\([^)]*\))?\s+)?(\w+)\s*:\s*([\s\S]+)$/);
    if (m) fields.push({ name: m[1], type: m[2].replace(/\s+/g, ' ').trim(), serde });
    else if (/^\w+/.test(rest)) fields.push({ name: rest.match(/^\w+/)[0], type: '(enum variant)', serde, variant: true });
  }
  return fields;
}

/** TS name -> Rust definitions (only those with the ts derive), from shared/rust/src. */
export function rustIndex(dir = rustDir) {
  const index = new Map();
  for (const file of rustFiles(dir)) indexRustSource(index, fs.readFileSync(file, 'utf8'), path.relative(path.resolve(frontendDir, '..'), file));
  return index;
}

/** Adds the ts-derived structs and enums of one Rust source to `index` (exported for the tests' snippets). */
export function indexRustSource(index, text, file) {
  const importsJsonValue = /use\s+serde_json::(\{[^}]*\bValue\b[^}]*\}|Value\b)/.test(text);
  for (const m of text.matchAll(/((?:[ \t]*#\[[^\n]*\]\s*\n|[ \t]*\/\/\/[^\n]*\n)*)[ \t]*pub\s+(struct|enum)\s+(\w+)[^;{(]*\{/g)) {
    const attrBlock = m[1];
    if (!/ts_rs::TS/.test(attrBlock)) continue;
    const { attrs } = takeAttributes(attrBlock.replace(/^[ \t]*\/\/\/[^\n]*\n/gm, ''));
    const container = serdeArgs(attrs);
    const tsName = attrBlock.match(/ts\(rename\s*=\s*"(\w+)"\)/)?.[1] ?? m[3];
    const open = (m.index ?? 0) + m[0].length - 1;
    const def = {
      rustName: m[3],
      file,
      line: text.slice(0, (m.index ?? 0) + m[1].length).split('\n').length,
      kind: m[2],
      container,
      importsJsonValue,
      fields: rustFields(braceBody(text, open)),
    };
    index.set(tsName, [...(index.get(tsName) ?? []), def]);
  }
  return index;
}

const isOption = (type) => /^Option\s*</.test(type);

/** The TS names referenced by a TS type expression that are defined in types.ts. */
function referenced(typeText, types) {
  // String literals are values ("UserProfile" in ImageSize), not type references.
  const code = typeText.replace(/"[^"]*"/g, '""');
  return [...new Set([...code.matchAll(/\b[A-Z]\w*\b/g)].map((m) => m[0]).filter((n) => types.has(n)))];
}

function reachable(roots, types) {
  const seen = new Set();
  const stack = [...roots];
  while (stack.length) {
    const name = stack.pop();
    if (seen.has(name) || !types.has(name)) continue;
    seen.add(name);
    stack.push(...referenced(types.get(name), types));
  }
  return seen;
}

// The serde field and variant attributes the guard understands; any other fails the run.
const KNOWN_SERDE = new Set([
  'rename', 'rename_all', 'default', 'skip', 'skip_serializing', 'skip_deserializing', 'skip_serializing_if',
  'alias', 'flatten', 'with', 'tag', 'content', 'untagged', 'borrow',
]);

const camel = (s) => s.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase());
function renameAll(rule, name) {
  switch (rule) {
    case 'camelCase': return camel(name);
    case 'snake_case': case undefined: return name;
    case 'PascalCase': return camel(name).replace(/^./, (c) => c.toUpperCase());
    case 'kebab-case': return name.replace(/_/g, '-');
    case 'SCREAMING_SNAKE_CASE': return name.toUpperCase();
    case 'lowercase': return name.toLowerCase();
    default: throw new Error(`gen-client-meta: rename_all = "${rule}" is not understood`);
  }
}
const stringArg = (args, name) => {
  for (const a of args) {
    if (a.name !== name) continue;
    const simple = a.raw.match(/^\w+\s*=\s*"([^"]*)"/)?.[1];
    if (simple !== undefined) return simple;
    const ser = a.raw.match(/serialize\s*=\s*"([^"]*)"/)?.[1];
    if (ser !== undefined) return ser;
  }
  return undefined;
};

/** The TS type text of a field in a types.ts definition, or undefined. */
export function tsFieldType(tsDef, name) {
  if (tsDef === undefined) return undefined;
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = tsDef.match(new RegExp(`(?:^|[{,(]\\s*)"?${esc}"?\\??\\s*:\\s*([^,}]+)`));
  return m?.[1]?.trim();
}

/**
 * The default an R2 field takes when its key is missing: only a bare `default` on
 * a Vec, map, set, String, bool or number, with the predicate that matches that default (is_empty for collections
 * and String, Not::not for bool). Anything else is a problem that needs a review.
 */
export function r2Default(f, containerDefault) {
  const defaults = f.serde.filter((a) => a.name === 'default');
  if (defaults.some((a) => a.raw.trim() !== 'default')) return { problem: 'has a named default function' };
  if (defaults.length === 0 && !containerDefault) return { problem: 'has no serde(default)' };
  const predicate = stringArg(f.serde, 'skip_serializing_if');
  if (predicate === undefined) return { problem: 'uses skip_serializing without a predicate' };
  const type = f.type;
  let value;
  let ok;
  if (/^(Vec|HashSet|BTreeSet)\s*</.test(type)) { value = []; ok = /(^|::)is_empty$/.test(predicate); }
  else if (/^(HashMap|BTreeMap)\s*</.test(type)) { value = {}; ok = /(^|::)is_empty$/.test(predicate); }
  else if (type === 'String') { value = ''; ok = /(^|::)is_empty$/.test(predicate); }
  else if (type === 'bool') { value = false; ok = /^(std::ops::)?Not::not$/.test(predicate); }
  else if (/^([iu](8|16|32|64|128|size)|f32|f64)$/.test(type)) return { problem: `predicate "${predicate}" on a number has no matching default rule` };
  else return { problem: `type ${type} has no mechanical default` };
  if (!ok) return { problem: `predicate "${predicate}" does not match the default of ${type}` };
  return { value };
}

/** How types.ts shows a field: "required", "optional" or "absent". */
export function tsFieldStatus(tsDef, name) {
  if (tsDef === undefined) return 'absent';
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = tsDef.match(new RegExp(`(?:^|[{,(]\\s*)"?${esc}"?(\\?)?\\s*:`));
  if (!m) return 'absent';
  return m[1] === '?' ? 'optional' : 'required';
}

/**
 * The guard, per field or variant of every Err type and every type reachable from a Res:
 *   R1 default only (non-Option, no skip*): types.ts must show it required;
 *   R2 may be omitted (non-Option, skip_serializing_if or skip_serializing): needs default and `?` in types.ts;
 *   R3 never serialized by the backend (skip, plain or under cfg_attr): absent from types.ts and allowlisted;
 *   R4 alias: passes (a serializer never writes an alias), counted;
 *   R5 passthrough JSON (serde_json::Value, RawValue): fails unless allowlisted;
 * and any other serde field or variant attribute fails.
 */
export function guardFields(endpoints, types, index, allowlist) {
  const errRoots = new Set();
  const resRoots = new Set();
  const reqRoots = new Set();
  for (const ep of endpoints.values()) {
    for (const n of referenced(ep.err, types)) errRoots.add(n);
    for (const n of referenced(ep.res, types)) resRoots.add(n);
    for (const n of referenced(ep.req, types)) reqRoots.add(n);
  }
  const scope = new Set([...errRoots, ...reachable(resRoots, types)]);
  const reqScope = reachable(reqRoots, types);
  const counts = { R1: 0, R2: 0, R3: 0, R4: 0, R5: 0 };
  const failures = [];
  const r2InRequests = [];
  const r2Fields = [];
  const used = new Set();
  const allowed = (type, field, rule) => {
    const i = allowlist.findIndex((e) => e.type === type && e.field === field && e.rule === rule);
    if (i >= 0) used.add(i);
    return i >= 0;
  };
  for (const type of [...scope].sort()) {
    for (const def of index.get(type) ?? []) {
      const containerDefault = def.container.some((a) => a.name === 'default');
      const renameRule = stringArg(def.container, 'rename_all');
      for (const f of def.fields) {
        const where = `${type} (${def.file}) ${f.variant ? 'variant' : 'field'} ${f.name}`;
        const names = new Set(f.serde.map((a) => a.name));
        for (const n of names) if (!KNOWN_SERDE.has(n)) failures.push(`${where}: serde(${n}) is not understood by the guard`);
        if (names.has('alias')) counts.R4++;
        if (f.variant) continue;
        const rustField = f.inVariant ? f.name.slice(f.inVariant.length + 1) : f.name;
        const wireName = stringArg(f.serde, 'rename') ?? renameAll(f.inVariant ? undefined : renameRule, rustField);
        const ts = tsFieldStatus(types.get(type), wireName);
        const hasDefault = names.has('default') || containerDefault;
        const omittable = names.has('skip_serializing_if') || names.has('skip_serializing');
        if (names.has('skip')) {
          counts.R3++;
          if (ts !== 'absent') failures.push(`${where}: R3 (serde skip) but types.ts has the field`);
          if (!allowed(type, rustField, 'R3')) failures.push(`${where}: R3 (serde skip) needs an allowlist entry`);
        } else if (!isOption(f.type) && omittable) {
          counts.R2++;
          const r2 = r2Default(f, containerDefault);
          if (!hasDefault) failures.push(`${where}: R2 (may be omitted) without serde(default)`);
          else if (r2.problem) failures.push(`${where}: R2 ${r2.problem}`);
          else if (ts !== 'optional') failures.push(`${where}: R2 (may be omitted) but types.ts shows it ${ts}`);
          if (!r2.problem && hasDefault) r2Fields.push({ type, field: wireName, default: r2.value, inRequests: reqScope.has(type) });
          if (reqScope.has(type)) r2InRequests.push([type, wireName]);
        } else if (!isOption(f.type) && hasDefault) {
          counts.R1++;
          if (ts !== 'required') failures.push(`${where}: R1 (default only) but types.ts shows it ${ts}`);
        }
        const json = /\bserde_json::Value\b|\bRawValue\b/.test(f.type) || (def.importsJsonValue && /(^|[<\s(,])Value\b/.test(f.type));
        if (json) {
          counts.R5++;
          if (!allowed(type, rustField, 'R5')) failures.push(`${where}: R5 (passthrough JSON ${f.type}) needs an allowlist entry`);
          else if (tsFieldType(types.get(type), wireName) !== 'unknown') failures.push(`${where}: R5 allowlisted only while types.ts types it unknown`);
        }
      }
    }
  }
  allowlist.forEach((e, i) => {
    if (!used.has(i)) failures.push(`allowlist: stale entry ${e.type}.${e.field} (${e.rule}) matches no field in scope`);
  });
  return { counts, failures, r2InRequests, r2Fields, scope: scope.size };
}

const REPO = path.resolve(frontendDir, '..');
export const ALLOWLIST = path.join(frontendDir, 'build-utils/client-meta-allowlist.json');

/** The allowlist file's own rules: shape, R3/R5 only, no wildcards, existing paths. */
export function checkAllowlist(entries, exists = (p) => fs.existsSync(path.join(REPO, p))) {
  const problems = [];
  if (!Array.isArray(entries)) return ['allowlist: not an array'];
  entries.forEach((e, i) => {
    const at = `allowlist[${i}]`;
    const keys = Object.keys(e ?? {}).sort().join(',');
    if (keys !== 'field,handledBy,reason,rule,rust,type') problems.push(`${at}: keys must be type, field, rule, rust, reason, handledBy`);
    if (!['R3', 'R5'].includes(e.rule)) problems.push(`${at}: rule must be R3 or R5`);
    for (const k of ['type', 'field']) if (typeof e[k] !== 'string' || !/^\w+$/.test(e[k])) problems.push(`${at}: ${k} must be one name (no wildcards)`);
    if (typeof e.rust !== 'string' || /:\d/.test(e.rust) || !exists(e.rust)) problems.push(`${at}: rust must be an existing path without a line number`);
    if (typeof e.reason !== 'string' || e.reason.trim() === '') problems.push(`${at}: reason is empty`);
    const file = typeof e.handledBy === 'string' ? e.handledBy.trim().split(/\s+/)[0] : '';
    if (!file || !exists(file)) problems.push(`${at}: handledBy must start with an existing file`);
  });
  return problems;
}

/** Query types (and the types they reach) with an f32 field. */
export function f32Hits(endpoints, types, index) {
  const roots = [...endpoints].flatMap(([key, ep]) => referenced(queryTypeOf(key, ep) ?? '', types));
  const hits = [];
  for (const name of [...reachable(roots, types)].sort()) {
    for (const def of index.get(name) ?? []) {
      for (const f of def.fields) if (/\bf32\b/.test(f.type)) hits.push(`${name} (${def.file}:${def.line}) field ${f.name}: ${f.type}`);
    }
  }
  return hits;
}

export function guards() {
  const types = parseTypes(fs.readFileSync(path.join(generatedDir, 'types.ts'), 'utf8'));
  const endpoints = parseEndpoints(fs.readFileSync(path.join(generatedDir, 'endpoints.ts'), 'utf8'));
  const index = rustIndex();
  const allowlist = JSON.parse(fs.readFileSync(ALLOWLIST, 'utf8'));
  const shape = checkAllowlist(allowlist);
  const g = guardFields(endpoints, types, index, Array.isArray(allowlist) ? allowlist : []);
  return { f32: f32Hits(endpoints, types, index), ...g, failures: [...shape, ...g.failures] };
}

export function render() {
  const types = parseTypes(fs.readFileSync(path.join(generatedDir, 'types.ts'), 'utf8'));
  const endpoints = parseEndpoints(fs.readFileSync(path.join(generatedDir, 'endpoints.ts'), 'utf8'));
  const unit = [];
  const queries = [];
  const errTable = new Map();
  const errOf = [];
  for (const [key, ep] of [...endpoints].sort(([a], [b]) => (a < b ? -1 : 1))) {
    if (ep.res === undefined || ep.req === undefined) throw new Error(`gen-client-meta: ${key} has no req/res`);
    unit.push(`  "${key}": ${ep.res === 'null'},`);
    if (ep.err === undefined) throw new Error(`gen-client-meta: ${key} has no err`);
    errOf.push(`  "${key}": ${JSON.stringify(describe(ep.err, types, errTable, `${key}.err`))},`);
    const query = queryTypeOf(key, ep);
    if (query !== undefined) {
      const def = types.get(query);
      const own = def === undefined ? null : fieldsOf(def);
      if (own === null) throw new Error(`gen-client-meta: ${key}: query type ${query} is neither a struct nor an enum of single-key objects`);
      const fields = own.map(({ name, type }) => [name, classify(type, types, `${key}.${name}`)]);
      queries.push(`  "${key}": ${JSON.stringify(fields)},`);
    }
  }
  for (const key of Object.keys(RAW_BODY_QUERIES)) if (!endpoints.has(key)) throw new Error(`gen-client-meta: RAW_BODY_QUERIES names no endpoint: ${key}`);
  const { r2Fields } = guards();
  const r2 = r2Fields
    .slice()
    .sort((a, b) => (`${a.type}.${a.field}` < `${b.type}.${b.field}` ? -1 : 1))
    .map((f) => `  "${f.type}.${f.field}": { type: "${f.type}", field: "${f.field}", default: ${JSON.stringify(f.default)}, inRequests: ${f.inRequests} },`);
  // ApiError<E> is untagged: E, then ConfigError.
  describe('ConfigError', types, errTable, 'ApiError');
  const shapes = [...errTable].sort(([a], [b]) => (a < b ? -1 : 1)).map(([name, d]) => `  ${name}: ${JSON.stringify(d)},`);
  return [
    '// Derived from src/contract/generated by build-utils/gen-client-meta.mjs; do not edit. task frontend:check',
    '// fails when it is stale; regenerate with task frontend:client-meta after task contract:generate.',
    'import type { EndpointKey } from "./generated/endpoints";',
    `import type { ${[...new Set(Object.values(RAW_BODY_QUERIES))].sort().join(', ')} } from "./generated/types";`,
    '',
    '/** One query field in serde_qs order: its name and, for a struct (or a list of structs), its own fields. */',
    'export type QueryField = readonly [name: string, nested: readonly QueryField[] | null];',
    '',
    '/** What serde accepts for a type (see build-utils/gen-client-meta.mjs `describe`). */',
    'export type Shape =',
    '  | { readonly k: "str" | "num" | "bool" | "null" | "any" | "anyObject" }',
    '  | { readonly k: "lit"; readonly v: string }',
    '  | { readonly k: "array"; readonly of: Shape }',
    '  | { readonly k: "struct"; readonly fields: readonly (readonly [name: string, shape: Shape, optional: boolean])[] }',
    '  | { readonly k: "tagged"; readonly tag: string; readonly of: Shape }',
    '  | { readonly k: "union"; readonly of: readonly Shape[] }',
    '  | { readonly k: "ref"; readonly name: string };',
    '',
    '/** Whether the endpoint\'s `Res` is `()`. */',
    'export const resIsUnit: { readonly [K in EndpointKey]: boolean } = {',
    ...unit,
    '};',
    '',
    '/** The named types the error shapes refer to (ConfigError included: ApiError<E> tries it after E). */',
    'export const shapes: { readonly [name: string]: Shape } = {',
    ...shapes,
    '};',
    '',
    '/** The error type `E` of every endpoint, as a shape. */',
    'export const errShape: { readonly [K in EndpointKey]: Shape } = {',
    ...errOf,
    '};',
    '',
    '/**',
    ' * The R2 fields: non-Option, `default` plus a skip predicate. A missing key reads as',
    ' * `default`; when `inRequests`, a value equal to `default` is left out of a request (adapters.ts omitWireDefaults).',
    ' */',
    'export const r2Fields: { readonly [key: string]: { readonly type: string; readonly field: string; readonly default: readonly never[] | false | "" | Readonly<Record<string, never>>; readonly inRequests: boolean } } = {',
    ...r2,
    '};',
    '',
    '/** The query of an endpoint whose body is a raw file (RAW_BODY_QUERIES of the script). */',
    'export interface RawBodyQueries {',
    ...Object.entries(RAW_BODY_QUERIES).map(([key, type]) => `  readonly "${key}": ${type};`),
    '}',
    '',
    '/** The fields of every query request, in the order serde_qs writes them. */',
    'export const queryFields: { readonly [K in EndpointKey]?: readonly QueryField[] } = {',
    ...queries,
    '};',
    '',
  ].join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const g = guards();
    const problems = [...g.f32.map((h) => `query type with an f32 field (JavaScript cannot print Rust's shortest f32): ${h}`), ...g.failures];
    const c = g.counts;
    console.log(`gen-client-meta: guard over ${g.scope} Err/Res-reachable types: R1=${c.R1} R2=${c.R2} R3=${c.R3} R4=${c.R4} R5=${c.R5}; R2 fields also in requests: ${g.r2InRequests.map(([t, f]) => `${t}.${f}`).join(', ') || 'none'}`);
    if (problems.length) {
      console.error(`gen-client-meta: ${problems.length} guard failure(s):`);
      for (const p of problems) console.error('  ' + p);
      process.exit(1);
    }
    const text = render();
    if (process.argv.includes('--check')) {
      const have = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
      if (have !== text) {
        console.error(`gen-client-meta: ${path.relative(frontendDir, OUT)} is stale; run task frontend:client-meta and commit it`);
        process.exit(1);
      }
      console.log(`gen-client-meta: ${path.relative(frontendDir, OUT)} matches the contract`);
    } else {
      fs.writeFileSync(OUT, text);
      console.log(`gen-client-meta: wrote ${path.relative(frontendDir, OUT)}`);
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
