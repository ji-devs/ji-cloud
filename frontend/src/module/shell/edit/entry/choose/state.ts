// The choose page of a new module: picking a mode makes the content and opens the editor.
//
// Owns: Choose (components/src/module/_common/edit/entry/choose/state.rs).
// Consumers: entry/actions.ts creates it; choose.tsx renders it. Cases: entry/state.test.ts.
import type { Asset, ThemeId } from "../../../../../contract/index";
import { createAsyncLoader } from "../../../../../lib/async-loader";
import { unwrapJi } from "../../../../../lib/crash";
import { DEFAULT_THEME_ID } from "../../../../../lib/module-body/body";
import { changePhaseBase } from "../actions";
import { createBaseInitFromRawArgs } from "../base/state";
import type { GenericState } from "../state";
import type { BaseExt, ModuleEditStrategy } from "../strategy";

export interface Choose<Mode> {
  readonly body: Pick<ModuleEditStrategy<never, Mode, never, never>["body"], "kind" | "modes" | "chooseModeList" | "chooseModeHeader" | "chooseModeSubtitle">;
  readonly ChooseModeFallback: ModuleEditStrategy<never, Mode, never, never>["ChooseModeFallback"];
  onModeChange(mode: Mode): void;
}

/** Asset::theme (shared/rust/src/domain/asset.rs:556-563). */
export function assetTheme(asset: Asset): ThemeId {
  return "jig" in asset ? asset.jig.jigData.theme : DEFAULT_THEME_ID;
}

export function createChoose<RawData, Mode, Step, Base extends BaseExt<Step>>(state: GenericState<RawData, Mode, Step, Base>): Choose<Mode> {
  const loader = createAsyncLoader();
  const { body, ChooseModeFallback } = state.strategy;
  return {
    body,
    ChooseModeFallback,
    onModeChange: (mode) => {
      loader.load(async (run) => {
        const { assetId, moduleId } = state.opts;
        const asset = unwrapJi(state.asset);
        const raw = body.newWithModeAndTheme(mode, assetTheme(asset));
        const history = unwrapJi(state.history);
        history.push(raw);
        const args = createBaseInitFromRawArgs(body, { assetId, moduleId, asset, raw: structuredClone(raw), source: "ChooseMode", history });
        await changePhaseBase(state, args, run);
      });
    },
  };
}
