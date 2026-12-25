// Finds files and exports of the Solid frontend that nothing uses (run by `task frontend:check`). The compiler
// reports an unused local name; it says nothing about an export or a file, because someone might import it.
//
//   node build-utils/check-unused.mjs            check frontend/src
//
// The search starts at what is loaded without an import: every src/entries/<bundle>/index.tsx, the files of ROOTS, and the
// developer page in dev/. From there it follows import and re-export declarations, import("<literal>"), import types and
// new URL("<relative>", import.meta.url), the only forms check-source.mjs allows, and in style files @import and
// `composes ... from`. Findings:
//  - a file that is not reached. A test beside it does not keep it: code that only its own test uses is dead;
//  - an export that no reached file imports and its own file does not use either;
//  - a name that a file only passes on (export { x } from "./y") and that no reached file imports from it.
// An export that its own file uses is not dead code and is not reported, though it may not need its `export`.
// Not looked at: tests with their helpers and recorded data (isTest), and what contract:generate and
// frontend:client-meta write (GENERATED), which holds the whole API whether the frontend calls it or not. Under
// src/contract the use by a test is enough: the tests of task contract:wire hold every stored and sent form both ways, and
// the product needs only one of them for some.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { API } from 'typescript/sync';
import { SyntaxKind } from 'typescript/ast';

const frontendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Files that something other than an import loads: build-bundles.mjs copies tokens.css to static/head.css. */
const ROOTS = ['src/ui/styles/tokens.css'];
const GENERATED = /^src\/contract\/(?:generated\/|client-meta\.ts$)/;
const CONTRACT = 'src/contract/';
/** What only tests may call, and why the product has it all the same. Each name is checked: a stale entry is a finding. */
export const FOR_TESTS = {
  'src/lib/audio/mixer.ts#resetAudioMixer': 'gives a unit test a new mixer; the mixer is one per window',
  'src/lib/crash.ts#portingDefects': 'the counter that product code raises and only tests read',
  'src/lib/crash.ts#resetPortingDefects': 'for a test that raises that counter on purpose',
  'src/lib/crash.ts#expectSome': 'one of the helpers check-source.mjs asks for in place of `x!`',
  'src/lib/routed.ts#routedRenderEffect': 'the wrapper check-source.mjs asks for in place of createRenderEffect',
};
const TEST_FILE = /\.test\.tsx?$|(?:^|\/)testing\.tsx?$|\/type-tests\/|\/(?:fixtures|corpus)\/|(?:^|[/.])golden\.(?:ts|json)$|\/recorded-[a-z-]+\.css$|\/tsconfig\.json$/;
const isTest = (file) => TEST_FILE.test(file);
const isCode = (file) => /\.tsx?$/.test(file);

const textOf = (node) => (node?.kind === SyntaxKind.StringLiteral || node?.kind === SyntaxKind.NoSubstitutionTemplateLiteral ? node.text : undefined);
const hasModifier = (node, kind) => [...(node.modifiers ?? [])].some((modifier) => modifier.kind === kind);

/** The names a declaration binds: one, or those of a destructuring pattern. */
function boundNames(name) {
  if (name === undefined) return [];
  if (name.kind === SyntaxKind.Identifier) return [name];
  return [...(name.elements ?? [])].flatMap((element) => boundNames(element.name));
}

/**
 * What a source file exports and imports:
 *   exports  name -> { line, used } (used: the file itself uses it, beside declaring it)
 *   reexports  [{ name, from, original }], name '*' for `export * from`
 *   uses  [{ from, name }], name '*' when the whole module may be used, null when it is only loaded
 */
