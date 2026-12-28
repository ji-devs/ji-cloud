// A small module kind and a fake API, for the tests of the play shell.
//
// Owns: test helpers only. Consumers: the tests of module/shell/play. Cases: none of its own.
import { vi } from "vitest";
import type { JigToModulePlayerMessage, LiteModule, ModuleAssist, ModuleAssistType, ModuleAssistUi, ModuleConfig, ModuleKind } from "../../../contract/index";
import type { BodyExt } from "../../../lib/module-body/body";
import { memoryBodyExt } from "../../../lib/module-body/memory";
import { createMutable, type Mutable } from "../../../lib/mutable";
import type { InitFromRawArgs, PlayBase, PlayKind } from "./entry/state";

export const ASSET = "00000000-0000-4000-8000-0000000000a0";
export const MODULE = "00000000-0000-4000-8000-0000000000b0";
export const STABLE = "00000000-0000-4000-8000-0000000000c0";

type Body = typeof memoryBodyExt;
export type Raw = Parameters<Body["getTheme"]>[0];
type TypesOf<B> = B extends BodyExt<infer _RawData, infer Mode, infer Step> ? [Mode, Step] : never;
export type Mode = TypesOf<Body>[0];
export type Step = TypesOf<Body>[1];

export interface TestBase extends PlayBase {
  readonly args: InitFromRawArgs<Raw>;
  readonly feedback: Mutable<ModuleAssist | ModuleAssistUi | null>;
  readonly log: string[];
}

export interface KindOptions {
  readonly kind?: ModuleKind;
  readonly body?: Partial<Body>;
  readonly assist?: ModuleAssist | null;
  readonly config?: ModuleConfig;
}

export type TestKind = PlayKind<Raw, Mode, Step, TestBase> & { readonly bases: TestBase[] };

export function testKind(options: KindOptions = {}): TestKind {
  const bases: TestBase[] = [];
  return {
    bases,
    kind: options.kind ?? "Memory",
    body: { ...memoryBodyExt, ...options.body },
    decodeRaw: (value) => (typeof value === "object" && value !== null && "content" in value ? { ok: true, value: { content: null } } : { ok: false, error: "no content" }),
    initFromRaw: (args) => {
      const log: string[] = [];
      const base: TestBase = {
        args,
        moduleId: args.moduleId,
        stableModuleId: args.stableModuleId,
        playPhase: args.playPhase,
        feedback: createMutable<ModuleAssist | ModuleAssistUi | null>(null),
        log,
        play: () => log.push(`play in ${JSON.stringify(args.playPhase.get())}`),
        getModuleAssist: () => options.assist ?? null,
        handleModuleAssistEnded: (type: ModuleAssistType) => log.push(`assist ended ${type}`),
        handlePause: (isPaused: boolean) => log.push(`pause ${isPaused}`),
        handleNavigation: (message: JigToModulePlayerMessage) => log.push(`navigate ${JSON.stringify(message)}`),
        ...(options.config === undefined ? {} : { getModuleConfig: () => options.config ?? { navigation_handler: "Player", timer: null } }),
      };
      bases.push(base);
      return base;
    },
    View: () => document.createElement("article"),
  };
}

export const RAW: Raw = memoryBodyExt.newWithModeAndTheme("Lettering", "Chalkboard");

export function liteModule(id: string = MODULE): LiteModule {
  return { id, stable_id: STABLE, kind: "Memory", is_complete: true };
}

/** Answers the player's requests by path; null is a failed request. Gives the requested paths. */
export function fakeApi(answers: { asset: object | null; body?: object | null }): string[] {
  const requests: string[] = [];
  vi.stubGlobal("fetch", (request: Request) => {
    const { pathname } = new URL(request.url);
    requests.push(pathname);
    const answer = pathname.includes("/module/") ? (answers.body === undefined || answers.body === null ? null : { module: { id: MODULE, stable_id: STABLE, body: answers.body } }) : answers.asset;
    return Promise.resolve(answer === null ? new Response("{}", { status: 404 }) : new Response(JSON.stringify(answer), { status: 200 }));
  });
  return requests;
}

export function setUrl(search: string, path: string = `/module/memory/play/jig/${ASSET}/${MODULE}`): void {
  window.history.replaceState(null, "", `${path}${search}`);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

/** Lets the pending promises and requests settle. */
export async function settle(): Promise<void> {
  for (let i = 0; i < 20; i++) await Promise.resolve();
  await new Promise((resolve) => setTimeout(resolve, 0));
  for (let i = 0; i < 20; i++) await Promise.resolve();
}
