// The points of a play when an activity is opened more than once: only its best visit counts, so that nobody earns them twice.
//
// Owns: createVisitPoints. Consumers: state.ts, actions.ts. Cases: visit-points.test.ts.
import type { JigPlaySession, JigPlaySessionModule, StableModuleId } from "../../../../contract/index";
import { jigPlaySessionModuleStableId } from "../../../../lib/jig-codes";

export interface VisitPoints {
  /** An activity starts. */
  start(stableModuleId: StableModuleId, session: JigPlaySession): void;
  /** Points that this visit earned; returns how many of them are new for the play. */
  add(points: number): number;
  /** Says how many points the visits have together, for an activity that adds them up itself; returns how many are new. */
  raise(total: number): number;
  /** The last report of the open activity before this visit. */
  earlierReport(): JigPlaySessionModule | undefined;
  /** The play starts over. */
  reset(): void;
}

export function createVisitPoints(): VisitPoints {
  const best = new Map<StableModuleId, number>();
  let open: StableModuleId = "";
  let earned = 0;
  let earlier: JigPlaySessionModule | undefined;
  const raise = (total: number): number => {
    const before = best.get(open) ?? 0;
    best.set(open, Math.max(before, total));
    return Math.max(total - before, 0);
  };
  return {
    start: (stableModuleId, session) => {
      open = stableModuleId;
      earned = 0;
      earlier = session.modules.findLast((module) => jigPlaySessionModuleStableId(module) === stableModuleId);
    },
    add: (points) => {
      earned += points;
      return raise(earned);
    },
    raise,
    earlierReport: () => earlier,
    reset: () => {
      best.clear();
      earned = 0;
      earlier = undefined;
    },
  };
}
