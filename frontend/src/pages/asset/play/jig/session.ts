// The play session the player collects from the modules and sends for a play with a code.
//
// Owns: the JSON form of a module's report (it arrives as the module frame's serde-wasm-bindgen value: maps, and
// undefined for an absent option) and how reports are collected. Consumers: jig/actions, jig/assess-review.
// Cases: session.test.ts.
import type { JigPlaySession, JigPlaySessionModule, WasmForm } from "../../../../contract/index";
import { jigPlaySessionModuleStableId, modulePoints } from "../../../../lib/jig-codes";

/** A module's report as the API takes it. */
export function reportFromFrame(report: WasmForm<JigPlaySessionModule>): JigPlaySessionModule {
  if ("Matching" in report) {
    return { Matching: { stable_module_id: report.Matching.stable_module_id, rounds: report.Matching.rounds.map(objectOf) } };
  }
  if ("CardQuiz" in report) {
    return { CardQuiz: { stable_module_id: report.CardQuiz.stable_module_id, rounds: [...report.CardQuiz.rounds] } };
  }
  if ("DragDrop" in report) {
    return { DragDrop: { stable_module_id: report.DragDrop.stable_module_id, items: objectOf(report.DragDrop.items) } };
  }
  if ("FindAnswer" in report) return { FindAnswer: { ...report.FindAnswer } };
  if ("Tracing" in report) {
    const { stable_module_id, items } = report.Tracing;
    return { Tracing: { stable_module_id, items: items.map((item) => ({ ...item, best_score: item.best_score ?? null })) } };
  }
  if ("Wheel" in report) return { Wheel: { ...report.Wheel, items: [...report.Wheel.items] } };
  if ("DigSite" in report) {
    const { finds, ...rest } = report.DigSite;
    return { DigSite: { ...rest, finds: finds.map((find) => ({ ...find, heard_to_end: find.heard_to_end ?? null })) } };
  }
  if ("SayIt" in report) {
    const { items, ...rest } = report.SayIt;
    return { SayIt: { ...rest, items: items.map((item) => ({ ...item, best_score: item.best_score ?? null })) } };
  }
  return { WordPuzzles: { ...report.WordPuzzles, best_score: report.WordPuzzles.best_score ?? null } };
}

function objectOf<V>(map: ReadonlyMap<number, V>): { [key: number]: V } {
  return Object.fromEntries(map);
}

/** As many as the report's number can hold. */
const MAX_TRIES = 0xffff;

interface TracingItem {
  readonly item_id: string;
  readonly best_score: number | null;
  readonly tries: number;
}

/** What the reports of an earlier visit and of this one say of an item together: its best score, and all its tries. */
function joinItem(item: TracingItem, earlier: TracingItem | undefined): TracingItem {
  if (earlier === undefined) return item;
  const scores = [item.best_score, earlier.best_score].filter((score) => score !== null);
  return { ...item, best_score: scores.length === 0 ? null : Math.max(...scores), tries: Math.min(item.tries + earlier.tries, MAX_TRIES) };
}

/** A Tracing report together with `earlier`, the report of the visits before this one. */
export function joinTracing(report: JigPlaySessionModule, earlier: JigPlaySessionModule | undefined): JigPlaySessionModule {
  if (!("Tracing" in report) || earlier === undefined || !("Tracing" in earlier)) return report;
  const { items } = earlier.Tracing;
  return { Tracing: { ...report.Tracing, items: report.Tracing.items.map((item) => joinItem(item, items.find(({ item_id }) => item_id === item.item_id))) } };
}

/** How much of what there was to earn was earned, 0 to 1. A Say It that doesn't count in the score has a best one too. */
function part(report: JigPlaySessionModule): number {
  const { earned, available } = modulePoints("SayIt" in report ? { SayIt: { ...report.SayIt, counts_in_score: true } } : report);
  return available === 0 ? 0 : earned / available;
}

/** What a Say It reports when it is opened, before the student did anything. */
const isOpened = (report: JigPlaySessionModule): boolean => "SayIt" in report && report.SayIt.items.every(({ tries, skipped }) => tries === 0 && !skipped);

/**
 * Tracing reports after every try, so its latest report replaces the earlier ones. A wheel reports every finished attempt,
 * a dig every step of each round and a Say It every try, and only the best one stays. To open a Say It again changes
 * nothing. Any other report is added.
 * Legacy behavior: a Tracing report also removes another kind's report with the same module id
 * (frontend/apps/crates/entry/asset/play/src/jig/actions.rs:543-549, PB-T070-play-tracing-replaces-any).
 */
export function addReport(session: JigPlaySession, report: JigPlaySessionModule): JigPlaySession {
  const id = jigPlaySessionModuleStableId(report);
  const keepsBest = "Wheel" in report || "DigSite" in report || "SayIt" in report;
  if (keepsBest && session.modules.some((module) => jigPlaySessionModuleStableId(module) === id && (isOpened(report) || part(module) > part(report)))) return session;
  const kept = "Tracing" in report || keepsBest ? session.modules.filter((module) => jigPlaySessionModuleStableId(module) !== id) : session.modules;
  return { ...session, modules: [...kept, report] };
}

/** `visited` is a set. */
export function addVisited(session: JigPlaySession, stableModuleId: string): JigPlaySession {
  return session.visited.includes(stableModuleId) ? session : { ...session, visited: [...session.visited, stableModuleId] };
}
