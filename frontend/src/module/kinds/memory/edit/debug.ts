// The Memory editor's debug fixture: the module of the nil id is made here, not loaded, and nothing is saved.
//
// Owns: entry/module/memory/edit/src/debug.rs. The fixture's step 1 and step 2 tabs are read by nothing, and its variants
// with pairs or without content are chosen by nothing, so they are not here.
// Consumers: ./state.ts.
// Cases: state.test.ts.
import type { AssetId } from "../../../../contract/index";
import { assetIdUuid } from "../../../../lib/asset-id";
import { unwrapJi, unwrapOkJi } from "../../../../lib/crash";
import { newCardsBaseContent } from "../../../../lib/module-body/cards";
import { defaultMemoryPlayerSettings } from "../../../../lib/module-body/memory";
import { getParam } from "../../../../lib/routes";
import { NO_DEBUG_SETTINGS, type DebugSettings as BaseDebugSettings } from "../../../groups/cards/edit/debug";
import type { RawData, Step } from "../body";

const NIL_UUID = "00000000-0000-0000-0000-000000000000";

export interface DebugSettings {
  readonly data: RawData | undefined;
  readonly step: Step | undefined;
  readonly skipLoadJig: boolean;
  readonly skipSave: boolean;
  readonly base: BaseDebugSettings;
}

const NO_DEBUG: DebugSettings = { data: undefined, step: undefined, skipLoadJig: false, skipSave: false, base: NO_DEBUG_SETTINGS };

let current: DebugSettings | undefined;

/** `?assess_review` acts as an activity of an Assess & Review JIG. */
function fixture(): DebugSettings {
  return {
    data: { content: { player_settings: defaultMemoryPlayerSettings(), base: newCardsBaseContent("Synonyms", "Chalkboard") } },
    step: "One",
    skipLoadJig: true,
    skipSave: true,
    base: { step3Tab: "play-settings", assessReview: getParam("assess_review") !== null },
  };
}

/**
 * Legacy behavior: entry/module/memory/edit/src/debug.rs:122-133 (PB-T070-cards-second-editor-url): called once per page, a
 * second module's URL in the same page is a crash (OnceCell::set).
 */
export function init(assetId: AssetId): void {
  unwrapOkJi(current === undefined ? { ok: true, value: undefined } : { ok: false, error: "debug settings are already set" });
  current = assetIdUuid(assetId) === NIL_UUID ? fixture() : NO_DEBUG;
}

export function settings(): DebugSettings {
  return unwrapJi(current);
}