export function readModule(sourceFile, text) {
  const lineOf = (node) => text.slice(0, node.getStart()).split('\n').length;
  const exports = new Map();
  const reexports = [];
  const uses = [];
  const namespaces = new Map(); // local name -> { from, count of uses other than NS.name }
  const counts = new Map(); // identifier -> times it stands in the file
  const listed = []; // the names of `export { }` lists without `from`
  const add = (name, node, local = name) => exports.set(name, { line: lineOf(node), local });

  for (const st of sourceFile.statements) {
    if (st.kind === SyntaxKind.ImportDeclaration) {
      const from = st.moduleSpecifier.text;
      const clause = st.importClause;
      uses.push({ from, name: null });
      if (clause?.name !== undefined) uses.push({ from, name: 'default' });
      const bindings = clause?.namedBindings;
      if (bindings?.kind === SyntaxKind.NamespaceImport) namespaces.set(bindings.name.text, from);
      else for (const e of bindings?.elements ?? []) uses.push({ from, name: (e.propertyName ?? e.name).text });
    } else if (st.kind === SyntaxKind.ExportDeclaration) {
      const from = st.moduleSpecifier?.text;
      if (from !== undefined && st.exportClause?.kind !== SyntaxKind.NamedExports) reexports.push({ name: '*', from, line: lineOf(st) });
      else {
        for (const e of st.exportClause.elements) {
          if (from === undefined) listed.push(e);
          else reexports.push({ name: e.name.text, from, original: (e.propertyName ?? e.name).text, line: lineOf(e) });
        }
      }
    } else if (st.kind === SyntaxKind.ExportAssignment) add('default', st);
    else if (hasModifier(st, SyntaxKind.ExportKeyword)) {
      if (hasModifier(st, SyntaxKind.DefaultKeyword)) add('default', st, st.name?.text);
      else if (st.kind === SyntaxKind.VariableStatement) for (const d of st.declarationList.declarations) for (const name of boundNames(d.name)) add(name.text, name);
      else add(st.name.text, st);
    }
  }
  for (const e of listed) add(e.name.text, e, (e.propertyName ?? e.name).text);

  const visit = (node) => {
    if (node.kind === SyntaxKind.Identifier) counts.set(node.text, (counts.get(node.text) ?? 0) + 1);
    if (node.kind === SyntaxKind.CallExpression && node.expression.kind === SyntaxKind.ImportKeyword) {
      const from = textOf(node.arguments[0]);
      if (from !== undefined) uses.push({ from, name: '*' });
    }
    if (node.kind === SyntaxKind.NewExpression && node.expression.text === 'URL') {
      const from = textOf(node.arguments?.[0]);
      if (from?.startsWith('.')) uses.push({ from, name: '*' });
    }
    if (node.kind === SyntaxKind.ImportType) uses.push({ from: textOf(node.argument?.literal), name: node.qualifier === undefined ? '*' : (node.qualifier.left ?? node.qualifier).text });
    const [object, member] = node.kind === SyntaxKind.PropertyAccessExpression ? [node.expression, node.name] : node.kind === SyntaxKind.QualifiedName ? [node.left, node.right] : [];
    if (object?.kind === SyntaxKind.Identifier && namespaces.has(object.text)) {
      uses.push({ from: namespaces.get(object.text), name: member.text });
      counts.set(object.text, (counts.get(object.text) ?? 0) - 1);
    }
    node.forEachChild(visit);
  };
  visit(sourceFile);
  // A namespace that stands anywhere but in its import and in NS.name is handed on whole. (<NS.name> in JSX counts as this too.)
  for (const [local, from] of namespaces) if ((counts.get(local) ?? 0) > 1) uses.push({ from, name: '*' });
  // The declaration names it once, and an `export { }` list once more: every further time is a use.
  const inList = new Set(listed.map((e) => (e.propertyName ?? e.name).text));
  for (const entry of exports.values()) entry.used = (counts.get(entry.local) ?? 0) > (inList.has(entry.local) ? 2 : 1);
  return { exports, reexports, uses };
}

