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
  if ("Wheel" in module) return module.Wheel.stable_module_id;
  if ("DigSite" in module) return module.DigSite.stable_module_id;
  if ("SayIt" in module) return module.SayIt.stable_module_id;
  return module.WordPuzzles.stable_module_id;
}

const STR_NOTHING_TO_EARN = "—";

const pointsOfTries = (failedTries: number): number => (failedTries === 0 ? 1 : failedTries === 1 ? 0.5 : 0);

function triesPoints(items: readonly { readonly failed_tries: number }[]): PointsEarned {
  return { available: items.length, earned: items.reduce((sum, item) => sum + pointsOfTries(item.failed_tries), 0) };
}

const scorePoints = (score: number | null): number => (score ?? 0) / 100;

/** The points that the JIG player shows for a score of 0 to 100: 2 for an item, as for one that is answered at the first try. */
export function pointsForScore(score: number | null): number {
  return Math.floor(((score ?? 0) * 2 + 50) / 100);
}

/** JigPlaySessionModule::get_points_earned. */
export function modulePoints(module: JigPlaySessionModule): PointsEarned {
  if ("Matching" in module) return triesPoints(module.Matching.rounds.flatMap((round) => Object.values(round)));
  if ("CardQuiz" in module) return triesPoints(module.CardQuiz.rounds);
  if ("DragDrop" in module) return triesPoints(Object.values(module.DragDrop.items));
  if ("FindAnswer" in module) return triesPoints(module.FindAnswer.items);
  if ("Tracing" in module) {
    const { items } = module.Tracing;
    return { available: items.length, earned: items.reduce((sum, item) => sum + scorePoints(item.best_score), 0) };
  }
  if ("Wheel" in module) {
    const { items } = module.Wheel;
    return { available: items.length, earned: items.reduce((sum, item) => sum + (item.max_points === 0 ? 0 : Math.min(1, item.points / item.max_points)), 0) };
  }
  if ("DigSite" in module) {
    const { finds } = module.DigSite;
    return { available: finds.length, earned: finds.filter(({ collected }) => collected).length };
  }
  if ("SayIt" in module) {
    const { counts_in_score, items } = module.SayIt;
    const counted = counts_in_score ? items.filter(({ skipped }) => !skipped) : [];
    return { available: counted.length, earned: counted.reduce((sum, item) => sum + scorePoints(item.best_score), 0) };
  }
  return { available: 1, earned: scorePoints(module.WordPuzzles.best_score) };
}

/** JigPlaySession::get_points_earned. */
export function sessionPoints(session: JigPlaySession): PointsEarned {
  const total: PointsEarned = { available: 0, earned: 0 };
  for (const module of session.modules) {
    const points = modulePoints(module);
    total.available = total.available + points.available;
    total.earned = total.earned + points.earned;
  }
  return total;
}

/** With at most two decimals. */
const pointText = (points: number): string => String(Math.round(points * 100) / 100);

/** "earned|available", and nothing when nothing could be earned. */
export function pointsText(points: PointsEarned): string {
  return points.available === 0 ? "" : `${pointText(points.earned)}|${pointText(points.available)}`;
}

/** The rounded percent; null when nothing could be earned. */
export function percentOf(points: PointsEarned): number | null {
  if (points.available === 0) return null;
  // Through a rounded number first: 0.575 * 100 is a little less than 57.5.
  return Math.round(Number(((points.earned / points.available) * 100).toFixed(6)));
}

/** The rounded percent with its sign, and "—" when nothing could be earned. */
export function percentText(points: PointsEarned): string {
  const percent = percentOf(points);
  return percent === null ? STR_NOTHING_TO_EARN : `${percent}%`;
}
