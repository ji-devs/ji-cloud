// Builds the Solid bundles: one Vite build per entry under src/entries (the entry's directory is the
// pages-server bundle path), then writes the static files: those of static/ (the icons, manifest.json and
// service-worker.js), head.css from src/ui/styles/tokens.css and vmsg.wasm, the encoder of the microphone recorder,
// from the vmsg package.
//
//   node build-utils/build-bundles.mjs --target local|sandbox|release [--panic overlay|trap] [--only <bundle>]...
//        [--modules [--kind <kind>] [--mode edit|play]] [--jobs <n>]
//   node build-utils/build-bundles.mjs --static-only
//   --panic (or JI_PANIC): what a plain panic does; default overlay for local; sandbox and release take trap only
//   (vite.config.ts panicModeFor).
//   JI_ONLY=<bundle>,<bundle> selects bundles too (task frontend:bundles ONLY=...).
//   --modules: the editors and players of the module kinds, of one kind or one side with --kind and --mode (task
//   modules:build). An empty value is no selector.
//   --jobs: how many bundles are built at the same time, each in a process of its own (default 1, in this process).
//
// Output, under JI_OUT_DIR (default frontend/dist):
//   <bundle>/js/index.js, <bundle>/js/<chunk>-<hash>.js, <bundle>/js/<name>-<hash>.css   (see vite.config.ts)
//   static/head.css, static/vmsg.wasm and the files of frontend/static, and nothing else: the deploy workflow makes
//   the static/ folder of the bucket equal to this one
// JI_ENTRIES_DIR (default src/entries) and JI_OUT_DIR are relative to frontend/ and exist for the build test.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { BUNDLE_PATTERN, discoverBundles } from './bundles.mjs';

const frontendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TARGETS = ['local', 'sandbox', 'release'];
const PANIC_MODES = ['overlay', 'trap'];

/** The editors and players among the bundles; `kind` and `mode` narrow them. A selection that matches none is an error. */
export function moduleBundles(bundles, { kind = '', mode = '' } = {}) {
  const chosen = bundles.filter((bundle) => {
    const [group, bundleKind, bundleMode] = bundle.split('/');
    return group === 'module' && (kind === '' || bundleKind === kind) && (mode === '' || bundleMode === mode);
  });
  if (chosen.length === 0) throw new Error(`build-bundles: no module bundle for kind "${kind}", mode "${mode}"`);
  return chosen;
}

function parseArgs(argv) {
  const out = { target: undefined, panic: undefined, only: [], modules: false, kind: '', mode: '', jobs: 1, bundlesOnly: false, staticOnly: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--target') out.target = argv[++i];
    else if (argv[i] === '--panic') out.panic = argv[++i] ?? '';
    else if (argv[i] === '--only') out.only.push(argv[++i]);
    else if (argv[i] === '--modules') out.modules = true;
    else if (argv[i] === '--kind') out.kind = argv[++i] ?? '';
    else if (argv[i] === '--mode') out.mode = argv[++i] ?? '';
    else if (argv[i] === '--jobs') out.jobs = Number(argv[++i]);
    else if (argv[i] === '--bundles-only') out.bundlesOnly = true; // a process of --jobs: static/ is written once, by its parent
    else if (argv[i] === '--static-only') out.staticOnly = true;
    else throw new Error(`build-bundles: unknown argument ${argv[i]}`);
  }
  if (!Number.isInteger(out.jobs) || out.jobs < 1) throw new Error('build-bundles: --jobs must be a whole number from 1');
  if (!out.modules && (out.kind !== '' || out.mode !== '')) throw new Error('build-bundles: --kind and --mode go with --modules');
  return out;
}

