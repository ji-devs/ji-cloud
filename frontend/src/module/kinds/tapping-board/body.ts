// The Listen & Learn module's body functions as the editor shell and the player take them.
//
// Owns: the names the kind uses for its body types, and its BodyExt, built from lib/module-body/tapping-board
// (shared/rust/src/domain/module/body/tapping_board.rs).
// Consumers: module/kinds/tapping-board/edit, module/kinds/tapping-board/play.
// Cases: body.test.ts, lib/module-body/module-body.test.ts.
import type { TappingBoardMode, TappingBoardModuleData, TappingBoardStep } from "../../../contract/index";
import type { BodyExt } from "../../../lib/module-body/body";
import { tappingBoardBodyExt } from "../../../lib/module-body/tapping-board";
import { readStoredTrace } from "../../../lib/module-body/trace";

export type RawData = TappingBoardModuleData;
export type Mode = TappingBoardMode;
export type Step = TappingBoardStep;

/** BodyExt, BodyConvert and TryFrom<Body> of tapping_board::ModuleData. */
export const tappingBoardBody: BodyExt<RawData, Mode, Step> = {
  ...tappingBoardBodyExt,
  tryFromBody: (body) => {
    const read = tappingBoardBodyExt.tryFromBody(body);
    if (!read.ok || read.value.content === null) return read;
    // Every other field is there in all that was ever stored; without this one the Rust body does not load at all.
    if (!("play_settings" in read.value.content)) return { ok: false, error: "missing field `play_settings`" };
    return { ok: true, value: { content: { ...read.value.content, traces: read.value.content.traces.map(readStoredTrace) } } };
  },
};
