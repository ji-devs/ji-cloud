// Makes the player state of a player URL.
//
// Owns: the create_state of every entry/module/<kind>/play/src/state.rs, which differ in their options only
// (PlayKind.createOpts). Consumers: router.tsx. Cases: router.test.tsx.
import type { AssetId, ModuleId } from "../../../../contract/index";
import { createGenericState, type GenericState, type PlayBase, type PlayKind } from "../entry/state";

export function createState<RawData, Mode, Step, Base extends PlayBase>(
  kind: PlayKind<RawData, Mode, Step, Base>,
  assetId: AssetId,
  moduleId: ModuleId,
): GenericState<RawData, Mode, Step, Base> {
  return createGenericState(kind.createOpts?.(assetId, moduleId) ?? { assetId, moduleId }, kind);
}
