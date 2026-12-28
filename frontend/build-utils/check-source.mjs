// Source rules of the Solid frontend that the compiler cannot check (run by `task frontend:check`).
// TypeScript and TSX are parsed by the TypeScript compiler (typescript/sync, the project's own compiler), so
// the rules see real import declarations, calls, casts, JSX attributes and comments, whatever the spacing or
// quoting. CSS comments are read by a small scanner. Each finding names the file and line.
//
//   node build-utils/check-source.mjs            check frontend/src, the new build scripts and the installed packages
//
// Rules (documentation/docs/frontend/conventions.md explains each):
//  layers    import direction entries -> pages | module/kinds -> module/groups -> module/systems | module/shell
//            -> ui -> lib -> contract; nothing upward, nothing sideways between two pages, two kinds or two
//            groups; an entry imports one page or one kind; outside src/contract only src/contract/index.ts is
//            imported; nothing outside src (old apps, elements, ts-utils); only listed packages. Imports are
//            static and re-export declarations, import() with a literal (string or template without ${}),
//            import types, and new URL("<relative>", import.meta.url); an import() or URL with a computed
//            argument is refused because no rule can check it (tests included)
//  comments  no commented-out code; TODO/FIXME/XXX/HACK/"migrate later" carry an issue number (#123);
//            "Legacy behavior:" carries a source path:line and a preserved-bug ID (PB-...); "Differs from"
//            carries a source path:line; no history narration ("ported from"); under src also none of
//            "ported", "as before", "the old code/build/loader did" (or another past tense), "used to",
//            "previously" (a comment states
//            what the code does and may give the old source as the reason in parentheses); no name of the
//            prior-art project
//  types     no `any`, no cast through unknown or any (`x as unknown as T`, `(x as unknown) as T`,
//            `<T><unknown>x`), no @ts-ignore / @ts-nocheck, @ts-expect-error only in type tests,
//            no eslint-disable
//  crashes   the Solid computation primitives (createMemo, createEffect, createRenderEffect, onSettled,
//            onCleanup, createRoot, mapArray, ...; the function form of createSignal/createStore/createOptimistic/
//            createOptimisticStore, inline or declared in the file, under any alias) only in src/lib/routed.ts
//            and the top-level boundary: product code uses the routed wrappers, which route a throw to the
//            crash table; no `export *` or import() of solid-js and a solid-js namespace only as S.name, so
//            every name stays visible; no non-null assertion `x!` (use a lib/crash helper); tests excepted;
//            resetPortingDefects only in tests (named or through a namespace); lib/routed imported by name
//            (aliases resolved), never as a namespace; inside a routed body (a function literal passed to a
//            routed* call, or a function of this file passed to one by name) no JSX and no routed* call; a
//            routedMemo bound by `const`/`let` or assigned is called only inside a compute (the first
//            function of routedMemo/routedEffect/routedRenderEffect) of its scope and before the first await of
//            an async compute, elsewhere read as emitted(x); a nested function inside a body other than a
//            synchronous array callback (map, forEach, ...) is a handler or a timer and counts as outside it
//  boundary  Errored and createErrorBoundary only in the top-level boundary module
//  async     no pending value in a page: no name of Solid's async reads (Loading, Reveal, lazy, isPending, ...) from
//            solid-js or @solidjs/web, and no async function as a compute of a routed* wrapper; a request goes through
//            lib/async-loader.ts into state. Tests excepted. A compute that returns a promise without being an async
//            function cannot be seen here
//  solid     no Solid 1 import path (solid-js/web, solid-js/store, ...), no Solid 1 API name imported from
//            solid-js (named or through a namespace import), no Solid 1 JSX namespace (classList, use:, on:,
//            attr:, bool:, oncapture:)
//  host      hostAttrs() is called in a component body, never inside a JSX spread (ui/host.ts)
//  space     no generated white space (content: " ") in style files
//  files     kebab-case names; no .tsx under lib; entries only as entries/<bundle>/index.tsx with a bundle the
//            pages server serves; node: imports only in tests
//  packages  exactly one solid-js, at 2.x; no installed package that depends on Solid 1 or imports its paths
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { API } from 'typescript/sync';
import { SyntaxKind } from 'typescript/ast';
import { forEachLeadingCommentRange, forEachTrailingCommentRange } from 'typescript/ast/scanner';

const frontendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

import { BUNDLE_PATTERN } from './bundles.mjs';

// Packages product code may import. Adding one is a reviewed change of this list.
export const ALLOWED_PACKAGES = new Set(['solid-js', '@solidjs/web']);
const TEST_PACKAGES = new Set(['vitest']);
// The rich text editor is Slate, which renders with React. Both live behind one Solid component: only the files of the
// Slate directory import these packages, and only the component beside it (or a file inside) imports that directory.
export const SLATE_DIR = 'module/systems/text/slate/';
export const SLATE_COMPONENT = 'module/systems/text/wysiwyg.tsx';
const SLATE_PACKAGES = new Set(['react', 'react-dom', 'slate', 'slate-react']);
// An entry point one file imports (and that file's test, which mocks it): vmsg, the recorder's MP3 encoder; jsQR,
// the reader of the students' cards; opentype.js, the reader of a teacher's font file; three, the 3D of the Dig Site,
// which it loads when a dig opens; the three parts of Firebase
// behind the live screenshot updates, which only some bundles may carry; and Mixpanel, which only the start of a bundle
// may give to lib/analytics, after it has ruled out a students' page.
export const SINGLE_FILE_PACKAGES = new Map([
  ['vmsg', 'module/systems/audio-input/recorder.ts'],
  ['jsqr', 'pages/kids/kidzone/read-qr-code.ts'],
  ['opentype.js', 'module/kinds/tracing/edit/base/overlay/font.ts'],
  ['three', 'module/kinds/dig-site/play/scene/three.ts'],
  ['firebase/app', 'lib/firebase-sdk.ts'],
  ['firebase/analytics', 'lib/firebase-sdk.ts'],
  ['firebase/firestore', 'lib/firebase-sdk.ts'],
  ['mixpanel-browser', 'lib/init.ts'],
]);
// Files outside frontend/src that product code may import, keyed by the one importing file (paths relative to src).
// lib/themes.ts is the single reader of themes.json and fonts.json: it decodes them with src/contract/wire/{themes,fonts}.ts, so no other file may import them.
// The word lists of a new card module have one reader too.
export const ALLOWED_OUTSIDE_SRC = new Map([
  ['lib/themes.ts', new Set(['../config/themes.json', '../config/fonts.json'])],
  ['module/groups/cards/edit/config.ts', new Set(['../config/module/_groups/cards/editor.json'])],
]);

const SOLID1_PATHS = new Set(['solid-js/web', 'solid-js/store', 'solid-js/h', 'solid-js/html', 'solid-js/universal', 'solid-js/jsx-runtime']);
export const SOLID1_NAMES = new Set([
  'createResource', 'onMount', 'batch', 'Suspense', 'SuspenseList', 'ErrorBoundary', 'Index', 'mergeProps',
  'splitProps', 'produce', 'createMutable', 'modifyMutable', 'createComputed', 'createSelector', 'startTransition',
  'useTransition', 'on', 'onError', 'catchError', 'observable', 'indexArray', 'unwrap', 'resetErrorBoundaries',
  'equalFn', 'getListener',
]);

