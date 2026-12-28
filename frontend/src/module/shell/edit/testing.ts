// A small module kind and a fake API, for the tests of the edit shell.
//
// Owns: test helpers only. Consumers: the tests of module/shell/edit, and each kind's corpus test. Cases: none of its own.
import fs from "node:fs";
import path from "node:path";
import { expect, it, vi } from "vitest";
import type { AssetId, Body as AnyBody, ModuleKind } from "../../../contract/index";
import type { BodyExt } from "../../../lib/module-body/body";
import { memoryBodyExt } from "../../../lib/module-body/memory";
import { unwrapJi } from "../../../lib/crash";
import { createMutable, type Mutable } from "../../../lib/mutable";
import type { MenuTabKind } from "../../../ui/tabs/state";
import { createEditState } from "./entry/state";
import { createStateOpts, type BaseExt, type BaseInitFromRawArgs, type CardsPrint, type ModuleEditStrategy } from "./entry/strategy";

export const ASSET = "00000000-0000-4000-8000-0000000000a0";
export const MODULE = "00000000-0000-4000-8000-0000000000b0";
export const JIG_ID: AssetId = { jigId: ASSET };

type Body = typeof memoryBodyExt;
export type Raw = Parameters<Body["getTheme"]>[0];
type TypesOf<B> = B extends BodyExt<infer _RawData, infer Mode, infer Step> ? [Mode, Step] : never;
export type Mode = TypesOf<Body>[0];
export type Step = TypesOf<Body>[1];

export interface TestBase extends BaseExt<Step> {
  readonly args: BaseInitFromRawArgs<Raw, Step>;
  readonly canContinue: Mutable<boolean>;
  readonly tab: Mutable<MenuTabKind | undefined>;
}

export interface KindOptions {
  readonly body?: Partial<Body>;
  readonly base?: (args: BaseInitFromRawArgs<Raw, Step>) => Partial<BaseExt<Step>>;
  readonly strategy?: Partial<ModuleEditStrategy<Raw, Mode, Step, TestBase>>;
}

export type TestKind = ModuleEditStrategy<Raw, Mode, Step, TestBase> & { readonly bases: TestBase[] };

export const CARDS_PRINT: CardsPrint<Raw> = { layout: "single", pairs: (raw) => raw.content?.base.pairs ?? [] };

const text = (value: string) => ({ render: () => document.createTextNode(value) });

export function testKind(options: KindOptions = {}): TestKind {
  const bases: TestBase[] = [];
  return {
    bases,
    body: { ...memoryBodyExt, ...options.body },
    initFromRaw: (args) => {
      const canContinue = createMutable(true);
      const tab = createMutable<MenuTabKind | undefined>(undefined);
      const base: TestBase = {
        args,
        canContinue,
        tab,
        allowedStepChange: () => true,
        canContinueNext: () => canContinue.signal(),
        continueNext: () => false,
        getAssetId: () => args.assetId,
        getModuleId: () => args.moduleId,
        ...options.base?.(args),
      };
      bases.push(base);
      return {
        base,
        main: { ...text("main"), renderBg: () => document.createTextNode("bg ") },
        sidebar: { ...text("sidebar"), tabKind: () => tab.signal() },
        header: text("kind header"),
        footer: text("kind footer"),
        overlay: text("kind overlay"),
      };
    },
    prints: CARDS_PRINT,
    ...options.strategy,
  };
}

/** Content with a mode, with too few pairs to be complete. */
export const RAW: Raw = memoryBodyExt.newWithModeAndTheme("Lettering", "Chalkboard");
/** A module that was just added. */
export const EMPTY: Raw = { content: null };

export const JIG_ASSET = { jig: { id: ASSET, publishedAt: null, jigData: { theme: "Jigzi", modules: [] } } } as never;

export interface ApiRequest {
  readonly method: string;
  readonly path: string;
  readonly body: unknown;
  readonly signal: AbortSignal | undefined;
  /** Answers a save, which waits for it. */
  answer(status?: number): void;
}

/** Answers the draft requests from `raw`; a PATCH and a POST wait for `answer`. Gives the requests. */
export function fakeApi(raw: Raw | null = RAW, asset: object | null = JIG_ASSET): ApiRequest[] {
  const requests: ApiRequest[] = [];
  vi.stubGlobal("fetch", async (input: Request | string, init: RequestInit = {}) => {
    const request = typeof input === "string" ? new Request(input) : input;
    const sent = await request.clone().text();
    return new Promise<Response>((resolve) => {
      const { pathname } = new URL(request.url);
      const reply = (value: unknown, status = 200): void => resolve(new Response(value === null ? null : JSON.stringify(value), { status }));
      requests.push({
        method: request.method,
        path: pathname,
        body: sent === "" ? undefined : JSON.parse(sent),
        signal: init.signal ?? undefined,
        answer: (status = 204) => (status === 204 ? reply(null, 204) : reply({}, status)),
      });
      if (request.method !== "GET") return;
      if (pathname.includes("/module/draft/")) reply(raw === null ? {} : { module: { id: MODULE, stable_id: MODULE, body: memoryBodyExt.asBody(raw) } }, raw === null ? 404 : 200);
      else if (pathname.startsWith("/v1/")) reply(asset === null ? {} : Object.values(asset)[0], asset === null ? 404 : 200);
      else reply({}, 404);
    });
  });
  return requests;
}