/** Builds each bundle in a process of its own, `jobs` at a time; after a failure no other build starts. */
async function buildInProcesses(bundles, target, jobs) {
  const waiting = [...bundles];
  const failed = [];
  const next = async () => {
    while (waiting.length > 0 && failed.length === 0) {
      const bundle = waiting.shift();
      const status = await new Promise((resolve, reject) => {
        const child = spawn(process.execPath, [fileURLToPath(import.meta.url), '--target', target, '--only', bundle, '--bundles-only'], { env: { ...process.env, JI_ONLY: '' }, stdio: 'inherit' });
        child.on('error', reject).on('exit', resolve);
      });
      if (status !== 0) failed.push(bundle);
    }
  };
  await Promise.all(Array.from({ length: Math.min(jobs, bundles.length) }, next));
  if (failed.length > 0) throw new Error(`build-bundles: failed: ${failed.join(', ')}`);
}

/** Writes {outDir}/static. A file of an earlier build that is no static file any more is deleted. */
function writeStatic(outDir) {
  const plainDir = path.join(frontendDir, 'static');
  const files = new Map(fs.readdirSync(plainDir).filter((name) => !name.startsWith('.')).map((name) => [name, path.join(plainDir, name)]));
  // External contract: spa.html links {frontend}/static/head.css on every page; tokens.css is its only source.
  files.set('head.css', path.join(frontendDir, 'src/ui/styles/tokens.css'));
  // External contract: src/module/systems/audio-input/recorder.ts asks for {frontend}/static/vmsg.wasm.
  files.set('vmsg.wasm', path.join(frontendDir, 'node_modules/vmsg/vmsg.wasm'));
  const dir = path.join(outDir, 'static');
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, source] of files) fs.copyFileSync(source, path.join(dir, name));
  for (const name of fs.readdirSync(dir)) if (!files.has(name)) fs.rmSync(path.join(dir, name), { recursive: true });
  console.log(`wrote ${files.size} static files -> ${path.relative(frontendDir, dir)}`);
}

async function main() {
  const { target, panic, only, modules, kind, mode, jobs, bundlesOnly, staticOnly } = parseArgs(process.argv.slice(2));
  const outDir = path.resolve(frontendDir, process.env.JI_OUT_DIR ?? 'dist');
  if (staticOnly) return writeStatic(outDir);
  only.push(...(process.env.JI_ONLY ?? '').split(/[\s,]+/).filter(Boolean));
  if (!TARGETS.includes(target)) throw new Error(`build-bundles: --target must be one of ${TARGETS.join(', ')}`);
  if (panic !== undefined && !PANIC_MODES.includes(panic)) throw new Error(`build-bundles: --panic must be one of ${PANIC_MODES.join(', ')}`);
  const entriesDir = path.resolve(frontendDir, process.env.JI_ENTRIES_DIR ?? 'src/entries');
  const all = discoverBundles(entriesDir);
  const bad = all.filter((b) => !BUNDLE_PATTERN.test(b));
  if (bad.length) throw new Error(`build-bundles: not a pages-server bundle path: ${bad.join(', ')}`);
  if (modules) only.push(...moduleBundles(all, { kind, mode }));
  const unknown = only.filter((b) => !all.includes(b));
  if (unknown.length) throw new Error(`build-bundles: no entry for ${unknown.join(', ')} (entries: ${all.join(', ') || 'none'})`);
  const bundles = only.length ? only : all;

  process.env.JI_TARGET = target;
  if (panic !== undefined) process.env.JI_PANIC = panic;
  const started = Date.now();
  if (jobs > 1) await buildInProcesses(bundles, target, jobs);
  else for (const bundle of bundles) {
    process.env.JI_BUNDLE = bundle;
    await build({ configFile: path.join(frontendDir, 'vite.config.ts'), mode: 'production', logLevel: 'warn' });
    console.log(`built ${bundle} -> ${path.relative(frontendDir, path.join(outDir, bundle, 'js'))}/index.js`);
  }
  delete process.env.JI_BUNDLE;
  if (bundlesOnly) return;

  writeStatic(outDir);
  console.log(`build-bundles: ${bundles.length} bundle(s) for ${target} in ${Date.now() - started} ms`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