// The one module that may use <Errored>: the page's top-level boundary, which renders panic-message.
// Any other use needs a review and a rule in the conventions.
export const BOUNDARY_MODULE = 'ui/crash-boundary.tsx';
const ERRORED_MSG = `Errored is used only in the top-level boundary (src/${BOUNDARY_MODULE})`;
// Names that make an error boundary; the same rule as <Errored>.
export const BOUNDARY_NAMES = new Set(['Errored', 'createErrorBoundary']);

// The module of the routed computation wrappers. Only it and the
// boundary create Solid computations directly; everything else uses its wrappers, so a throw in one computation
// is routed to the crash table and the rest of the page keeps running.
export const ROUTED_MODULE = 'lib/routed.ts';
// onSettled runs user code that a throw would send to the boundary (routedOnSettled wraps it); mapArray and repeat
// run a user map function in an owner the wrappers do not route (product code uses <For> and <Repeat>).
export const COMPUTATION_PRIMITIVES = new Set([
  'createMemo', 'createEffect', 'createRenderEffect', 'createTrackedEffect', 'createReaction', 'createProjection',
  'createDeferred', 'onSettled', 'mapArray', 'repeat', 'createLoadingBoundary', 'onCleanup', 'createRoot',
  // The routed owner guard compares owners; moving code between owners would defeat it.
  'getOwner', 'runWithOwner',
]);
// Solid's ways to read a value that is not there yet, and to wait for one: solid-js exports them all, @solidjs/web some.
// A pending read outside <Loading> holds the part of the page that made it, and nothing counts or reports that.
// createLoadingBoundary is among COMPUTATION_PRIMITIVES; the function forms of signals and stores are refused too.
export const ASYNC_READ_NAMES = new Set([
  'clientOnly', 'dynamicComponent', 'Loading', 'Reveal', 'createRevealOrder', 'enforceLoadingBoundary', 'lazy', 'lazyModule', 'dynamic', 'isPending', 'latest',
  'resolve', 'until', 'refresh', 'affects', 'action', 'NotReadyError',
]);
// The same primitives under the names the JSX runtime gives them.
const WEB_COMPUTATIONS = new Set(['memo', 'effect']);
const SOLID_PACKAGES = new Set(['solid-js', '@solidjs/web']);
const ASYNC_READ_MSG = 'a page reads no pending value: load through src/lib/async-loader.ts and put the answer in state';
// The lib/routed wrappers. A function literal passed to one is a routed body, which owns nothing:
// no JSX and no routed* call inside it. A local `const x = routedMemo(...)` is called only inside a routed body;
// everywhere else it is read through emitted(x).
export const ROUTED_CALLS = new Set(['routedMemo', 'routedEffect', 'routedRenderEffect', 'routedOnSettled', 'routedOnCleanup']);
// A module specifier of lib/routed (from lib, "./routed"; from elsewhere, ".../lib/routed").
const ROUTED_SPEC = /^\.{1,2}\/(?:.*\/)?routed(?:\.ts)?$/;
// Array methods that call their function argument synchronously: a function literal passed to one inside a routed
// body still runs in that body. Any other nested function (a handler, a timer, a promise callback) runs later,
// outside it.
const SYNC_CALLBACK_METHODS = new Set(['map', 'flatMap', 'filter', 'find', 'findIndex', 'findLast', 'findLastIndex', 'some', 'every', 'reduce', 'reduceRight', 'forEach', 'sort', 'toSorted']);
const FUNCTION_KINDS = new Set([SyntaxKind.ArrowFunction, SyntaxKind.FunctionExpression, SyntaxKind.FunctionDeclaration, SyntaxKind.MethodDeclaration, SyntaxKind.Constructor, SyntaxKind.GetAccessor, SyntaxKind.SetAccessor]);
const SCOPE_KINDS = new Set([...FUNCTION_KINDS, SyntaxKind.SourceFile, SyntaxKind.Block, SyntaxKind.ModuleBlock, SyntaxKind.CaseBlock, SyntaxKind.ForStatement, SyntaxKind.ForOfStatement, SyntaxKind.ForInStatement]);

/**
 * What the routed rules need before the main walk: the local names of the lib/routed wrappers (aliases included),
 * namespace imports of lib/routed, and the functions that are routed bodies (literals passed to a routed* call, and
 * functions declared in the file and passed to one by name).
 */
function prescanRouted(sourceFile) {
  const aliases = new Map(); // local name -> name exported by lib/routed
  const namespaces = [];
  for (const st of sourceFile.statements ?? []) {
    if (st.kind !== SyntaxKind.ImportDeclaration || !ROUTED_SPEC.test(st.moduleSpecifier?.text ?? '')) continue;
    const bindings = st.importClause?.namedBindings;
    if (bindings?.kind === SyntaxKind.NamedImports) for (const e of bindings.elements) aliases.set(e.name.text, (e.propertyName ?? e.name).text);
    if (bindings?.kind === SyntaxKind.NamespaceImport) namespaces.push({ name: bindings.name.text, node: st });
  }
  const routedName = (callee) => {
    if (callee?.kind === SyntaxKind.Identifier) return aliases.get(callee.text) ?? (ROUTED_CALLS.has(callee.text) ? callee.text : undefined);
    return undefined;
  };
  // bodies: every routed body (the "owns nothing" rule); computes: the first argument of routedMemo, routedEffect
  // and routedRenderEffect, the only place a routed memo is read directly.
  const bodies = new Set();
  const computes = new Set();
  const namedBodies = new Set();
  const namedComputes = new Set();
  const walk = (n) => {
    const name = n.kind === SyntaxKind.CallExpression ? routedName(n.expression) : undefined;
    if (ROUTED_CALLS.has(name)) {
      (n.arguments ?? []).forEach((arg, i) => {
        const isCompute = i === 0 && COMPUTE_CALLS.has(name);
        const a = unparen(arg);
        if (a?.kind === SyntaxKind.ArrowFunction || a?.kind === SyntaxKind.FunctionExpression) {
          bodies.add(a);
          if (isCompute) computes.add(a);
        } else if (a?.kind === SyntaxKind.Identifier) {
          namedBodies.add(a.text);
          if (isCompute) namedComputes.add(a.text);
        }
      });
    }
    n.forEachChild(walk);
  };
  walk(sourceFile);
  const mark = (fn, name) => {
    if (namedBodies.has(name)) bodies.add(fn);
    if (namedComputes.has(name)) computes.add(fn);
  };
  const markNamed = (n) => {
    if (n.kind === SyntaxKind.FunctionDeclaration && n.name) mark(n, n.name.text);
    if (n.kind === SyntaxKind.VariableDeclaration && n.name?.kind === SyntaxKind.Identifier) {
      const init = unparen(n.initializer);
      if (init?.kind === SyntaxKind.ArrowFunction || init?.kind === SyntaxKind.FunctionExpression) mark(init, n.name.text);
    }
    n.forEachChild(markNamed);
  };
  markNamed(sourceFile);
  return { routedName, namespaces, bodies, computes, aliases };
}

