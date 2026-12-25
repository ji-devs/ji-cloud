// The play session records: the empty session, a new record per kind, the module a record belongs to, and the points earned.
//
// Copies the constructors, JigPlaySessionModule::stable_module_id, JigPlaySessionModuleGetPointsEarned and PointsEarned of
// shared/rust/src/domain/jig/codes.rs. The Rust `new` functions of drag-drop and find-answer have no caller. Used by: the
// JIG player, the scored module players and the classroom's reports.
// Checked by: jig-codes.test.ts.
import type {
  JigPlaySession,
  JigPlaySessionCardQuiz,
  JigPlaySessionModule,
  PointsEarned,
  StableModuleId,
} from "../contract/index";
import { f32Text } from "./f32-text";

/** JigPlaySession::default(); seed and deal are absent until a deal is made. */
export function newJigPlaySession(): JigPlaySession {
  return { modules: [], visited: [] };
}

/** JigPlaySessionCardQuiz::new */
export function newJigPlaySessionCardQuiz(stableModuleId: StableModuleId): JigPlaySessionCardQuiz {
  return { stable_module_id: stableModuleId, rounds: [] };
}

/** JigPlaySessionModule::stable_module_id */
export function jigPlaySessionModuleStableId(module: JigPlaySessionModule): StableModuleId {
  if ("Matching" in module) return module.Matching.stable_module_id;
  if ("CardQuiz" in module) return module.CardQuiz.stable_module_id;
  if ("DragDrop" in module) return module.DragDrop.stable_module_id;
  if ("FindAnswer" in module) return module.FindAnswer.stable_module_id;
  if ("Tracing" in module) return module.Tracing.stable_module_id;
  return module.WordPuzzles.stable_module_id;
}

const U16_MAX = 0xffff;

const pointsOfTries = (failedTries: number): number => (failedTries === 0 ? 1 : failedTries === 1 ? 0.5 : 0);

function triesPoints(items: readonly { readonly failed_tries: number }[]): PointsEarned {
  return { available: items.length, earned: items.reduce((sum, item) => sum + pointsOfTries(item.failed_tries), 0) };
}

const scorePoints = (score: number | null): number => Math.fround((score ?? 0) / 100);

/** JigPlaySessionModule::get_points_earned. */
export function modulePoints(module: JigPlaySessionModule): PointsEarned {
  if ("Matching" in module) return triesPoints(module.Matching.rounds.flatMap((round) => Object.values(round)));
  if ("CardQuiz" in module) return triesPoints(module.CardQuiz.rounds);
  if ("DragDrop" in module) return triesPoints(Object.values(module.DragDrop.items));
  if ("FindAnswer" in module) return triesPoints(module.FindAnswer.items);
  if ("Tracing" in module) {
    // A sum of f32 starts at -0, which an empty list shows (core's float_sum_product).
    const { items } = module.Tracing;
    return { available: items.length, earned: items.reduce((sum, item) => Math.fround(sum + scorePoints(item.best_score)), -0) };
  }
  return { available: 1, earned: scorePoints(module.WordPuzzles.best_score) };
}

/** JigPlaySession::get_points_earned. */
export function sessionPoints(session: JigPlaySession): PointsEarned {
  const total: PointsEarned = { available: 0, earned: 0 };
  for (const module of session.modules) {
    const points = modulePoints(module);
    total.available = Math.fround(total.available + points.available);
    total.earned = Math.fround(total.earned + points.earned);
  }
  return total;
}

/**
 * PointsEarned's Display.
 * Legacy behavior: the sum is an f32, so 55 and 60 of 100 show "1.1500001|2" (shared/rust/src/domain/jig/codes.rs:237,
 * PB-Q-classroom-35).
 */
export function pointsText(points: PointsEarned): string {
  return `${f32Text(points.earned)}|${f32Text(points.available)}`;
}

/**
 * PointsEarned::percent with its sign.
 * Legacy behavior: cut, not rounded, and 0 when nothing could be earned (shared/rust/src/domain/jig/codes.rs:244-247,
 * PB-Q-classroom-17).
 */
export function percentText(points: PointsEarned): string {
  const percent = Math.fround(Math.fround(points.earned / points.available) * 100);
  return `${Number.isNaN(percent) ? 0 : Math.min(Math.max(Math.trunc(percent), 0), U16_MAX)}%`;
}
