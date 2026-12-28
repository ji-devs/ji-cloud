// Tests of check-source.mjs: every rule fires on a planted violation and stays quiet on the legitimate form.
// Run with `node --test build-utils/check-source.test.mjs` (task frontend:test).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as solid from 'solid-js';
import * as web from '@solidjs/web';
import { analyze, ASYNC_READ_NAMES, checkCode, checkComments, checkFileName, checkImports, checkPackages, closeParser, COMPUTATION_PRIMITIVES, DERIVING_PRIMITIVES, layerOf } from './check-source.mjs';

after(() => closeParser());

const has = (findings, re) => assert.ok(findings.some((f) => re.test(f)), `expected ${re} in:\n${findings.join('\n')}`);
const none = (findings) => assert.deepEqual(findings, []);
/** No finding but that the compute is async, which product code may not have: the rule under test is another one. */
const onlyAsync = (findings) => assert.deepEqual(findings.filter((f) => !/an async compute: /.test(f)), []);

test('layers: allowed directions pass', () => {
  none(checkImports('pages/home/home.tsx', 'import { x } from "../../ui/button";\nimport { y } from "../../lib/env";'));
  none(checkImports('module/kinds/memory/play/game.ts', 'import a from "../../../groups/cards/play/base";\nimport b from "../../../systems/audio/x";\nimport c from "../../../shell/play/x";'));
  none(checkImports('module/systems/stickers/s.ts', 'import t from "../text/t";'));
  none(checkImports('module/systems/text/t.test.tsx', 'import s from "../../shell/edit/x";'));
  none(checkImports('lib/api.ts', 'import { createClient } from "../contract/index";'));
  none(checkImports('contract/client.ts', 'import { endpoints } from "./generated/endpoints";'));
  none(checkImports('entries/module/memory/play/index.tsx', 'import { render } from "@solidjs/web";\nimport { App } from "../../../../module/kinds/memory/play/app";'));
});

test('layers: upward, sideways and off-surface imports fail', () => {
  has(checkImports('lib/x.ts', 'import { a } from "../ui/a";'), /lib must not import ui \(upward\)/);
  has(checkImports('pages/home/x.ts', 'import { a } from "../user/a";'), /pages\/home must not import pages\/user \(sideways\)/);
  has(checkImports('module/kinds/memory/play/x.ts', 'import a from "../../matching/play/a";'), /module\/kinds\/memory must not import module\/kinds\/matching/);
  has(checkImports('module/groups/cards/x.ts', 'import a from "../design/a";'), /sideways/);
  has(checkImports('module/systems/text/t.ts', 'import a from "../../shell/edit/x";'), /module\/systems must not import module\/shell \(sideways\)/);
  has(checkImports('module/shell/edit/x.ts', 'import a from "../../systems/text/t";'), /sideways/);
  has(checkImports('module/shell/edit/x.test.ts', 'import a from "../../systems/text/t";'), /sideways/);
  has(checkImports('ui/x.tsx', 'import a from "../module/systems/text/t";'), /upward/);
  has(checkImports('lib/x.ts', 'import { endpoints } from "../contract/generated/endpoints";'), /through src\/contract\/index.ts/);
  has(checkImports('lib/x.ts', 'import r from "../../apps/crates/x";'), /outside frontend\/src/);
  none(checkImports('lib/themes.ts', 'import t from "../../config/themes.json";\nimport f from "../../config/fonts.json";'));
  has(checkImports('lib/x.ts', 'import c from "../../config/constants.js";'), /outside frontend\/src/);
  has(checkImports('lib/themes.ts', 'import c from "../../config/constants.js";'), /outside frontend\/src/);
  // Only lib/themes.ts may read the theme and font config: any other importer, in any layer, is refused.
  has(checkImports('lib/x.ts', 'import t from "../../config/themes.json";'), /outside frontend\/src/);
  has(checkImports('pages/home/x.ts', 'import t from "../../../config/themes.json";'), /outside frontend\/src/);
  has(checkImports('ui/x.ts', 'import f from "../../config/fonts.json";'), /outside frontend\/src/);
  has(checkImports('contract/wire/themes.ts', 'import t from "../../../config/themes.json";'), /outside frontend\/src/);
  has(checkImports('entries/home/index.tsx', 'import a from "../../lib/env";'), /an entry imports one page or one kind, not lib/);
  has(checkImports('entries/home/index.tsx', 'import a from "../../pages/home/a";\nimport b from "../../pages/user/b";'), /imports pages\/home, pages\/user/);
  has(checkImports('lib/x.ts', 'import a from "lodash";'), /not in the allowed list/);
  has(checkImports('lib/x.ts', 'import fs from "node:fs";'), /node: import outside a test/);
  none(checkImports('lib/x.test.ts', 'import fs from "node:fs";\nimport { it } from "vitest";'));
  none(checkImports('contract/wire/testing.ts', 'import { readFileSync } from "node:fs";\nimport { test } from "vitest";'));
  has(checkImports('contract/wire/test-data.ts', 'import { test } from "vitest";'), /not in the allowed list/);
  assert.equal(layerOf('elsewhere/x.ts'), null);
});

test('layers: React and Slate only in the Slate directory, which only wysiwyg.tsx imports', () => {
  const uses = 'import R from "react";\nimport D from "react-dom";\nimport { Editor } from "slate";\nimport { Slate } from "slate-react";\nimport type { Node } from "slate";';
  none(checkImports('module/systems/text/slate/mount.ts', uses));
  none(checkImports('module/systems/text/slate/mount.test.ts', uses));
  for (const file of ['module/systems/text/wysiwyg.tsx', 'module/systems/text/text.tsx', 'module/systems/text/slate.ts', 'ui/x.tsx', 'module/systems/text/text.test.ts']) {
    assert.equal(checkImports(file, uses).length, 5, file);
  }
  has(checkImports('ui/x.tsx', 'export { Editor } from "slate";'), /package "slate" is not in the allowed list/);
  has(checkImports('ui/x.tsx', 'const r = import("react");'), /package "react" is not in the allowed list/);
  has(checkImports('ui/x.tsx', 'let e: import("slate").Editor;'), /package "slate" is not in the allowed list/);
  has(checkImports('module/systems/text/slate/mount.ts', 'import x from "react/jsx-runtime";'), /not in the allowed list/);
  none(checkImports('module/systems/text/wysiwyg.tsx', 'import { mount } from "./slate/mount";'));
  none(checkImports('module/systems/text/slate/toolbar.ts', 'import { mount } from "./mount";'));
  has(checkImports('module/systems/text/text.tsx', 'import { mount } from "./slate/mount";'), /only src\/module\/systems\/text\/wysiwyg\.tsx imports/);
  has(checkImports('module/shell/edit/x.ts', 'const m = import("../../systems/text/slate/mount");'), /only src\/module\/systems\/text\/wysiwyg\.tsx imports/);
});