const COMPUTE_CALLS = new Set(['routedMemo', 'routedEffect', 'routedRenderEffect']);
const isAsync = (fn) => [...(fn.modifiers ?? [])].some((m) => m.kind === SyntaxKind.AsyncKeyword);

const ROUTED_HELD_MSG = 'a routed memo is held in a variable of its own, not in an object or array, so the read rule can see it';
const ROUTED_BODY_MSG = 'a routed body owns nothing: no JSX and no routed* call inside a function passed to a routed* call';
// Signals and stores that become computations when given a function.
export const DERIVING_PRIMITIVES = new Set(['createSignal', 'createOptimistic', 'createStore', 'createOptimisticStore']);
const COMPUTATION_MSG = `create Solid computations through the src/${ROUTED_MODULE} wrappers`;
const WHITE_SPACE_MSG = 'generated white space is an item of a grid or flex host and moves its baseline: write {" "} in the component';
const HOST_ATTRS_MSG = '{...hostAttrs(...)} runs again on every root attribute change: call it once in the component body (const root = hostAttrs(...)) and spread the result';
const NON_NULL_MSG = 'non-null assertion `x!` (use a lib/crash helper: unwrapSome, expectSome, index, unwrapJi, ...)';

// History narration in comments under src: a comment states what the
// code does; the old source may be its reason in parentheses.
export const NARRATION = [
  /\bported\b/i,
  /\bas before\b/i,
  /\bthe old (?:code|build|builds|loader|hook|version|implementation|app|apps|editor|player|element)(?:'s)?\s+(?:did|didn't|never|\w+ed)\b/i,
  /\bthe old [\w-]+(?:'s)?\s+(?:did|didn't|never|used|was|were|had)\b/i,
  /(?<!\b(?:is|are|was|were|be|been|being|get|gets|got)\s)\bused to\b/i,
  /\bpreviously\b/i,
];

// ---------- parsing ----------

let api;
let parsedCount = 0;
const parsedCache = new Map();

/** Stops the compiler process; call once when done (main and the tests do). */
export function closeParser() {
  api?.close();
  api = undefined;
  parsedCache.clear();
}

const lineStartsOf = (text) => {
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === '\n') starts.push(i + 1);
  return starts;
};
const lineAt = (starts, pos) => {
  let lo = 0;
  let hi = starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts[mid] <= pos) lo = mid;
    else hi = mid - 1;
  }
  return lo + 1;
};

