// The tracing player as the play shell takes it.
//
// Owns: entry/module/tracing/play/src/{state,lib}.rs (create_state, main_js). Consumers: entries/module/tracing/play.
// Cases: debug.test.ts, base/base.test.tsx.
import type { PlayKind } from "../../../shell/play/entry/state";
import { startPlayer } from "../../../shell/play/kind/start";
import { tracingBody, type RawData, type Step } from "../body";
import { TracingView } from "./base/base";
import { createBase, type Base } from "./base/state";
import { init, settings } from "./debug";
import { decodeRaw } from "./raw-data";

export const tracingPlay: PlayKind<RawData, null, Step, Base> = {
  kind: "Tracing",
  body: tracingBody,
  createOpts: (assetId, moduleId) => {
    init(assetId);
    const { data, skipLoadJig } = settings();
    return { assetId, moduleId, forceRaw: data, skipLoadJig };
  },
  decodeRaw,
  initFromRaw: createBase,
  View: TracingView,
};

/** The bundle's start. */
export function startTracingPlay(): Promise<void> {
  return startPlayer(tracingPlay);
}
