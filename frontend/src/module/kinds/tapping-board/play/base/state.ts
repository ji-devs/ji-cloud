// The state of a Listen & Learn activity: the design kinds' board with the areas that can be tapped.
//
// Owns: entry/module/tapping-board/play/src/base/state.rs.
// Legacy behavior: play/src/base/state.rs:40-53 (PB-Q-tapping-board-06): a stored feedback is never read.
// Consumers: base.tsx, ../index.ts and everything below base/. Cases: base.test.tsx.
import type { TappingBoardPlaySettings, Trace } from "../../../../../contract/index";
import { unwrapJi } from "../../../../../lib/crash";
import { createBase as createBoardBase, type Base as BoardBase } from "../../../../groups/design/play/kind/base/state";
import type { InitFromRawArgs } from "../../../../shell/play/entry/state";
import type { RawData } from "../../body";

export interface Base extends BoardBase {
  readonly settings: TappingBoardPlaySettings;
  readonly traces: readonly Trace[];
}

/** Base::new. */
export function createBase(args: InitFromRawArgs<RawData>): Base {
  const { play_settings: settings, traces } = unwrapJi(args.raw.content);
  return { ...createBoardBase(args), settings, traces };
}