const STYLE_REFERENCE = /@import\s+(?:url\()?\s*["']([^"']+)["']|\bfrom\s+["']([^"']+)["']|url\(\s*["']?(\.[^"')]+)["']?\s*\)/g;

/** Findings for a tree given as { file under frontend/: text, or null for a file that is no text }. */
export function findUnused(files, roots, forTests = {}) {
  const api = new API();
  const modules = new Map();
  const resolve = (importer, from) => {
    if (from === undefined || !from.startsWith('.')) return undefined;
    const target = path.posix.join(path.posix.dirname(importer), from.replace(/\?.*$/, ''));
    return ['', '.ts', '.tsx', '/index.ts', '/index.tsx'].map((ext) => target + ext).find((file) => files.has(file));
  };
  try {
    let count = 0;
    for (const [file, text] of files) {
      if (isCode(file)) {
        const { sourceFile, lease } = api.createSourceFile(`/check-unused/${count++}/file${path.extname(file)}`, text);
        modules.set(file, readModule(sourceFile, text));
        lease?.dispose?.();
      } else if (file.endsWith('.css')) {
        const uses = [...text.matchAll(STYLE_REFERENCE)].map((match) => ({ from: `./${match[1] ?? match[2] ?? match[3]}`.replace(/^\.\/\./, '.'), name: null }));
        modules.set(file, { exports: new Map(), reexports: [], uses });
      } else modules.set(file, { exports: new Map(), reexports: [], uses: [] });
    }
  } finally {
    api.close();
  }

  /** The names each file is asked for, starting from `start` and following every file that is reached. */
  const follow = (start) => {
    const wanted = new Map();
    const queue = [];
    const want = (file, name) => {
      if (file === undefined) return;
      if (!wanted.has(file)) {
        wanted.set(file, new Set());
        const { uses, reexports } = modules.get(file);
        for (const use of uses) queue.push([resolve(file, use.from), use.name]);
        for (const { from } of reexports) queue.push([resolve(file, from), null]);
      }
      if (name === null || wanted.get(file).has(name)) return;
      wanted.get(file).add(name);
      const { exports, reexports } = modules.get(file);
      for (const re of reexports) {
        if (re.name === '*') { if (name === '*' || !exports.has(name)) queue.push([resolve(file, re.from), name]); }
        else if (name === '*' || re.name === name) queue.push([resolve(file, re.from), re.original]);
      }
    };
    for (const file of start) want(file, null);
    while (queue.length > 0) want(...queue.pop());
    return wanted;
  };
  const product = follow(roots.filter((file) => files.has(file)));
  const tests = follow([...files.keys()].filter(isTest));
  const asked = (wanted, file, name) => wanted.get(file)?.has(name) === true || wanted.get(file)?.has('*') === true;

  const findings = [];
  const kept = new Set();
  const report = (file, name, line, what) => {
    if (asked(product, file, name)) return;
    const inTests = asked(tests, file, name);
    if (inTests && file.startsWith(CONTRACT)) return;
    if (inTests && `${file}#${name}` in forTests) kept.add(`${file}#${name}`);
    else findings.push(`${file}:${line}: nothing of the product ${what} ${name}${inTests ? ', only tests do' : ''}`);
  };
  for (const [file, { exports, reexports }] of modules) {
    if (!file.startsWith('src/') || isTest(file) || GENERATED.test(file) || roots.includes(file)) continue;
    if (!product.has(file)) {
      if (!(tests.has(file) && file.startsWith(CONTRACT))) findings.push(`${file}: nothing of the product uses this file${tests.has(file) ? ', only tests do' : ''}`);
      continue;
    }
    for (const [name, { line, used }] of exports) if (!used) report(file, name, line, 'uses the export');
    for (const { name, line } of reexports) if (name !== '*') report(file, name, line, 'imports the re-export');
  }
  for (const name of Object.keys(forTests)) if (!kept.has(name)) findings.push(`${name}: the entry in FOR_TESTS (build-utils/check-unused.mjs) is not needed`);
  return findings;
}

function listFiles(dir) {
  return fs.readdirSync(path.join(frontendDir, dir), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.') && !entry.name.endsWith('.d.ts'))
    .map((entry) => path.relative(frontendDir, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'))
    .sort();
}

function main() {
  const names = [...listFiles('src'), ...listFiles('dev').filter(isCode)];
  const files = new Map(names.map((file) => [file, isCode(file) || file.endsWith('.css') ? fs.readFileSync(path.join(frontendDir, file), 'utf8') : null]));
  const roots = names.filter((file) => /^src\/entries\/.+\/index\.tsx$/.test(file) || (file.startsWith('dev/') && !isTest(file)));
  const findings = findUnused(files, [...roots, ...ROOTS], FOR_TESTS);
  if (findings.length > 0) {
    console.error(`check-unused: ${findings.length} finding(s):`);
    for (const finding of findings) console.error(`  ${finding}`);
    process.exit(1);
  }
  console.log(`check-unused: ok (${names.filter((file) => file.startsWith('src/')).length} files under src)`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