test('layers: vmsg only in the recorder and its test', () => {
  const uses = 'import vmsg from "vmsg";';
  none(checkImports('module/systems/audio-input/recorder.ts', uses));
  none(checkImports('module/systems/audio-input/recorder.test.ts', uses));
  has(checkImports('module/systems/audio-input/actions.ts', uses), /package "vmsg" is not in the allowed list/);
  has(checkImports('lib/recorder.ts', uses), /package "vmsg" is not in the allowed list/);
});

test("layers: jsQR only in the students' card reader, opentype.js only in Tracing's font reader, Mixpanel only in lib/init, and their tests", () => {
  for (const [spec, file] of [['jsqr', 'pages/kids/kidzone/read-qr-code'], ['opentype.js', 'module/kinds/tracing/edit/base/overlay/font'], ['mixpanel-browser', 'lib/init']]) {
    const uses = `import x from "${spec}";`;
    none(checkImports(`${file}.ts`, uses));
    none(checkImports(`${file}.test.ts`, uses));
    has(checkImports('lib/x.ts', uses), /is not in the allowed list/);
    has(checkImports(`${file.replace(/[^/]+$/, '')}other.ts`, uses), /is not in the allowed list/);
  }
});

test('layers: the three Firebase entry points only in lib/firebase-sdk and its test', () => {
  for (const spec of ['firebase/app', 'firebase/analytics', 'firebase/firestore']) {
    const uses = `import { x } from "${spec}";`;
    none(checkImports('lib/firebase-sdk.ts', uses));
    none(checkImports('lib/firebase-sdk.test.ts', uses));
    for (const file of ['lib/firebase.ts', 'ui/module-thumbnail/module-thumbnail.tsx', 'pages/asset/play/start.tsx']) has(checkImports(file, uses), /is not in the allowed list/);
  }
  for (const spec of ['firebase', 'firebase/auth', '@firebase/app']) has(checkImports('lib/firebase-sdk.ts', `import { x } from "${spec}";`), /is not in the allowed list/);
});

test('solid: Solid 1 paths, names and JSX fail', () => {
  has(checkImports('ui/x.tsx', 'import { render } from "solid-js/web";'), /Solid 1 import path "solid-js\/web"/);
  has(checkImports('ui/x.tsx', 'import { createStore } from "solid-js/store";'), /Solid 1 import path/);
  has(checkImports('ui/x.tsx', 'import { createSignal, onMount, type Accessor } from "solid-js";'), /Solid 1 API "onMount"/);
  has(checkImports('ui/x.tsx', 'import { createResource as cr } from "solid-js";'), /Solid 1 API "createResource"/);
  none(checkImports('ui/x.tsx', 'import { createSignal, onSettled, For } from "solid-js";'));
  has(checkCode('ui/x.tsx', 'export const A = () => <div classList={{ a: true }} />;\n'), /Solid 1 JSX/);
  has(checkCode('ui/x.tsx', 'export const A = () => <div use:tooltip={1} />;\n'), /Solid 1 JSX/);
});

test('types: any, blanket casts and suppressions fail; strings and comments do not count', () => {
  has(checkCode('lib/x.ts', 'export const a: any = 1;\n'), /`any` type/);
  has(checkCode('lib/x.ts', 'export const a = [] as any[];\n'), /`any` type/);
  has(checkCode('lib/x.ts', 'export const a = 1 as unknown as string;\n'), /blanket cast/);
  has(checkCode('lib/x.ts', '// @ts-ignore\nexport const a = 1;\n'), /suppressed type error/);
  has(checkCode('lib/x.ts', '// @ts-expect-error wrong\nexport const a = 1;\n'), /@ts-expect-error outside a type test/);
  none(checkComments('src/contract/type-tests/x.ts', '// @ts-expect-error a negative compile test\n'));
  none(checkCode('lib/x.ts', 'export const a = "any";\nexport const b = /any/;\nexport const c = x.any;\n// any of these\n'));
});

test('comments: commented-out code fails, prose passes', () => {
  has(checkComments('a.ts', '// const x = 1;\n'), /commented-out code/);
  has(checkComments('a.ts', '// doThing(a, b);\n'), /commented-out code/);
  has(checkComments('a.ts', '/*\n  if (x) {\n    y = 2;\n  }\n*/\n'), /commented-out code/);
  has(checkComments('a.ts', '// import { x } from "y";\n'), /commented-out code/);
  has(checkComments('a.tsx', '// <Button onClick={go} />\n'), /commented-out code/);
  has(checkComments('a.css', '/* color: red; */\n', { css: true }), /commented-out code/);
  none(checkComments('a.ts', '// Fit the stage inside the box (resize.ts:99-129), centred.\n// The old hook logged after replacing the body.\n'));
  none(checkComments('a.css', '/* the font-size on :root is dynamically set for module scaling */\n', { css: true }));
});