/** CSS comments (CSS has no strings that hide comment markers in this project's style files). */
function cssComments(text) {
  const starts = lineStartsOf(text);
  return [...text.matchAll(/\/\*([\s\S]*?)\*\//g)].map((m) => ({ kind: 'block', text: m[1], line: lineAt(starts, m.index) }));
}

/** Whether `statement` is `rethrowIfCrash(<name>);` (or `<object>.rethrowIfCrash(<name>);`). */
function startsWithRethrow(statement, name) {
  if (statement?.kind !== SyntaxKind.ExpressionStatement) return false;
  const call = statement.expression;
  if (call?.kind !== SyntaxKind.CallExpression) return false;
  const callee = call.expression;
  const calleeName = callee?.kind === SyntaxKind.Identifier ? callee.text : callee?.kind === SyntaxKind.PropertyAccessExpression ? callee.name?.text : undefined;
  const args = call.arguments ? [...call.arguments] : [];
  return calleeName === 'rethrowIfCrash' && args.length === 1 && args[0].kind === SyntaxKind.Identifier && args[0].text === name;
}

const isStringLiteral = (n) => n !== undefined && (n.kind === SyntaxKind.StringLiteral || n.kind === SyntaxKind.NoSubstitutionTemplateLiteral);
const unparen = (n) => {
  let e = n;
  while (e?.kind === SyntaxKind.ParenthesizedExpression) e = e.expression;
  return e;
};
const isCastThroughUnknown = (n) =>
  (n?.kind === SyntaxKind.AsExpression || n?.kind === SyntaxKind.TypeAssertionExpression) &&
  (n.type?.kind === SyntaxKind.UnknownKeyword || n.type?.kind === SyntaxKind.AnyKeyword);

/**
 * Parses TypeScript or TSX with the TypeScript compiler and collects what the rules need: comments,
 * module references (with the names imported from them) and code findings that need the syntax tree.
 */
export function analyze(rel, text) {
  const key = `${rel}\0${text}`;
  const cached = parsedCache.get(key);
  if (cached) return cached;
  api ??= new API();
  const ext = rel.endsWith('.tsx') ? '.tsx' : '.ts';
  const { sourceFile, lease } = api.createSourceFile(`/check-source/${parsedCount++}/file${ext}`, text);
  const starts = lineStartsOf(text);
  const line = (n) => lineAt(starts, n.getStart());
  const comments = [];
  const seenComments = new Set();
  const addComment = (pos, end) => {
    if (seenComments.has(pos)) return;
    seenComments.add(pos);
    const raw = text.slice(pos, end);
    const block = raw.startsWith('/*');
    comments.push({ kind: block ? 'block' : 'line', text: block ? raw.slice(2, -2) : raw.slice(2), line: lineAt(starts, pos) });
  };
  const refs = [];
  const findings = [];
  const solidNamespaces = new Set();
  const packageNamespaces = new Set();
  const solidAliases = new Map(); // local name -> name exported by solid-js
  const propertyAccesses = [];
  const identifiers = [];
  const qualifiedLefts = [];
  const calls = [];
  const localFunctions = new Set();
  const routed = prescanRouted(sourceFile);
  for (const ns of routed.namespaces) {
    findings.push({ line: line(ns.node), msg: `namespace import of lib/routed ("${ns.name}"): import the wrappers by name, so the routed rules see them`, routedBody: true });
  }
  const syncArgs = new Set();
  // Declarations by scope, to resolve a call `x()` to the `x` it names.
  const scopeStack = [];
  let nextScope = 0;
  const decls = [];
  const memoAssignments = [];
  const memoCalls = [];
  let routedDepth = 0;
  let computeDepth = 0;
  // The async compute being walked, and whether an await has been met in it.
  let asyncCompute = null;
  // The local function (const f = () => ..., function f) being walked, for helpers called only from computes.
  const localFnNames = new Map();
  let localFn = null;
  // Routed memos placed in an object or an array, resolved after the walk.
  const heldInContainer = [];
  const isRoutedMemoCall = (e) => e?.kind === SyntaxKind.CallExpression && routed.routedName(e.expression) === 'routedMemo';
  const visit = (n) => {
    forEachLeadingCommentRange(text, n.pos, addComment);
    forEachTrailingCommentRange(text, n.end, addComment);
    const savedDepth = routedDepth;
    const savedCompute = computeDepth;
    const savedAsync = asyncCompute;
    const savedLocalFn = localFn;
    if (FUNCTION_KINDS.has(n.kind) && !syncArgs.has(n)) localFn = localFnNames.get(n) ?? null;
    if (routed.computes.has(n)) {
      routedDepth += 1;
      computeDepth += 1;
      asyncCompute = isAsync(n) ? { awaited: false } : null;
      if (asyncCompute) findings.push({ line: line(n), msg: `an async compute: ${ASYNC_READ_MSG}`, asyncRead: true });
    } else if (routed.bodies.has(n)) {
      routedDepth += 1;
      computeDepth = 0;
      asyncCompute = null;
    } else if (FUNCTION_KINDS.has(n.kind) && !syncArgs.has(n)) {
      routedDepth = 0;
      computeDepth = 0;
      asyncCompute = null;
    }
    switch (n.kind) {
      case SyntaxKind.JsxElement:
      case SyntaxKind.JsxSelfClosingElement:
      case SyntaxKind.JsxFragment:
        if (routedDepth > 0) findings.push({ line: line(n), msg: ROUTED_BODY_MSG, routedBody: true });
        break;
      case SyntaxKind.ImportDeclaration: {
        const spec = n.moduleSpecifier?.text;
        const bindings = n.importClause?.namedBindings;
        const names = bindings?.kind === SyntaxKind.NamedImports ? [...bindings.elements].map((e) => (e.propertyName ?? e.name).text) : [];
        if (bindings?.kind === SyntaxKind.NamespaceImport && spec === 'solid-js') solidNamespaces.add(bindings.name.text);
        if (bindings?.kind === SyntaxKind.NamespaceImport && SOLID_PACKAGES.has(spec)) packageNamespaces.add(bindings.name.text);
        if (bindings?.kind === SyntaxKind.NamedImports && spec === 'solid-js') for (const e of bindings.elements) solidAliases.set(e.name.text, (e.propertyName ?? e.name).text);
        refs.push({ spec, line: line(n), names });
        break;
      }
      case SyntaxKind.ExportDeclaration:
        if (n.moduleSpecifier?.text === 'solid-js' && n.exportClause?.kind !== SyntaxKind.NamedExports) {
          findings.push({ line: line(n), msg: 'export * from "solid-js" (re-export names one by one, so the import rules see them)', computation: true });
        }
        if (n.moduleSpecifier) refs.push({ spec: n.moduleSpecifier.text, line: line(n), names: n.exportClause?.kind === SyntaxKind.NamedExports ? [...n.exportClause.elements].map((e) => (e.propertyName ?? e.name).text) : [] });
        break;
      case SyntaxKind.ImportType:
        if (isStringLiteral(n.argument?.literal)) refs.push({ spec: n.argument.literal.text, line: line(n), names: [] });
        break;
      case SyntaxKind.NonNullExpression:
        findings.push({ line: line(n), msg: NON_NULL_MSG, nonNull: true });
        break;
      case SyntaxKind.JsxSpreadAttribute:
        if (unparen(n.expression)?.kind === SyntaxKind.CallExpression && unparen(n.expression).expression?.text === 'hostAttrs')
          findings.push({ line: line(n), msg: HOST_ATTRS_MSG });
        break;
      case SyntaxKind.CallExpression:
        {
          const callee = n.expression;
          if (callee?.kind === SyntaxKind.Identifier) calls.push({ local: callee.text, first: n.arguments?.[0], line: line(n) });
          if (ROUTED_CALLS.has(routed.routedName(callee)) && routedDepth > 0) findings.push({ line: line(n), msg: ROUTED_BODY_MSG, routedBody: true });
          if (callee?.kind === SyntaxKind.PropertyAccessExpression && SYNC_CALLBACK_METHODS.has(callee.name?.text)) {
            for (const arg of n.arguments ?? []) syncArgs.add(unparen(arg));
          }
          if (callee?.kind === SyntaxKind.Identifier) {
            memoCalls.push({ name: callee.text, line: line(n), inBody: computeDepth > 0, afterAwait: asyncCompute?.awaited === true, localFn, chain: [...scopeStack] });
          }
          else if (callee?.kind === SyntaxKind.PropertyAccessExpression && callee.expression?.kind === SyntaxKind.Identifier) {
            calls.push({ object: callee.expression.text, local: callee.name?.text, first: n.arguments?.[0], line: line(n) });
          }
        }
        if (n.expression?.kind === SyntaxKind.PropertyAccessExpression && n.expression.name?.text === 'catch') {
          const callback = n.arguments?.[0];
          const param = callback?.parameters?.[0]?.name;
          const isFunction = callback?.kind === SyntaxKind.ArrowFunction || callback?.kind === SyntaxKind.FunctionExpression;
          const first = callback?.body?.kind === SyntaxKind.Block ? callback.body.statements?.[0] : undefined;
          if (!(isFunction && param?.kind === SyntaxKind.Identifier && startsWithRethrow(first, param.text))) {
            findings.push({ line: line(n), msg: 'a .catch( callback must be a function whose block starts with rethrowIfCrash(<error>)', catchRule: true });
          }
        }
        // In trap mode a rejection handler that keeps a crash to itself loses it, as a .catch( callback does.
        if (n.expression?.kind === SyntaxKind.PropertyAccessExpression && n.expression.name?.text === 'then' && (n.arguments?.length ?? 0) > 1) {
          const callback = unparen(n.arguments[1]);
          const param = callback?.parameters?.[0]?.name;
          const isFunction = callback?.kind === SyntaxKind.ArrowFunction || callback?.kind === SyntaxKind.FunctionExpression;
          const first = callback?.body?.kind === SyntaxKind.Block ? callback.body.statements?.[0] : undefined;
          const isHandleCrash = callback?.kind === SyntaxKind.Identifier && callback.text === 'handleCrash';
          if (!isHandleCrash && !(isFunction && param?.kind === SyntaxKind.Identifier && startsWithRethrow(first, param.text))) {
            findings.push({ line: line(n), msg: 'the second argument of .then( must be handleCrash or a function whose block starts with rethrowIfCrash(<error>)', catchRule: true, thenRule: true });
          }
        }
        if (n.expression?.kind === SyntaxKind.ImportKeyword) {
          const arg = n.arguments?.[0];
          if (isStringLiteral(arg) && arg.text === 'solid-js') findings.push({ line: line(n), msg: 'import("solid-js") (import its names statically, so the rules see them)', computation: true });
          if (isStringLiteral(arg)) refs.push({ spec: arg.text, line: line(n), names: [] });
          else findings.push({ line: line(n), msg: 'import() with a computed argument (use a literal path)' });
        }
        break;
      case SyntaxKind.NewExpression: {
        const args = n.arguments ? [...n.arguments] : [];
        const base = args[1];
        const isMetaUrl = base?.kind === SyntaxKind.PropertyAccessExpression && base.expression?.kind === SyntaxKind.MetaProperty && base.name?.text === 'url';
        if (n.expression?.kind === SyntaxKind.Identifier && n.expression.text === 'URL' && isMetaUrl) {
          if (isStringLiteral(args[0])) {
            if (args[0].text.startsWith('.')) refs.push({ spec: args[0].text, line: line(n), names: [], url: true });
          } else findings.push({ line: line(n), msg: 'new URL(..., import.meta.url) with a computed path (use a literal path)' });
        }
        break;
      }
      case SyntaxKind.AnyKeyword:
        findings.push({ line: line(n), msg: '`any` type' });
        break;
      case SyntaxKind.TypeAssertionExpression:
        findings.push({ line: line(n), msg: 'blanket cast: <T>x (use narrowing or a guard)' });
        break;
      case SyntaxKind.AsExpression:
        if (isCastThroughUnknown(unparen(n.expression))) findings.push({ line: line(n), msg: 'blanket cast through unknown or any (x as unknown as T)' });
        else if (n.type?.kind === SyntaxKind.AnyKeyword) findings.push({ line: line(n), msg: 'blanket cast: as any' });
        else if (!(n.type?.kind === SyntaxKind.TypeReference && n.type.typeName?.text === 'const')) {
          findings.push({ line: line(n), msg: 'type assertion `as T` outside src/contract and src/lib (use narrowing or a guard from lib)', plainCast: true });
        }
        break;
      case SyntaxKind.CatchClause: {
        const binding = n.variableDeclaration?.name;
        const first = n.block?.statements?.[0];
        if (!(binding?.kind === SyntaxKind.Identifier && startsWithRethrow(first, binding.text))) {
          findings.push({ line: line(n), msg: 'a catch clause must bind the error and start with rethrowIfCrash(<error>)', catchRule: true });
        }
        break;
      }
      case SyntaxKind.JsxAttribute:
        if (n.name?.kind === SyntaxKind.JsxNamespacedName || n.name?.text === 'classList') findings.push({ line: line(n), msg: 'Solid 1 JSX (classList, use:, on:, attr:, bool:, oncapture:)' });
        break;
      case SyntaxKind.PropertyAccessExpression:
        if (n.expression?.kind === SyntaxKind.Identifier) propertyAccesses.push({ object: n.expression.text, name: n.name?.text, line: line(n) });
        if (n.name?.text === 'resetPortingDefects') findings.push({ line: line(n), msg: 'resetPortingDefects is for tests', resetRule: true });
        break;
      case SyntaxKind.QualifiedName:
        if (n.left?.kind === SyntaxKind.Identifier) qualifiedLefts.push(n.left.text);
        break;
      case SyntaxKind.Identifier:
        identifiers.push({ text: n.text, line: line(n) });
        break;
      case SyntaxKind.FunctionDeclaration:
        if (n.name) localFnNames.set(n, n.name.text);
        if (n.name) {
          localFunctions.add(n.name.text);
          decls.push({ name: n.name.text, scope: scopeStack[scopeStack.length - 1], memo: false });
        }
        break;
      case SyntaxKind.VariableDeclaration: {
        const init = unparen(n.initializer);
        if (n.name?.kind === SyntaxKind.Identifier && [SyntaxKind.ArrowFunction, SyntaxKind.FunctionExpression].includes(init?.kind)) localFunctions.add(n.name.text);
        if (n.name?.kind === SyntaxKind.Identifier) decls.push({ name: n.name.text, scope: scopeStack[scopeStack.length - 1], memo: isRoutedMemoCall(init) });
        if (n.name?.kind === SyntaxKind.Identifier && (init?.kind === SyntaxKind.ArrowFunction || init?.kind === SyntaxKind.FunctionExpression)) localFnNames.set(init, n.name.text);
        break;
      }
      case SyntaxKind.PropertyAssignment:
      case SyntaxKind.ShorthandPropertyAssignment:
      case SyntaxKind.ArrayLiteralExpression: {
        const held = n.kind === SyntaxKind.ArrayLiteralExpression ? [...(n.elements ?? [])] : [n.kind === SyntaxKind.PropertyAssignment ? n.initializer : n.name];
        for (const h of held.map(unparen)) {
          if (isRoutedMemoCall(h)) findings.push({ line: line(h), msg: ROUTED_HELD_MSG, routedBody: true });
          else if (h?.kind === SyntaxKind.Identifier) heldInContainer.push({ name: h.text, line: line(h), chain: [...scopeStack] });
        }
        break;
      }
      case SyntaxKind.Parameter:
        if (n.name?.kind === SyntaxKind.Identifier) decls.push({ name: n.name.text, scope: scopeStack[scopeStack.length - 1], memo: false });
        break;
      case SyntaxKind.BinaryExpression:
        if (n.operatorToken?.kind === SyntaxKind.EqualsToken && n.left?.kind === SyntaxKind.Identifier && isRoutedMemoCall(unparen(n.right))) {
          memoAssignments.push({ name: n.left.text, chain: [...scopeStack] });
        }
        break;
      default:
        break;
    }
    const scoped = SCOPE_KINDS.has(n.kind);
    if (scoped) scopeStack.push(nextScope++);
    n.forEachChild(visit);
    // The operand of an await is evaluated before the suspension, so the mark comes after it.
    if (n.kind === SyntaxKind.AwaitExpression && asyncCompute) asyncCompute.awaited = true;
    if (scoped) scopeStack.pop();
    if (FUNCTION_KINDS.has(n.kind)) localFn = savedLocalFn;
    routedDepth = savedDepth;
    computeDepth = savedCompute;
    asyncCompute = savedAsync;
  };
  visit(sourceFile);
  // The declaration a name resolves to from a scope chain: the one in the innermost enclosing scope.
  const resolve = (name, chain) => {
    let best;
    let bestDepth = -1;
    for (const d of decls) {
      if (d.name !== name) continue;
      const at = chain.lastIndexOf(d.scope);
      if (at > bestDepth) {
        best = d;
        bestDepth = at;
      }
    }
    return best;
  };
  for (const a of memoAssignments) {
    const d = resolve(a.name, a.chain);
    if (d) d.memo = true;
  }
  for (const h of heldInContainer) {
    if (resolve(h.name, h.chain)?.memo) findings.push({ line: h.line, msg: ROUTED_HELD_MSG, routedBody: true });
  }
  // A local helper whose every call is inside a compute runs in that compute.
  const calledOnlyFromComputes = (fn) => {
    const sites = memoCalls.filter((c) => c.name === fn);
    return sites.length > 0 && sites.every((c) => c.inBody);
  };
  // A routed* name is used only as a callee (and in its import), so no alias can hide a call.
  for (const [local, imported] of routed.aliases) {
    if (!ROUTED_CALLS.has(imported)) continue;
    const uses = identifiers.filter((i) => i.text === local).length;
    const asCallee = calls.filter((c) => c.object === undefined && c.local === local).length;
    if (uses > asCallee + 1) findings.push({ line: identifiers.filter((i) => i.text === local).at(-1).line, msg: `the lib/routed name "${local}" is used other than as a call`, routedBody: true });
  }
  for (const c of memoCalls) {
    if (!resolve(c.name, c.chain)?.memo) continue;
    if (!c.inBody && c.localFn && calledOnlyFromComputes(c.localFn)) continue;
    if (!c.inBody) findings.push({ line: c.line, msg: `read the routed memo "${c.name}" through emitted(${c.name}) outside a compute`, routedBody: true });
    else if (c.afterAwait) findings.push({ line: c.line, msg: `read the routed memo "${c.name}" before the first await of an async compute`, routedBody: true });
  }
  lease?.dispose?.();
  for (const p of propertyAccesses) {
    if (solidNamespaces.has(p.object) && SOLID1_NAMES.has(p.name)) findings.push({ line: p.line, msg: `Solid 1 API "${p.name}" (see the Solid 2 idioms page)` });
    if (packageNamespaces.has(p.object) && BOUNDARY_NAMES.has(p.name)) findings.push({ line: p.line, msg: ERRORED_MSG, erroredRule: true });
    if (solidNamespaces.has(p.object) && COMPUTATION_PRIMITIVES.has(p.name)) findings.push({ line: p.line, msg: `${p.name}: ${COMPUTATION_MSG}`, computation: true });
    if (packageNamespaces.has(p.object) && ASYNC_READ_NAMES.has(p.name)) findings.push({ line: p.line, msg: `${p.name}: ${ASYNC_READ_MSG}`, asyncRead: true });
  }
  // A solid-js namespace is used only as `S.name` (or `S.Type`): element access, destructuring or passing it on
  // would hide which names are used.
  for (const ns of solidNamespaces) {
    const uses = identifiers.filter((i) => i.text === ns);
    const plain = propertyAccesses.filter((p) => p.object === ns).length + qualifiedLefts.filter((q) => q === ns).length + 1;
    if (uses.length > plain) findings.push({ line: uses[uses.length - 1].line, msg: `the solid-js namespace "${ns}" is used other than as ${ns}.name`, computation: true });
  }
  // The function form of a signal or store, through any alias or the namespace; an inline function or one
  // declared in this file counts (an imported function cannot be seen here).
  for (const c of calls) {
    const imported = c.object === undefined ? solidAliases.get(c.local) ?? c.local : solidNamespaces.has(c.object) ? c.local : undefined;
    if (!DERIVING_PRIMITIVES.has(imported)) continue;
    const first = unparen(c.first);
    const isFunction = first?.kind === SyntaxKind.ArrowFunction || first?.kind === SyntaxKind.FunctionExpression || (first?.kind === SyntaxKind.Identifier && localFunctions.has(first.text));
    if (isFunction) findings.push({ line: c.line, msg: `${imported}(fn) is a computation: ${COMPUTATION_MSG}`, computation: true });
  }
  comments.sort((a, b) => a.line - b.line);
  const result = { comments, refs, findings };
  parsedCache.set(key, result);
  return result;
}

/** Consecutive line comments form one group, so a rule sees a whole sentence. */
function commentGroups(comments) {
  const groups = [];
  for (const c of comments) {
    const prev = groups[groups.length - 1];
    if (c.kind === 'line' && prev && prev.kind === 'line' && prev.lastLine === c.line - 1) {
      prev.text += '\n' + c.text;
      prev.lastLine = c.line;
    } else groups.push({ kind: c.kind, text: c.text, line: c.line, lastLine: c.line + c.text.split('\n').length - 1 });
  }
  return groups;
}

const CODE_LINE = [
  /^\s*(import|export)\s+[\w{*]/,
  /^\s*(const|let|var)\s+[\w{[]+\s*(:[^=]+)?=/,
  /^\s*(return|throw)\b.*;\s*$/,
  /^\s*(if|for|while|switch)\s*\(.*\)\s*\{?\s*$/,
  /^\s*(async\s+)?function\s*\w*\s*\(/,
  /^\s*[\w.$[\]]+\s*\(.*\)\s*;\s*$/,
  /^\s*[\w.$[\]]+\s*(=|\+=|-=)\s*[^=].*;\s*$/,
  /^\s*[}\])]+[;,)]*\s*$/,
  /^\s*<\/?[A-Za-z][\w.-]*(\s[^>]*)?\/?>\s*$/,
];
const CSS_CODE_LINE = [/^\s*[-a-z]+\s*:\s*[^;]+;\s*$/, /^\s*[.#:\w][^{]*\{\s*$/, /^\s*\}\s*$/];

const PATH_LINE = /[\w./-]+\.(rs|ts|tsx|js|mjs|css|html|toml|json|md|yml):\d+/;

export function checkComments(rel, text, { css = false } = {}) {
  const findings = [];
  const comments = css ? cssComments(text) : analyze(rel, text).comments;
  for (const g of commentGroups(comments)) {
    const lines = g.text.split('\n').map((l) => l.replace(/^\s*\*\s?/, ''));
    lines.forEach((l, k) => {
      if (l.trim() === '') return;
      const patterns = css ? CSS_CODE_LINE : CODE_LINE;
      if (patterns.some((re) => re.test(l))) findings.push(`${rel}:${g.line + k}: commented-out code: ${l.trim().slice(0, 100)}`);
    });
    const t = g.text;
    if ((/\b(TODO|FIXME|XXX|HACK)\b/.test(t) || /migrate later/i.test(t)) && !/(?<!\w)#\d+\b/.test(t)) findings.push(`${rel}:${g.line}: TODO/FIXME without the number of its GitHub issue (#123)`);
    if (/Legacy behavior:/.test(t)) {
      if (!PATH_LINE.test(t)) findings.push(`${rel}:${g.line}: "Legacy behavior:" needs the old source path:line`);
      if (!/\bPB-[A-Z0-9][\w-]*/.test(t)) findings.push(`${rel}:${g.line}: "Legacy behavior:" needs its preserved-bug ID (PB-...)`);
    }
    if (/Differs from\b/.test(t) && !PATH_LINE.test(t)) findings.push(`${rel}:${g.line}: "Differs from" needs the old source path:line`);
    if (/\bported from\b|\bold version did\b/i.test(t)) findings.push(`${rel}:${g.line}: history narration in a comment (say why, not where it came from)`);
    else if (rel.startsWith('src/')) {
      const phrase = NARRATION.map((re) => t.match(re)).find((m) => m);
      if (phrase) findings.push(`${rel}:${g.line}: history narration in a comment ("${phrase[0]}"): state what the code does, with the old source as the reason in parentheses`);
    }
    if (/@ts-ignore|@ts-nocheck/.test(t)) findings.push(`${rel}:${g.line}: suppressed type error (@ts-ignore/@ts-nocheck)`);
    if (/@ts-expect-error/.test(t) && !/(^|\/)type-tests\/|\.type-test\.tsx?$/.test(rel)) findings.push(`${rel}:${g.line}: @ts-expect-error outside a type test`);
    if (/eslint-disable/.test(t)) findings.push(`${rel}:${g.line}: lint suppression`);
  }
  return findings;
}

// ---------- layers ----------

/** The layer of a file under src: rank (higher may import lower) and unit (siblings of equal rank). */
export function layerOf(srcRel) {
  const p = srcRel.split('/');
  switch (p[0]) {
    case 'entries': return { rank: 6, unit: 'entries', layer: 'entries' };
    case 'pages': return { rank: 5, unit: `pages/${p[1]}`, layer: 'pages' };
    case 'module':
      if (p[1] === 'kinds') return { rank: 5, unit: `module/kinds/${p[2]}`, layer: 'module/kinds' };
      if (p[1] === 'legacy') return { rank: 5, unit: 'module/legacy', layer: 'module/kinds' };
      if (p[1] === 'groups') return { rank: 4, unit: `module/groups/${p[2]}`, layer: 'module/groups' };
      if (p[1] === 'systems' || p[1] === 'shell') return { rank: 3, unit: `module/${p[1]}`, layer: `module/${p[1]}` };
      return null;
    case 'ui': return { rank: 2, unit: 'ui', layer: 'ui' };
    case 'lib': return { rank: 1, unit: 'lib', layer: 'lib' };
    case 'contract': return { rank: 0, unit: 'contract', layer: 'contract' };
    default: return null;
  }
}

// Tests, and a directory's test support module (testing.ts), may use the test runner and node: modules.
const isTestFile = (rel) => /\.test\.tsx?$/.test(rel) || /(^|\/)testing\.ts$/.test(rel);

export function checkImports(srcRel, text, existsInSrc) {
  const findings = [];
  const rel = `src/${srcRel}`;
  const from = layerOf(srcRel);
  if (!from) {
    findings.push(`${rel}: not inside a known layer (entries, pages, module/{kinds,legacy,groups,systems,shell}, ui, lib, contract)`);
    return findings;
  }
  const entryTargets = new Set();
  for (const { spec, line, names } of analyze(srcRel, text).refs) {
    const where = `${rel}:${line}`;
    if (!spec.startsWith('.')) {
      const pkg = spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0];
      if (SOLID1_PATHS.has(spec)) { findings.push(`${where}: Solid 1 import path "${spec}" (Solid 2: solid-js and @solidjs/web)`); continue; }
      if (spec.startsWith('node:')) { if (!isTestFile(srcRel)) findings.push(`${where}: node: import outside a test`); continue; }
      if (ALLOWED_PACKAGES.has(spec) || (isTestFile(srcRel) && TEST_PACKAGES.has(pkg))) {
        if (spec === 'solid-js') {
          for (const name of names) if (SOLID1_NAMES.has(name)) findings.push(`${where}: Solid 1 API "${name}" (see the Solid 2 idioms page)`);
        }
        continue;
      }
      if (SLATE_PACKAGES.has(spec) && srcRel.startsWith(SLATE_DIR)) continue;
      if (SINGLE_FILE_PACKAGES.has(spec) && SINGLE_FILE_PACKAGES.get(spec) === srcRel.replace(/\.test\.ts$/, '.ts')) continue;
      findings.push(`${where}: package "${spec}" is not in the allowed list of build-utils/check-source.mjs`);
      continue;
    }
    const target = path.posix.normalize(path.posix.join(path.posix.dirname(srcRel), spec));
    if (target.startsWith('..')) {
      if (!ALLOWED_OUTSIDE_SRC.get(srcRel)?.has(target)) findings.push(`${where}: imports outside frontend/src ("${spec}")`);
      continue;
    }
    if (target.startsWith(SLATE_DIR) && !srcRel.startsWith(SLATE_DIR) && srcRel !== SLATE_COMPONENT) {
      findings.push(`${where}: only src/${SLATE_COMPONENT} imports the React editor in src/${SLATE_DIR} ("${spec}")`);
      continue;
    }
    const to = layerOf(target);
    if (!to) { findings.push(`${where}: imports "${spec}", which is in no layer`); continue; }
    // The contract's only surface is its index.
    if (to.layer === 'contract' && from.layer !== 'contract' && !/^contract\/index(\.ts)?$/.test(target)) {
      findings.push(`${where}: import the contract through src/contract/index.ts, not "${spec}"`);
      continue;
    }
    if (from.layer === 'entries') {
      if (to.layer !== 'pages' && to.layer !== 'module/kinds') findings.push(`${where}: an entry imports one page or one kind, not ${to.layer}`);
      else entryTargets.add(to.unit);
      continue;
    }
    if (to.rank > from.rank) findings.push(`${where}: ${from.layer} must not import ${to.layer} (upward)`);
    // A test of a system may mount it inside the shell it lives in.
    else if (to.rank === from.rank && to.unit !== from.unit && !(from.layer === 'module/systems' && to.layer === 'module/shell' && isTestFile(srcRel))) findings.push(`${where}: ${from.unit} must not import ${to.unit} (sideways)`);
    if (existsInSrc && !existsInSrc(target)) findings.push(`${where}: "${spec}" does not resolve to a file`);
  }
  if (entryTargets.size > 1) findings.push(`${rel}: an entry imports one page or one kind; this one imports ${[...entryTargets].join(', ')}`);
  return findings;
}

export function checkCode(srcRel, text, existsInSrc = null) {
  const rel = `src/${srcRel}`;
  const findings = [];
  const isCss = srcRel.endsWith('.css');
  findings.push(...checkComments(rel, text, { css: isCss }));
  if (isCss) {
    const starts = lineStartsOf(text);
    for (const m of text.matchAll(/content:\s*(["'])\s+\1/g)) findings.push(`${rel}:${lineAt(starts, m.index)}: ${WHITE_SPACE_MSG}`);
    return findings;
  }
  const test = isTestFile(srcRel);
  // A plain `as T` is allowed at the trust boundaries (contract, lib) and in tests.
  const castsAllowed = test || srcRel.startsWith('contract/') || srcRel.startsWith('lib/');
  const { findings: facts, refs } = analyze(srcRel, text);
  const computationsAllowed = test || srcRel === ROUTED_MODULE || srcRel === BOUNDARY_MODULE;
  for (const f of facts) {
    if (f.plainCast && castsAllowed) continue;
    // The routed wrappers are where a crash is handled, so their catches route the error instead of rethrowing it.
    if (f.catchRule && (test || srcRel === ROUTED_MODULE)) continue;
    // The loader's handlers pass a crash to handleCrash themselves.
    if (f.thenRule && srcRel === 'lib/async-loader.ts') continue;
    if (f.nonNull && test) continue;
    if (f.computation && computationsAllowed) continue;
    if (f.asyncRead && computationsAllowed) continue;
    if ((f.routedBody || f.resetRule) && test) continue;
    findings.push(`${rel}:${f.line}: ${f.msg}`);
  }
  if (srcRel !== BOUNDARY_MODULE) for (const r of refs) if (SOLID_PACKAGES.has(r.spec) && r.names.some((name) => BOUNDARY_NAMES.has(name))) findings.push(`${rel}:${r.line}: ${ERRORED_MSG}`);
  // Only tests cause a porting defect on purpose, so only tests may reset the counter.
  if (!test) for (const r of refs) if (r.names.includes('resetPortingDefects')) findings.push(`${rel}:${r.line}: resetPortingDefects is for tests`);
  if (!computationsAllowed) {
    for (const r of refs) {
      if (r.spec !== 'solid-js') continue;
      for (const name of r.names) if (COMPUTATION_PRIMITIVES.has(name)) findings.push(`${rel}:${r.line}: ${name}: ${COMPUTATION_MSG}`);
    }
    for (const r of refs) {
      if (!SOLID_PACKAGES.has(r.spec)) continue;
      for (const name of r.names) if (ASYNC_READ_NAMES.has(name)) findings.push(`${rel}:${r.line}: ${name}: ${ASYNC_READ_MSG}`);
      if (r.spec === '@solidjs/web') for (const name of r.names) if (WEB_COMPUTATIONS.has(name)) findings.push(`${rel}:${r.line}: ${name}: ${COMPUTATION_MSG}`);
    }
  }
  findings.push(...checkImports(srcRel, text, existsInSrc));
  return findings;
}

const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function checkFileName(srcRel) {
  const rel = `src/${srcRel}`;
  // The golden vectors of a kind, captured from the old build and read by common.test.ts beside them.
  if (/^module\/kinds\/[a-z0-9-]+\/common\/common\.golden\.json$/.test(srcRel)) return [];
  const findings = [];
  const parts = srcRel.split('/');
  const base = parts.pop();
  for (const dir of parts) if (!KEBAB.test(dir)) findings.push(`${rel}: directory "${dir}" is not kebab-case`);
  // Pictures that ship inside a bundle lie in a directory named art.
  const isPicture = parts.at(-1) === 'art' && /\.(png|jpg)$/.test(base);
  const stem = isPicture ? base.replace(/\.(png|jpg)$/, '') : base.replace(/(\.(test|module|d|type-test))?\.(ts|tsx|css)$/, '');
  if (stem === base) findings.push(`${rel}: unexpected file type`);
  else if (!KEBAB.test(stem)) findings.push(`${rel}: file name "${base}" is not kebab-case`);
  if (parts[0] === 'lib' && base.endsWith('.tsx')) findings.push(`${rel}: lib holds no JSX (.tsx belongs in ui or above)`);
  if (parts[0] === 'entries') {
    const bundle = parts.slice(1).join('/');
    if (base !== 'index.tsx') findings.push(`${rel}: an entry directory holds only index.tsx`);
    else if (!BUNDLE_PATTERN.test(bundle)) findings.push(`${rel}: "${bundle}" is not a pages-server bundle path`);
  }
  return findings;
}

// ---------- installed packages ----------

const allowsSolid1 = (range) => range === '*' || range === 'latest' || /(^|[\s|^~=<>v])1(\.|\s|$|\.x)/.test(range) || /^>=?\s*0|^>=?\s*1/.test(range.trim());

export function checkPackages(nodeModules) {
  const findings = [];
  const solidVersions = [];
  const visit = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!e.isDirectory() || e.name.startsWith('.')) continue;
      const p = path.join(dir, e.name);
      if (e.name.startsWith('@')) { visit(p); continue; }
      const pj = path.join(p, 'package.json');
      if (fs.existsSync(pj)) {
        const pkg = JSON.parse(fs.readFileSync(pj, 'utf8'));
        if (pkg.name === 'solid-js') solidVersions.push(`${pkg.version} (${path.relative(frontendDir, p)})`);
        for (const field of ['dependencies', 'peerDependencies', 'optionalDependencies']) {
          const range = pkg[field]?.['solid-js'];
          if (range !== undefined && allowsSolid1(range)) findings.push(`${path.relative(frontendDir, p)}: ${field} solid-js "${range}" admits Solid 1`);
        }
        if (pkg.dependencies?.['solid-js'] || pkg.peerDependencies?.['solid-js']) {
          for (const f of listJs(p)) {
            const src = fs.readFileSync(f, 'utf8');
            if (/from\s*["']solid-js\/(web|store)["']|require\(\s*["']solid-js\/(web|store)["']\s*\)/.test(src)) findings.push(`${path.relative(frontendDir, f)}: imports a Solid 1 path`);
          }
        }
      }
      visit(path.join(p, 'node_modules'));
    }
  };
  visit(nodeModules);
  if (solidVersions.length !== 1) findings.push(`node_modules: expected exactly one solid-js, found ${solidVersions.length}: ${solidVersions.join(', ')}`);
  else if (!/^2\./.test(solidVersions[0])) findings.push(`node_modules: solid-js ${solidVersions[0]} is not 2.x`);
  return findings;
}

function listJs(dir) {
  const out = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.name === 'node_modules') continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(c|m)?js$/.test(e.name)) out.push(p);
    }
  };
  walk(dir);
  return out;
}

// ---------- main ----------

function listSrc(srcDir) {
  const out = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      const rel = path.relative(srcDir, p).split(path.sep).join('/');
      // Written only by contract:generate and checked by contract:check.
      if (rel === 'contract/generated') continue;
      if (e.isDirectory()) walk(p);
      else out.push(rel);
    }
  };
  walk(srcDir);
  return out.sort();
}

function main() {
  const srcDir = path.join(frontendDir, 'src');
  const files = listSrc(srcDir);
  const findings = [];
  const exists = (target) => ['', '.ts', '.tsx', '/index.ts', '/index.tsx'].some((ext) => fs.existsSync(path.join(srcDir, target.replace(/(\/art\/[^/]+\.(?:png|jpg))\?inline$/, '$1') + ext)));
  for (const rel of files) {
    if (/\.json$/.test(rel) && rel.startsWith('contract/')) continue; // wire fixtures
    findings.push(...checkFileName(rel));
    const text = fs.readFileSync(path.join(srcDir, rel), 'utf8');
    if (/mediafair/i.test(text)) findings.push(`src/${rel}: names the prior-art project`);
    if (/\.(ts|tsx|css)$/.test(rel)) findings.push(...checkCode(rel, text, exists));
  }
  // The new build scripts and config follow the comment rules too (except this file and its test, which
  // spell out the patterns they look for).
  const scripts = ['vite.config.ts', ...fs.readdirSync(path.join(frontendDir, 'build-utils')).filter((f) => /\.(mjs|ts)$/.test(f) && !f.startsWith('check-source.')).map((f) => `build-utils/${f}`)];
  for (const rel of scripts) findings.push(...checkComments(rel, fs.readFileSync(path.join(frontendDir, rel), 'utf8')));
  findings.push(...checkPackages(path.join(frontendDir, 'node_modules')));
  closeParser();

  if (findings.length) {
    console.error(`check-source: ${findings.length} finding(s):`);
    for (const f of findings) console.error('  ' + f);
    process.exit(1);
  }
  console.log(`check-source: ok (${files.length} files under src, ${scripts.length} build scripts, installed packages)`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
