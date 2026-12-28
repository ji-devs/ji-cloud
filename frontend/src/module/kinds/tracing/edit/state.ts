// The tracing editor as the edit shell takes it.
//
// Owns: entry/module/tracing/edit/src/state.rs (create_state), init_from_raw of base/actions.rs with the kind's own overlay, and the
// kind's strategy object. Consumers: router.tsx. Cases: state.test.ts, corpus.test.ts.
import { createComponent } from "@solidjs/web";
import type { AssetId, ModuleId } from "../../../../contract/index";
import { initFromRaw } from "../../../groups/design/edit/kind/base/actions";
import { createState as createDesignState } from "../../../groups/design/edit/kind/state";
import type { GenericState } from "../../../shell/edit/entry/state";
import type { ModuleEditStrategy } from "../../../shell/edit/entry/strategy";
import { tracingBody, type RawData, type Step } from "../body";
import { Main, MainBackground } from "./base/main/main";
import { TracingOverlay } from "./base/overlay/overlay";
import { TracingSidebar } from "./base/sidebar/sidebar";
import { createBase, type Base } from "./base/state";
import * as debug from "./debug";

export const tracingEditStrategy: ModuleEditStrategy<RawData, null, Step, Base> = {
  body: tracingBody,
  rawFields: { singlePrecision: ["lane_width"] },
  initFromRaw: (args) => {
    const kind = { debugStep: () => debug.settings().step, createBase, Main, MainBackground, Sidebar: TracingSidebar };
    const init = initFromRaw<RawData, Step, Base>(kind, args);
    return { ...init, overlay: { render: () => createComponent(TracingOverlay, { base: init.base }) } };
  },
};

export function createState(assetId: AssetId, moduleId: ModuleId): GenericState<RawData, null, Step, Base> {
  return createDesignState(tracingEditStrategy, debug, assetId, moduleId);
}