test('comments: issue numbers, Legacy behavior, Differs from, narration, catalog', () => {
  has(checkComments('a.ts', '// TODO make this faster\n'), /without the number/);
  has(checkComments('a.ts', '// FIXME: later\n'), /without the number/);
  has(checkComments('a.ts', '// migrate later\n'), /without the number/);
  none(checkComments('a.ts', '// TODO #123: remove with the old head.css\n'));
  none(checkComments('a.ts', '// stops at panic!/todo!/unreachable!\n'));
  has(checkComments('a.ts', '// Legacy behavior: the button is never enabled\n'), /needs the old source path:line/);
  has(checkComments('a.ts', '// Legacy behavior: never enabled (frontend/apps/crates/x.rs:12)\n'), /preserved-bug ID/);
  none(checkComments('a.ts', '// Legacy behavior: never enabled\n// (frontend/apps/crates/x.rs:12, PB-AUD-003)\n'));
  has(checkComments('a.ts', '// Differs from matching: 3000 ms\n'), /Differs from/);
  none(checkComments('a.ts', '// Differs from matching: 3000 ms (frontend/apps/crates/entry/module/memory/play/src/config.rs:4)\n'));
  has(checkComments('a.ts', '// Ported from Rust.\n'), /history narration/);
  has(checkComments('a.ts', '// eslint-disable-next-line\n'), /lint suppression/);
});

test('files: kebab-case, no JSX in lib, entries only at bundle paths', () => {
  none(checkFileName('ui/sticker-text.tsx'));
  none(checkFileName('ui/styles/bg-blue.module.css'));
  none(checkFileName('lib/build-globals.d.ts'));
  none(checkFileName('ui/kidzone/art/mascot.png'));
  none(checkFileName('module/kinds/tracing/common/common.golden.json'));
  has(checkFileName('module/kinds/tracing/play/common.golden.json'), /unexpected file type/);
  has(checkFileName('ui/kidzone/mascot.png'), /unexpected file type/);
  has(checkFileName('ui/kidzone/art/mascot.webp'), /unexpected file type/);
  has(checkFileName('ui/kidzone/art/Big_Dog.jpg'), /not kebab-case/);
  has(checkFileName('ui/StickerText.tsx'), /not kebab-case/);
  has(checkFileName('ui/stickerText/x.ts'), /directory "stickerText"/);
  has(checkFileName('lib/view.tsx'), /lib holds no JSX/);
  none(checkFileName('entries/module/card-quiz/play/index.tsx'));
  none(checkFileName('entries/legacy/play/index.tsx'));
  has(checkFileName('entries/dev/scratch/001/index.tsx'), /not a pages-server bundle path/);
  has(checkFileName('entries/home/app.tsx'), /holds only index.tsx/);
});

test('parsing: regex literals, strings and JSX text do not hide or fake code', () => {
  const { comments, refs } = analyze('lib/x.ts', 'const re = /a"b\\/\\/c/g; const s = "// no"; // c\nimport { a } from "./a";\n');
  assert.deepEqual(comments.map((c) => c.text.trim()), ['c']);
  assert.deepEqual(refs.map((r) => r.spec), ['./a']);
  none(checkComments('ui/x.tsx', 'export const A = () => <p>see http://example.org // not a comment</p>;\n'));
});

