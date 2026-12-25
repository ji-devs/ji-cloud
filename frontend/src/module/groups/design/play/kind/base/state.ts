// The player state of the design kinds that only show their board (Embed, Resource Cover, Video).
//
// Owns: entry/module/{embed,resource-cover,video}/play/src/base/state.rs.
// Consumers: ./state-cover-poster.ts, module/kinds/<kind>/play. Cases: state.test.ts.
import type { Backgrounds, GroupsDesignSticker, ModuleAssist, ThemeId } from "../../../../../../contract/index";
import { unwrapJi } from "../../../../../../lib/crash";
import type { InitFromRawArgs, PlayBase } from "../../../../../shell/play/entry/state";
import type { DesignRawData } from "../../../raw-data";

export interface Base extends PlayBase {
  readonly themeId: ThemeId;
  readonly instructions: ModuleAssist;
  readonly backgrounds: Backgrounds;
  readonly stickers: readonly GroupsDesignSticker[];
}

/** Base::new. */
export function createBase(args: InitFromRawArgs<DesignRawData>): Base {
  const { instructions, backgrounds, stickers } = unwrapJi(args.raw.content).base;
  return {
    moduleId: args.moduleId,
    stableModuleId: args.stableModuleId,
    themeId: args.themeId,
    instructions,
    backgrounds,
    stickers,
    playPhase: args.playPhase,
    getModuleAssist: () => instructions,
  };
}
