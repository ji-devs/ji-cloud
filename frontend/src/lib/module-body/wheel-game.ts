// The game of a wheel activity, such as "Build the shoresh": a JIG often has several of the same wheel, which only their
// games tell apart. A JIG's list of modules has no games, so they are read from the modules' content.
//
// Consumers: the sidebars of the JIG editor and player, the code reports. Cases: results-file.test.ts, and the tests of
// both sidebars.
import type { Body, ModuleKind } from "../../contract/index";
import { ALEF_BET_WHEEL_MODES } from "./alef-bet-wheel";
import { SHORESH_WHEEL_MODES } from "./shoresh-wheel";

export const isWheel = (kind: ModuleKind): boolean => kind === "AlefBetWheel" || kind === "ShoreshWheel";

/** undefined for another activity, and for a wheel whose game is not chosen yet. */
export function wheelGame(body: Body): string | undefined {
  if ("alefBetWheel" in body && body.alefBetWheel.content !== null) return ALEF_BET_WHEEL_MODES.label(body.alefBetWheel.content.mode);
  if ("shoreshWheel" in body && body.shoreshWheel.content !== null) return SHORESH_WHEEL_MODES.label(body.shoreshWheel.content.mode);
  return undefined;
}
