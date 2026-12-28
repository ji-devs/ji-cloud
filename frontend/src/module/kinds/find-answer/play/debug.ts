// The debug fixture of the Find the Answer player: a text without any question, on the nil JIG, without any request for a JIG.
//
// Owns: entry/module/find-answer/play/src/debug.rs. External contract: the URL
// /module/find-answer/play/jig/00000000-0000-0000-0000-000000000000/<module id>, which the browser tests open.
// Legacy behavior: play/src/debug.rs:36,113-116 (PB-Q-find-answer-33): the two areas declared there are never used.
// Consumers: index.ts. Cases: debug.test.ts.
import type { AssetId } from "../../../../contract/index";
import { assetIdUuid } from "../../../../lib/asset-id";
import { unwrapJi, unwrapOkJi } from "../../../../lib/crash";
import { defaultModuleAssist } from "../../../../lib/module-body/body";
import { defaultDesignBaseContent, textFromStr } from "../../../../lib/module-body/design";
import { FIND_ANSWER_STEPS } from "../../../../lib/module-body/find-answer";
import type { RawData } from "../body";

export interface DebugSettings {
  readonly data?: RawData;
  readonly skipLoadJig: boolean;
}

const NIL_UUID = "00000000-0000-0000-0000-000000000000";
const DEBUG_TEXT = "Text from rust";
const DEBUG_INSTRUCTIONS = "Heya World!";

const DEFAULT_SETTINGS: DebugSettings = { skipLoadJig: false };

function fixture(): RawData {
  return {
    content: {
      mode: "Family",
      editor_state: { step: FIND_ANSWER_STEPS.default, steps_completed: [] },
      base: {
        ...defaultDesignBaseContent("Chalkboard"),
        instructions: { ...defaultModuleAssist(), text: DEBUG_INSTRUCTIONS },
        stickers: [{ Text: textFromStr(DEBUG_TEXT) }],
      },
      questions: [],
      question_field: { Dynamic: null },
      play_settings: { ordering: "InOrder", n_attempts: 1, time_limit: null },
    },
  };
}

let current: DebugSettings | undefined;

/**
 * Only the nil JIG gets the fixture, not the nil id of another asset type.
 * Legacy behavior: entry/module/find-answer/play/src/debug.rs:105-123 (PB-T105-debug-second-url): called once per page; a second
 * player URL in the same page, also one with only another hash, is a crash (OnceCell::set). The running player stays.
 */
export function init(assetId: AssetId): void {
  unwrapOkJi(current === undefined ? { ok: true, value: undefined } : { ok: false, error: "debug settings are already set" });
  current = "jigId" in assetId && assetIdUuid(assetId) === NIL_UUID ? { data: fixture(), skipLoadJig: true } : DEFAULT_SETTINGS;
}

export function settings(): DebugSettings {
  return unwrapJi(current);
}