// Sixteen planted violations: every one must be reported.
const PLANTED = [
  ['lib/v1.ts', 'export const p = import(`../ui/styles/tokens.css`);\n', /lib must not import ui/],
  ['lib/v2.ts', 'import{u}from"../pages/user/x";\nexport const q = u;\n', /lib must not import pages/],
  ['lib/v3.ts', 'import * as S from "solid-js";\nexport const b = S.batch;\n', /Solid 1 API "batch"/],
  ['pages/home/v4.ts', "import { u } from '../user/x'\nexport const r = u;\n", /pages\/home must not import pages\/user/],
  ['module/kinds/memory/v5.ts', 'export { m } from "../matching/m";\n', /module\/kinds\/memory must not import module\/kinds\/matching/],
  ['lib/v6.ts', 'const x = 1;\n// const y = x + 1\nexport const z = x;\n', /commented-out code/],
  ['lib/v7.ts', 'export const w = (1 as unknown) as string;\n', /blanket cast/],
  ['lib/v8.ts', '// Legacy behavior: something odd\nexport const k = 1;\n', /Legacy behavior:" needs the old source path:line/],
  ['lib/v9.ts', 'import { createResource as cr } from "solid-js";\nexport const k9 = cr;\n', /Solid 1 API "createResource"/],
  ['lib/v10.ts', 'const mod = "../pages/user/x";\nexport const k10 = import(/* @vite-ignore */ mod);\n', /import\(\) with a computed argument/],
  ['lib/v11.ts', 'export const k11 = new URL("../pages/user/x.ts", import.meta.url);\n', /lib must not import pages/],
  ['lib/v12.ts', 'import {\n  u,\n} from "../pages/user/x";\nexport const k12 = u;\n', /lib must not import pages/],
  ['ui/v13.ts', 'import { api } from "../contract/client";\nexport const k13 = api;\n', /through src\/contract\/index.ts/],
  ['lib/v14.ts', '/* TODO fix this */\nexport const k14 = 1;\n', /without the number/],
  ['lib/v15.ts', 'export let k15: Array<any> = [];\n', /`any` type/],
  ['lib/v16.ts', '// @ts-ignore\nexport const k16: number = "x";\n', /suppressed type error/],
];

for (const [file, source, expected] of PLANTED) {
  test(`planted violation ${file} is reported`, () => has(checkCode(file, source), expected));
}

test('casts: through unknown or any in every spelling fail; a plain cast passes', () => {
  has(checkCode('lib/x.ts', 'export const a = <string><unknown>1;\n'), /blanket cast/);
  has(checkCode('lib/x.ts', 'export const a = ((1 as unknown)) as string;\n'), /blanket cast/);
  none(checkCode('lib/x.ts', 'export const a = (1 as number) as 1 | 2;\n'));
});

test('module references: import types and same-directory fixture URLs', () => {
  has(checkCode('lib/x.ts', 'export type T = import("../ui/t").T;\n'), /lib must not import ui/);
  // A computed URL is refused everywhere, tests and test support included.
  has(checkCode('contract/wire/testing.ts', 'export const u = (n: string) => new URL(`./fixtures/${n}`, import.meta.url);\n'), /computed path/);
  has(checkCode('contract/wire/x.test.ts', 'export const u = (n: string) => new URL(`./fixtures/${n}`, import.meta.url);\n'), /computed path/);
  has(checkCode('contract/wire/storage.ts', 'export const u = (n: string) => new URL(`./fixtures/${n}`, import.meta.url);\n'), /computed path/);
  none(checkCode('contract/wire/testing.ts', 'export const u = new URL("./fixtures/storage.json", import.meta.url);\n'));
  has(checkCode('contract/wire/x.test.ts', 'export const u = (n: string) => new URL(`../${n}`, import.meta.url);\n'), /computed path/);
  has(checkCode('lib/x.ts', 'export const u = (n: string) => new URL(`../${n}`, import.meta.url);\n'), /computed path/);
});

test('packages: one solid-js at 2.x and no Solid 1 dependents', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'check-source-'));
  const pkg = (where, json, name = where) => {
    fs.mkdirSync(path.join(dir, where), { recursive: true });
    fs.writeFileSync(path.join(dir, where, 'package.json'), JSON.stringify({ name, ...json }));
  };
  try {
    pkg('solid-js', { version: '2.0.5' });
    pkg('@solidjs/web', { version: '2.0.5', peerDependencies: { 'solid-js': '^2.0.5' } });
    none(checkPackages(dir));
    pkg('old-lib', { version: '1.0.0', peerDependencies: { 'solid-js': '^1.8.0' } });
    has(checkPackages(dir), /old-lib: peerDependencies solid-js "\^1.8.0" admits Solid 1/);
    fs.rmSync(path.join(dir, 'old-lib'), { recursive: true });
    pkg('wide-lib', { version: '1.0.0', dependencies: { 'solid-js': '>=1.0.0' } });
    has(checkPackages(dir), /wide-lib/);
    fs.rmSync(path.join(dir, 'wide-lib'), { recursive: true });
    pkg('two/node_modules/solid-js', { version: '1.9.0' }, 'solid-js');
    has(checkPackages(dir), /exactly one solid-js/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// The rules on catch clauses, error boundaries and comments: one planted case per rule.

test('catch rule: every catch binds the error and starts with rethrowIfCrash, outside tests', () => {
  has(checkCode('lib/x.ts', 'try { f(); } catch { g(); }\n'), /catch clause must bind the error/);
  has(checkCode('lib/x.ts', 'try { f(); } catch (e) { g(e); }\n'), /catch clause must bind the error/);
  has(checkCode('lib/x.ts', 'try { f(); } catch (e) { g(); rethrowIfCrash(e); }\n'), /catch clause must bind the error/);
  has(checkCode('lib/x.ts', 'try { f(); } catch (e) { rethrowIfCrash(other); }\n'), /catch clause must bind the error/);
  has(checkCode('ui/x.ts', 'p.catch(() => 1);\n'), /\.catch\( callback/);
  has(checkCode('ui/x.ts', 'p.catch(handler);\n'), /\.catch\( callback/);
  has(checkCode('ui/x.ts', 'p.catch((e) => rethrowIfCrash(e));\n'), /\.catch\( callback/);
  has(checkCode('contract/x.ts', 'try { f(); } catch { g(); }\n'), /catch clause must bind the error/);
  none(checkCode('lib/x.ts', 'try { f(); } catch (e) { rethrowIfCrash(e); g(); }\n'));
  none(checkCode('contract/x.ts', 'try { f(); } catch (error) { env.rethrowIfCrash(error); }\n'));
  has(checkCode('ui/x.ts', 'p.then(f, () => 1);\n'), /second argument of \.then\(/);
  has(checkCode('ui/x.ts', 'p.then(f, handler);\n'), /second argument of \.then\(/);
  has(checkCode('lib/x.ts', 'p.then(undefined, (e) => { g(e); });\n'), /second argument of \.then\(/);
  none(checkCode('ui/x.ts', 'p.then(f);\np.then(undefined, handleCrash);\np.then(f, (e) => { rethrowIfCrash(e); g(); });\n'));
  none(checkCode('lib/async-loader.ts', 'p.then(f, (e) => { g(e); });\n'));
  none(checkCode('ui/x.ts', 'p.catch((e) => { rethrowIfCrash(e); g(); });\np.catch(function (e) { rethrowIfCrash(e); });\n'));
  none(checkCode('lib/x.test.ts', 'try { f(); } catch { g(); }\n'));
});

test('the names of the JSX runtime are refused like those of solid-js', () => {
  has(checkCode('ui/x.tsx', 'import { memo } from "@solidjs/web";\nexport const m = memo(() => 1);\n'), /memo: /);
  has(checkCode('ui/x.tsx', 'import { clientOnly } from "@solidjs/web";\nexport const c = clientOnly;\n'), /a page reads no pending value/);
  has(checkCode('ui/x.tsx', 'import { Errored } from "@solidjs/web";\nexport const E = Errored;\n'), /Errored is used only/);
  none(checkCode('ui/x.tsx', 'import { render } from "@solidjs/web";\nexport const r = render;\n'));
});

test('Errored only in the top-level boundary module', () => {
  has(checkCode('ui/page.tsx', 'import { Errored } from "solid-js";\nexport const E = Errored;\n'), /Errored is used only in the top-level boundary/);
  has(checkCode('pages/home/x.tsx', 'import * as S from "solid-js";\nexport const E = S.Errored;\n'), /Errored is used only/);
  has(checkCode('ui/x.test.tsx', 'import { Errored } from "solid-js";\nexport const E = Errored;\n'), /Errored is used only/);
  none(checkCode('ui/crash-boundary.tsx', 'import { Errored } from "solid-js";\nexport const E = Errored;\n'));
});

test('casts: blanket casts fail everywhere; a plain `as T` only in contract, lib and tests', () => {
  has(checkCode('lib/x.ts', 'export const a = (b as any);\n'), /blanket cast: as any/);
  has(checkCode('contract/x.ts', 'export const a = <string>b;\n'), /blanket cast: <T>x/);
  has(checkCode('lib/x.ts', 'export const a = (b as unknown) as string;\n'), /blanket cast through unknown/);
  has(checkCode('ui/x.ts', 'export const a = b as string;\n'), /type assertion `as T` outside src\/contract and src\/lib/);
  has(checkCode('pages/home/x.ts', 'export const a = b as string;\n'), /type assertion/);
  has(checkCode('module/kinds/memory/play/x.ts', 'export const a = b as string;\n'), /type assertion/);
  none(checkCode('lib/x.ts', 'export const a = b as string;\n'));
  none(checkCode('contract/x.ts', 'export const a = b as string;\n'));
  none(checkCode('ui/x.test.ts', 'export const a = b as string;\n'));
  none(checkCode('ui/x.ts', 'export const a = [1, 2] as const;\nexport const c = { k: 1 } satisfies object;\n'));
});

test('non-literal import() and new URL(_, import.meta.url) are refused; template literals without ${} are layer-checked', () => {
  has(checkCode('lib/x.ts', 'export const m = (p: string) => import(p);\n'), /import\(\) with a computed argument/);
  has(checkCode('lib/x.ts', 'export const m = (p: string) => import(`../ui/${p}`);\n'), /import\(\) with a computed argument/);
  has(checkCode('lib/x.ts', 'export const u = (p: string) => new URL(p, import.meta.url);\n'), /computed path/);
  has(checkCode('lib/x.ts', 'export const m = import(`../ui/x`);\n'), /lib must not import ui/);
  has(checkCode('lib/x.ts', 'export const u = new URL(`../ui/x.css`, import.meta.url);\n'), /lib must not import ui/);
});

// The rules of the crash boundary: one planted case per rule and per primitive.

test('computations: every Solid computation primitive only in lib/routed.ts and the boundary', () => {
  for (const name of COMPUTATION_PRIMITIVES) {
    has(checkCode('ui/x.tsx', `import { ${name} } from "solid-js";\nexport const p = ${name};\n`), new RegExp(`${name}: create Solid computations through the src/lib/routed.ts wrappers`));
    has(checkCode('pages/home/x.ts', `import * as S from "solid-js";\nexport const p = S.${name};\n`), new RegExp(`${name}: create Solid computations`));
    has(checkCode('lib/x.ts', `export { ${name} } from "solid-js";\n`), new RegExp(`${name}: create Solid computations`));
    none(checkCode('lib/routed.ts', `import { ${name} } from "solid-js";\nexport const p = ${name};\n`));
    none(checkCode('ui/crash-boundary.tsx', `import { ${name} } from "solid-js";\nexport const p = ${name};\n`));
    none(checkCode('ui/x.test.tsx', `import { ${name} } from "solid-js";\nexport const p = ${name};\n`));
  }
  assert.deepEqual([...COMPUTATION_PRIMITIVES].sort(), ['createDeferred', 'createEffect', 'createLoadingBoundary', 'createMemo', 'createProjection', 'createReaction', 'createRenderEffect', 'createRoot', 'createTrackedEffect', 'getOwner', 'mapArray', 'onCleanup', 'onSettled', 'repeat', 'runWithOwner']);
});

test('computations: the function form of a signal or store is a computation; the value form is not', () => {
  for (const name of DERIVING_PRIMITIVES) {
    has(checkCode('ui/x.ts', `import { ${name} } from "solid-js";\nexport const s = ${name}(() => 1);\n`), new RegExp(`${name}\\(fn\\) is a computation`));
    has(checkCode('ui/x.ts', `import * as S from "solid-js";\nexport const s = S.${name}(function () { return 1; });\n`), new RegExp(`${name}\\(fn\\) is a computation`));
    none(checkCode('ui/x.ts', `import { ${name} } from "solid-js";\nexport const s = ${name}(0);\n`));
    none(checkCode('lib/routed.ts', `import { ${name} } from "solid-js";\nexport const s = ${name}(() => 1);\n`));
  }
  none(checkCode('ui/x.ts', 'import { routedEffect, routedMemo } from "../lib/routed";\nexport const m = routedMemo(() => 1);\nroutedEffect(m, () => undefined);\n'));
});

test('async reads: none of the names of Solid in product code, from either package', () => {
  const real = { 'solid-js': new Set(Object.keys(solid)), '@solidjs/web': new Set(Object.keys(web)) };
  const message = (name) => new RegExp(`${name}: a page reads no pending value`);
  for (const name of ASYNC_READ_NAMES) {
    const packages = Object.keys(real).filter((spec) => real[spec].has(name));
    assert.notDeepEqual(packages, [], `${name} is no export of the installed Solid`);
    for (const spec of packages) {
      has(checkCode('ui/x.tsx', `import { ${name} as n } from "${spec}";\nexport const p = n;\n`), message(name));
      has(checkCode('pages/home/x.ts', `import * as S from "${spec}";\nexport const p = S.${name};\n`), message(name));
      has(checkCode('lib/x.ts', `export { ${name} } from "${spec}";\n`), message(name));
      none(checkCode('lib/routed.ts', `import { ${name} } from "${spec}";\nexport const p = ${name};\n`));
      none(checkCode('ui/x.test.tsx', `import { ${name} } from "${spec}";\nexport const p = ${name};\n`));
    }
  }
  has(checkCode('ui/x.tsx', 'import * as S from "solid-js";\nexport const X = () => <S.Loading fallback="">a</S.Loading>;\n'), message('Loading'));
  none(checkCode('ui/x.ts', 'export const resolve = (action: string) => action;\nexport const latest = resolve("lazy");\n'));
});

test('async reads: a compute of a routed wrapper is no async function; an event handler may be one', () => {
  const head = 'import { routedEffect, routedMemo } from "../lib/routed";\ndeclare function load(): Promise<string>;\n';
  has(checkCode('ui/x.ts', `${head}export const m = routedMemo(async () => load());\n`), /:3: an async compute: a page reads no pending value/);
  has(checkCode('ui/x.ts', `${head}export const m = routedMemo(async function* () { yield 1; });\n`), /an async compute/);
  has(checkCode('ui/x.ts', `${head}const read = async () => load();\nexport const m = routedMemo(read);\n`), /an async compute/);
  has(checkCode('ui/x.ts', `${head}async function read() { return load(); }\nexport const m = routedMemo(read);\n`), /an async compute/);
  none(checkCode('ui/x.ts', `${head}export const onClick = async () => { await load(); };\nroutedEffect(() => 1, () => { void load(); });\n`));
  none(checkCode('ui/x.test.ts', `${head}export const m = routedMemo(async () => load());\n`));
});

test('the routed wrappers catch crashes to route them; other product code still rethrows first', () => {
  none(checkCode('lib/routed.ts', 'try { f(); } catch (error) { route(error); }\n'));
  has(checkCode('lib/other.ts', 'try { f(); } catch (error) { route(error); }\n'), /catch clause must bind the error/);
});

test('hostAttrs is not called inside a spread', () => {
  has(checkCode('ui/x.tsx', 'export const X = (p: { host?: object }) => <span {...hostAttrs("X", "h", () => p.host)} />;\n'), /const root = hostAttrs/);
  assert.deepEqual(checkCode('ui/x.tsx', 'export const X = (p: { host?: object }) => { const root = hostAttrs("X", "h", () => p.host); return <span {...root} />; };\n').filter((f) => /hostAttrs/.test(f)), []);
});

test('no non-null assertion outside tests', () => {
  has(checkCode('lib/x.ts', 'export const f = (a: string | null) => a!.length;\n'), /non-null assertion `x!`/);
  has(checkCode('ui/x.tsx', 'export const f = (m: Map<string, number>) => m.get("k")!;\n'), /non-null assertion/);
  has(checkCode('contract/x.ts', 'export const f = (a: number[]) => a[0]!;\n'), /non-null assertion/);
  none(checkCode('lib/x.test.ts', 'export const f = (a: string | null) => a!.length;\n'));
  none(checkCode('lib/x.ts', 'export const f = (a: boolean) => !a && a !== false;\n'));
});

test('the product tsconfig checks indexed access', () => {
  const config = JSON.parse(fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'tsconfig.json'), 'utf8'));
  assert.equal(config.compilerOptions.noUncheckedIndexedAccess, true);
});

test('history narration under src: the listed phrases fail; the present tense with a source passes', () => {
  const planted = [
    '// Ported as is: the Lit styles.\n',
    '// The same order as before.\n',
    '// The old code walked the list twice (themes.ts:180).\n',
    '// The old loader logged this once.\n',
    '// Where the old build did a second read.\n',
    '// The old build never wrote it.\n',
    '// Starts in onSettled (the old element did it in firstUpdated).\n',
    '// As the old readers did.\n',
    '// The old draws used rand.\n',
    '// This used to be a timer.\n',
    '// Previously a timer.\n',
  ];
  for (const comment of planted) has(checkComments('src/lib/x.ts', comment), /history narration in a comment/);
  has(checkComments('src/ui/x.css', '/* the ported button */\n', { css: true }), /history narration/);
  none(checkComments('src/lib/x.ts', '// Filter first, then queue and create each face (elements/src/_themes/themes.ts:180-204).\n'));
  none(checkComments('src/lib/x.ts', '// The value the old build reads (frontend/apps/crates/x.rs:12). It is used to size the stage.\n'));
  none(checkComments('src/lib/x.ts', '// Legacy behavior: never enabled (frontend/apps/crates/x.rs:12, PB-AUD-003).\n'));
  none(checkComments('build-utils/x.mjs', '// as the old rollup build read it with dotenv.\n'));
});

// The bypasses of the computation rule, each planted.
test('computations: no bypass through re-exports, namespaces, dynamic import, aliases or named functions', () => {
  has(checkCode('lib/x.ts', 'export * from "solid-js";\n'), /export \* from "solid-js"/);
  has(checkCode('lib/x.ts', 'export * as S from "solid-js";\n'), /export \* from "solid-js"/);
  has(checkCode('ui/x.ts', 'import * as S from "solid-js";\nexport const m = S["createMemo"](() => 1);\n'), /namespace "S" is used other than as S.name/);
  has(checkCode('ui/x.ts', 'import * as S from "solid-js";\nconst { createMemo } = S;\nexport const m = createMemo(() => 1);\n'), /namespace "S" is used other than/);
  has(checkCode('ui/x.ts', 'import * as S from "solid-js";\nconst use = (ns: typeof S) => ns;\nexport const u = use(S);\n'), /namespace "S" is used other than/);
  none(checkCode('ui/x.ts', 'import * as S from "solid-js";\nexport const sig: S.Accessor<number> = S.createSignal(0)[0];\n'));
  has(checkCode('ui/x.ts', 'export const p = import("solid-js").then((m) => m);\n'), /import\("solid-js"\)/);
  none(checkCode('ui/x.test.ts', 'export const p = import("solid-js");\n'));
  has(checkCode('ui/x.ts', 'import { createSignal as cs } from "solid-js";\nexport const s = cs(() => 1);\n'), /createSignal\(fn\) is a computation/);
  has(checkCode('ui/x.ts', 'import { createStore } from "solid-js";\nconst derive = () => ({ a: 1 });\nexport const s = createStore(derive);\n'), /createStore\(fn\) is a computation/);
  has(checkCode('ui/x.ts', 'import { createSignal } from "solid-js";\nfunction derive() { return 1; }\nexport const s = createSignal(derive);\n'), /createSignal\(fn\) is a computation/);
  none(checkCode('ui/x.ts', 'import { createSignal } from "solid-js";\nexport const make = (initial: number) => createSignal(initial);\n'));
});

test('onSettled, mapArray, repeat and createLoadingBoundary only through the wrappers or the boundary', () => {
  for (const name of ['onSettled', 'mapArray', 'repeat', 'createLoadingBoundary']) {
    has(checkCode('ui/x.tsx', `import { ${name} } from "solid-js";\nexport const p = ${name};\n`), new RegExp(`${name}: create Solid computations`));
  }
  none(checkCode('ui/x.tsx', 'import { routedOnSettled } from "../lib/routed";\nroutedOnSettled(() => undefined);\n'));
});

test('createErrorBoundary follows the Errored rule', () => {
  has(checkCode('ui/x.ts', 'import { createErrorBoundary } from "solid-js";\nexport const b = createErrorBoundary;\n'), /Errored is used only in the top-level boundary/);
  has(checkCode('ui/x.ts', 'import * as S from "solid-js";\nexport const b = S.createErrorBoundary;\n'), /Errored is used only/);
  none(checkCode('ui/crash-boundary.tsx', 'import { createErrorBoundary } from "solid-js";\nexport const b = createErrorBoundary;\n'));
});

test('resetPortingDefects only in tests', () => {
  has(checkCode('ui/x.ts', 'import { resetPortingDefects } from "../lib/crash";\nresetPortingDefects();\n'), /resetPortingDefects is for tests/);
  has(checkCode('ui/crash-boundary.tsx', 'import { resetPortingDefects } from "../lib/crash";\nresetPortingDefects();\n'), /resetPortingDefects is for tests/);
  none(checkCode('ui/x.test.tsx', 'import { resetPortingDefects } from "../lib/crash";\nresetPortingDefects();\n'));
  has(checkCode('ui/x.ts', 'import * as C from "../lib/crash";\nC.resetPortingDefects();\n'), /resetPortingDefects is for tests/);
  none(checkCode('ui/x.test.ts', 'import * as C from "../lib/crash";\nC.resetPortingDefects();\n'));
});

// Escapes and false positives of the routed rules.
test('routed rules: aliases, namespace imports and let assignments are seen', () => {
  has(checkCode('ui/x.tsx', 'import { routedMemo as rm } from "../lib/routed";\nexport const m = rm(() => <p />);\n'), /a routed body owns nothing/);
  has(checkCode('ui/x.tsx', 'import { routedMemo as rm } from "../lib/routed";\nexport function C() { const n = rm(() => "n"); return <p>{n()}</p>; }\n'), /through emitted\(n\)/);
  has(checkCode('ui/x.tsx', 'import * as R from "../lib/routed";\nexport const m = R.routedMemo(() => 1);\n'), /namespace import of lib\/routed/);
  has(checkCode('lib/x.ts', 'import * as R from "./routed";\nexport const m = R.routedMemo(() => 1);\n'), /namespace import of lib\/routed/);
  has(checkCode('ui/x.tsx', 'import { routedMemo } from "../lib/routed";\nexport function C() { let n; n = routedMemo(() => "n"); return <p>{n()}</p>; }\n'), /through emitted\(n\)/);
});

test('routed rules: a handler nested in a routed body runs outside it; a synchronous array callback runs inside', () => {
  const head = 'import { emitted, routedEffect, routedMemo } from "../lib/routed";\nexport function C(el: HTMLElement) {\n  const name = routedMemo(() => "n");\n';
  has(checkCode('ui/x.ts', `${head}  routedEffect(() => 1, () => { el.addEventListener("click", () => console.log(name())); });\n}\n`), /through emitted\(name\)/);
  has(checkCode('ui/x.ts', `${head}  routedEffect(() => 1, () => { setTimeout(function () { name(); }, 0); });\n}\n`), /through emitted\(name\)/);
  none(checkCode('ui/x.ts', `${head}  const list = routedMemo(() => [1, 2].map((i) => name() + i));\n  routedEffect(list, (l) => { l.forEach((i) => console.log(i, emitted(name))); });\n  return emitted(list);\n}\n`));
});

test('routed rules: the memo binding is per scope, and a named compute function is a routed body', () => {
  none(checkCode('ui/x.tsx', 'import { emitted, routedMemo } from "../lib/routed";\nexport function A() { const name = routedMemo(() => "n"); return <p>{emitted(name)}</p>; }\nexport function B(props: { name: () => string }) { const name = props.name; return <p>{name()}</p>; }\n'));
  has(checkCode('ui/x.tsx', 'import { routedMemo } from "../lib/routed";\nexport function A() { const name = routedMemo(() => "n"); function inner() { return name(); } return <p>{inner()}</p>; }\n'), /through emitted\(name\)/);
  none(checkCode('ui/x.ts', 'import { emitted, routedMemo } from "../lib/routed";\nexport function C() {\n  const name = routedMemo(() => "n");\n  const twice = () => name() + name();\n  function size() { return name().length; }\n  const t = routedMemo(twice);\n  const s = routedMemo(size);\n  return [emitted(t), emitted(s)];\n}\n'));
  has(checkCode('ui/x.tsx', 'import { routedMemo } from "../lib/routed";\nconst view = () => <p />;\nexport const m = routedMemo(view);\n'), /a routed body owns nothing/);
});

// A routed body owns nothing.
test('routed bodies: no JSX and no routed* call inside a function passed to a routed* call', () => {
  const imports = 'import { emitted, routedEffect, routedMemo, routedOnCleanup, routedOnSettled, routedRenderEffect } from "../lib/routed";\n';
  has(checkCode('ui/x.tsx', `${imports}export const m = routedMemo(() => <p>x</p>);\n`), /a routed body owns nothing/);
  has(checkCode('ui/x.tsx', `${imports}export const m = routedMemo(() => <></>);\n`), /a routed body owns nothing/);
  has(checkCode('ui/x.tsx', `${imports}routedEffect(() => 1, (v) => { const el = <i>{v}</i>; return () => el.remove(); });\n`), /a routed body owns nothing/);
  for (const inner of ['routedMemo(() => 1)', 'routedEffect(() => 1, () => undefined)', 'routedRenderEffect(() => 1, () => undefined)', 'routedOnSettled(() => undefined)', 'routedOnCleanup(() => undefined)']) {
    has(checkCode('ui/x.ts', `${imports}export const m = routedMemo(() => { ${inner}; return 1; });\n`), /a routed body owns nothing/);
    has(checkCode('ui/x.ts', `${imports}routedOnSettled(function () { ${inner}; });\n`), /a routed body owns nothing/);
  }
  none(checkCode('ui/x.tsx', `${imports}export function C() { routedOnCleanup(() => undefined); const m = routedMemo(() => 1); routedEffect(m, () => undefined); return <p>{emitted(m)}</p>; }\n`));
  none(checkCode('ui/x.test.tsx', `${imports}export const m = routedMemo(() => { routedEffect(() => 1, () => undefined); return <p>x</p>; });\n`));
});

// Outside a routed body a routed memo is read through emitted().
test('routed memos: a local routed memo is called only inside a routed body; elsewhere emitted()', () => {
  const head = 'import { emitted, routedEffect, routedMemo } from "../lib/routed";\nexport function C() {\n  const name = routedMemo(() => "n");\n';
  has(checkCode('ui/x.tsx', `${head}  return <p>{name()}</p>;\n}\n`), /read the routed memo "name" through emitted\(name\)/);
  has(checkCode('ui/x.tsx', `${head}  return <p class={name()} />;\n}\n`), /through emitted\(name\)/);
  has(checkCode('ui/x.tsx', `${head}  return <button onClick={() => console.log(name())} />;\n}\n`), /through emitted\(name\)/);
  has(checkCode('ui/x.ts', `${head}  return name().length;\n}\n`), /through emitted\(name\)/);
  none(checkCode('ui/x.tsx', `${head}  const size = routedMemo(() => name().length);\n  routedEffect(() => name(), () => undefined);\n  return <p class={emitted(name)}>{emitted(size)}</p>;\n}\n`));
  none(checkCode('ui/x.test.tsx', `${head}  return <p>{name()}</p>;\n}\n`));
});

// A direct read only in a compute (the first argument of routedMemo, routedEffect,
// routedRenderEffect); applies, settled callbacks and cleanups read through emitted() but stay routed bodies for the
// "owns nothing" rule. Q1: an async compute reads routed memos before its first await.
test('routed rules: direct reads only in computes; apply, settled and onCleanup literals read through emitted()', () => {
  const head = 'import { emitted, routedEffect, routedMemo, routedOnCleanup, routedOnSettled, routedRenderEffect } from "../lib/routed";\nexport function C() {\n  const name = routedMemo(() => "n");\n';
  has(checkCode('ui/x.ts', `${head}  routedEffect(() => 1, () => { console.log(name()); });\n}\n`), /through emitted\(name\) outside a compute/);
  has(checkCode('ui/x.ts', `${head}  routedRenderEffect(() => 1, () => { console.log(name()); });\n}\n`), /outside a compute/);
  has(checkCode('ui/x.ts', `${head}  routedOnSettled(() => { console.log(name()); });\n}\n`), /outside a compute/);
  has(checkCode('ui/x.ts', `${head}  routedOnCleanup(() => { console.log(name()); });\n}\n`), /outside a compute/);
  has(checkCode('ui/x.ts', `${head}  const later = () => console.log(name());\n  routedOnSettled(later);\n}\n`), /outside a compute/);
  none(checkCode('ui/x.ts', `${head}  routedEffect(() => name(), (v) => { console.log(v, emitted(name)); });\n  routedRenderEffect(() => name().length, () => undefined);\n  routedOnSettled(() => { console.log(emitted(name)); });\n  routedOnCleanup(() => { console.log(emitted(name)); });\n}\n`));
  has(checkCode('ui/x.tsx', `${head}  routedOnCleanup(() => { const v = <p />; void v; });\n}\n`), /a routed body owns nothing/);
  has(checkCode('ui/x.ts', `${head}  routedEffect(() => 1, () => { routedMemo(() => 1); });\n}\n`), /a routed body owns nothing/);
});

test('routed rules: an async compute reads routed memos only before its first await', () => {
  const head = 'import { emitted, routedMemo } from "../lib/routed";\nexport function C() {\n  const name = routedMemo(() => "n");\n';
  has(checkCode('ui/x.ts', `${head}  return emitted(routedMemo(async () => { await Promise.resolve(); return name(); }));\n}\n`), /before the first await of an async compute/);
  onlyAsync(checkCode('ui/x.ts', `${head}  return emitted(routedMemo(async () => { const n = name(); await Promise.resolve(); return n; }));\n}\n`));
  onlyAsync(checkCode('ui/x.ts', `${head}  return emitted(routedMemo(async () => { const f = async () => { await 1; }; void f; return name(); }));\n}\n`));
});

// More escapes and false positives of the routed rules.
test('routed rules: the operand of the first await still runs before it', () => {
  const head = 'import { emitted, routedMemo } from "../lib/routed";\ndeclare function load(id: string): Promise<string>;\nexport function C() {\n  const id = routedMemo(() => "n");\n';
  onlyAsync(checkCode('ui/x.ts', `${head}  return emitted(routedMemo(async () => await load(id())));\n}\n`));
  has(checkCode('ui/x.ts', `${head}  return emitted(routedMemo(async () => { await load("a"); return await load(id()); }));\n}\n`), /before the first await/);
});

test('routed rules: no alias by assignment, no memo held in an object or array; a helper called only from computes reads directly', () => {
  const imports = 'import { emitted, routedEffect, routedMemo } from "../lib/routed";\n';
  has(checkCode('ui/x.tsx', `${imports}const rm = routedMemo;\nexport const m = rm(() => <p />);\n`), /the lib\/routed name "routedMemo" is used other than as a call/);
  has(checkCode('ui/x.ts', `${imports}export function C() { const memos = { title: routedMemo(() => "t") }; return memos.title(); }\n`), /held in a variable of its own/);
  has(checkCode('ui/x.ts', `${imports}export function C() { const title = routedMemo(() => "t"); const memos = { title }; return memos; }\n`), /held in a variable of its own/);
  has(checkCode('ui/x.ts', `${imports}export function C() { const title = routedMemo(() => "t"); return [title]; }\n`), /held in a variable of its own/);
  none(checkCode('ui/x.ts', `${imports}export function C() {\n  const n = routedMemo(() => 1);\n  const twice = () => n() * 2;\n  routedEffect(() => twice() + 1, () => undefined);\n  const t = routedMemo(() => twice());\n  return emitted(t);\n}\n`));
  has(checkCode('ui/x.ts', `${imports}export function C() {\n  const n = routedMemo(() => 1);\n  const twice = () => n() * 2;\n  routedEffect(() => twice(), () => undefined);\n  return twice();\n}\n`), /through emitted\(n\) outside a compute/);
});

test('white space is not generated content', () => {
  has(checkCode('ui/x.module.css', '.host::before {\n  content: " ";\n}\n'), /src\/ui\/x\.module\.css:2: generated white space/);
  assert.deepEqual(checkCode('ui/x.module.css', '.icon::before {\n  content: "";\n}\n'), []);
});
