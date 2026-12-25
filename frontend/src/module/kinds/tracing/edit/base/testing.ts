// A tracing activity that is edited, over a real history, for the tests of the editor.
//
// Owns: test helpers only. Consumers: the tests of module/kinds/tracing/edit. Cases: none of its own.
import { vi } from "vitest";
import type { Stroke, TraceItem, TracingAlphabet, TracingAlphabetSummary, TracingContent, TracingGlyph } from "../../../../../contract/index";
import { unwrapJi } from "../../../../../lib/crash";
import { createMutable } from "../../../../../lib/mutable";
import { createHistoryState } from "../../../../shell/edit/history/state";
import { JIG_ASSET, JIG_ID, MODULE } from "../../../../shell/edit/testing";
import { tracingBody, type RawData, type Step } from "../../body";
import { newItem } from "../../../../systems/tracing/trace-item";
import { createBase } from "./state";

export const LINE: Stroke = { path: "M500 180 L500 780" };
export const ALPHABET_ID = "00000000-0000-4000-8000-0000000000c1";

export function item(label: string, changes: Partial<TraceItem> = {}): TraceItem {
  return { ...newItem(`id-${label}`, label, [LINE], 160), ...changes };
}

export function createTestBase(content: Partial<TracingContent> | null = {}, step: Step = "Two") {
  const defaults = unwrapJi(tracingBody.newWithModeAndTheme(null, "Chalkboard").content);
  const raw: RawData = { content: content === null ? null : { ...defaults, ...content } };
  /** What was saved, in order. */
  const saves: TracingContent[] = [];
  const history = createHistoryState(
    raw,
    (value) => {
      if (value.content !== null) saves.push(structuredClone(value.content));
    },
    () => undefined,
  );
  const stepMutable = createMutable<Step>(step);
  const args: Omit<Parameters<typeof createBase>[0], "raw"> = {
    step: stepMutable,
    stepsCompleted: createMutable<ReadonlySet<Step>>(new Set()),
    themeId: createMutable(raw.content?.base.theme ?? "Chalkboard"),
    assetId: JIG_ID,
    moduleId: MODULE,
    asset: JIG_ASSET,
    source: "Load",
    history,
    moduleKind: "Tracing",
  };
  const base = createBase({ ...args, raw });
  /** What the shell does after Undo and Redo. */
  const reopen = () => createBase({ ...args, raw: history.getCurrent(), source: "History" });
  return { base, reopen, history, step: stepMutable, saves, last: () => saves.at(-1), labels: () => base.items.get().map(({ label }) => label) };
}

export function glyph(label: string, changes: Partial<TracingGlyph> = {}): TracingGlyph {
  return { label, order: 0, case: null, guide: { Outline: "M0 0 L100 100" }, strokes: [LINE], lane_width: 160, ...changes };
}

export function alphabet(glyphs: TracingGlyph[], changes: Partial<TracingAlphabet> = {}): TracingAlphabet {
  return {
    id: ALPHABET_ID,
    name: "Russian",
    direction: "ltr",
    source: "Font",
    has_case: false,
    glyphs,
    created_by: MODULE,
    hidden: false,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    ...changes,
  };
}

export function summary(name: string, changes: Partial<TracingAlphabetSummary> = {}): TracingAlphabetSummary {
  return { id: ALPHABET_ID, name, direction: "ltr", has_case: false, glyph_count: 2, ready_count: 1, created_by: MODULE, can_edit: false, hidden: false, ...changes };
}

export interface SentRequest {
  readonly method: string;
  readonly path: string;
  readonly query: string;
  readonly body: unknown;
}

type Answer = readonly [status: number, body: unknown];

/** The server: `answer` is asked for each request; without an answer it is a 404. */
export function stubApi(answer: (request: SentRequest) => Answer | undefined): SentRequest[] {
  const sent: SentRequest[] = [];
  vi.stubGlobal("fetch", async (request: Request) => {
    const text = await request.clone().text();
    const url = new URL(request.url);
    const entry = { method: request.method, path: url.pathname.replace("/v1/tracing-alphabet", ""), query: url.search, body: text === "" ? undefined : (JSON.parse(text) as unknown) };
    sent.push(entry);
    const [status, body] = answer(entry) ?? [404, {}];
    return new Response(status === 204 ? null : JSON.stringify(body), { status });
  });
  return sent;
}