/** Lets the pending promises and requests settle. */
export async function settle(): Promise<void> {
  for (let i = 0; i < 30; i++) await Promise.resolve();
  await new Promise((resolve) => setTimeout(resolve, 0));
  for (let i = 0; i < 30; i++) await Promise.resolve();
}

const CORPUS = path.resolve(__dirname, "../../../contract/corpus");
const readCorpus = <T>(name: string): T => JSON.parse(fs.readFileSync(path.join(CORPUS, name), "utf8")) as T;

interface CorpusCase {
  readonly name: string;
  /** What the API answers for the old row, as text. */
  readonly served: string;
  /** The body bytes the client must send: what shared/rust/tests/contract/corpus.rs stores through the backend and compares. */
  readonly request: string;
}

/** The old module rows the API still serves, by kind (contract/corpus: stored/<kind>.json, served.json, requests.json). */
export function corpus(): ReadonlyMap<ModuleKind, readonly CorpusCase[]> {
  const served = readCorpus<Record<string, { served?: string }>>("served.json");
  const requests = readCorpus<Record<string, string>>("requests.json");
  const files = fs.readdirSync(path.join(CORPUS, "stored")).sort();
  return new Map(
    files.map((file) => {
      const { kind, cases } = readCorpus<{ kind: ModuleKind; cases: { name: string; expect: string }[] }>(path.join("stored", file));
      return [kind, cases.filter((row) => row.expect === "served").map(({ name }) => ({ name, served: unwrapJi(served[name]?.served), request: unwrapJi(requests[name]) }))];
    }),
  );
}

/** Answers the draft JIG and the draft module, whose body is `body` byte for byte. Gives the texts of the saves. */
function serveDraft(body: string): string[] {
  const saved: string[] = [];
  vi.stubGlobal("fetch", async (input: Request | string, init?: RequestInit) => {
    const request = typeof input === "string" ? new Request(input, init) : input;
    const { pathname } = new URL(request.url);
    if (request.method === "PATCH" && pathname === `/v1/module/draft/${MODULE}`) {
      saved.push(await request.clone().text());
      return new Response(null, { status: 204 });
    }
    if (pathname === `/v1/jig/${ASSET}/draft`) return new Response(JSON.stringify({ id: ASSET, jigData: { theme: "Jigzi", modules: [] } }));
    if (pathname === `/v1/jig/module/draft/${MODULE}`) return new Response(`{"module":{"id":"${MODULE}","stable_id":"${MODULE}","body":${body}}}`);
    return new Response("{}", { status: 404 });
  });
  return saved;
}

/** The bytes of a served body after the kind's own read and write. */
export function throughBody<RawData, Mode, Step>(body: BodyExt<RawData, Mode, Step>, served: string): string {
  const raw = body.tryFromBody(JSON.parse(served) as AnyBody);
  if (!raw.ok) throw new Error(raw.error);
  return JSON.stringify(body.asBody(raw.value));
}

/**
 * Defines a test per old row of the strategy's kind (case C-corpus-editor-gate): the editor loads it as the answer of the
 * draft module request, saves it unchanged through its history, and the body in the request is `request` byte for byte.
 * A row without content opens the choose page, which saves nothing: there the bytes go through the body functions.
 * A kind without a choose page gets its content, in the JIG's theme, and saves it as it opens. crashesOn names the rows on which the old editor crashes as it opens: this one
 * does too, stays on its first page and saves nothing.
 */
export function corpusTests<RawData, Mode, Step, Base extends BaseExt<Step>>(strategy: ModuleEditStrategy<RawData, Mode, Step, Base>, { crashesOn = [] }: { readonly crashesOn?: readonly string[] } = {}): void {
  const { body } = strategy;
  for (const { name, served, request } of corpus().get(body.kind) ?? []) {
    it(`${name}: loaded and saved unchanged`, async () => {
      const saved = serveDraft(served);
      const state = createEditState(strategy, createStateOpts<RawData>(JIG_ID, MODULE));
      if (crashesOn.includes(name)) {
        vi.spyOn(console, "error").mockImplementation(() => undefined);
        await vi.waitFor(() => expect(document.querySelector("panic-message")).not.toBeNull());
        await settle();
        document.body.innerHTML = "";
        expect(state.phase.get().kind).toBe("Init");
        expect(saved, "a crashed editor saves nothing").toEqual([]);
        expect(throughBody(body, served)).toBe(request);
        return;
      }
      await vi.waitFor(() => expect(state.phase.get().kind).not.toBe("Init"));
      await settle();
      if (request.includes('"content":null') && state.phase.get().kind === "Base") {
        expect(saved, "a module without a choose page is made and saved as it opens").toHaveLength(1);
        const history = unwrapJi(state.history);
        expect([body.getTheme(history.getCurrent()), history.undoable()]).toEqual(["Jigzi", false]);
        expect(throughBody(body, served)).toBe(request);
        return;
      }
      expect(saved, "opening a module saves nothing").toEqual([]);
      const history = unwrapJi(state.history);
      if (body.requiresChooseMode(history.getCurrent())) {
        expect(state.phase.get().kind).toBe("Choose");
        expect(throughBody(body, served)).toBe(request);
        return;
      }
      expect(state.phase.get().kind).toBe("Base");
      history.pushModify(() => undefined);
      await vi.waitFor(() => expect(saved).toHaveLength(1));
      const sent = saved[0] ?? "";
      expect(JSON.stringify((JSON.parse(sent) as { body: unknown }).body)).toBe(request);
      expect(sent, "the bytes themselves").toContain(`"body":${request}`);
    });
  }
}
