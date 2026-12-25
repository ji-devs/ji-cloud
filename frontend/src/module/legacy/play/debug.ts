// The debug route of the Legacy player: any slide of any game of the legacy host, without a saved module.
//
// Owns: entry/module/legacy/play/src/debug.rs. External contract: the URL
// /module/legacy/play/jig/debug?game_id=<game>&slide_index=<index>[&example=true], which the browser tests open.
// Legacy behavior: entry/module/legacy/play/src/debug.rs:79 (PB-Q-legacy-27): without game_id the slide of an empty game id
// is asked for, which is a crash.
// Consumers: index.ts. Cases: debug.test.ts.
import type { AssetId, LegacyModuleData, Result } from "../../../contract/index";
import { assetIdUuid } from "../../../lib/asset-id";
import { index, unwrapJi, unwrapOkJi } from "../../../lib/crash";
import { defaultLegacyModuleData } from "../../../lib/module-body/legacy";
import { legacyCdnUrl } from "../../../lib/path";
import { getParam, getParamIndex } from "../../../lib/routes";
import { readField, readList, readString, type Read } from "../../shell/play/raw-data";
import { tryDecode } from "../../../contract/index";
import { fetchJson } from "./base/fetch-json";

export interface DebugSettings {
  readonly data?: LegacyModuleData;
  readonly skipLoadJig: boolean;
}

const NIL_UUID = "00000000-0000-0000-0000-000000000000";
/** The two forms of a URL on the nil asset. */
const DEBUG_PATH = new RegExp(`/module/legacy/play/[a-z]+/(debug|${NIL_UUID})(/|$)`);

/** The slides' files, from the game's own index. */
const slidePaths: Read<string[]> = (value) =>
  readField(value, "data", (data) =>
    readField(data, "structure", (structure) => readField(structure, "slides", readList((slide) => readField(slide, "filePath", readString)))),
  );

let gameFile: Result<unknown, unknown> | undefined;
let current: DebugSettings | undefined;

/**
 * Loads the game's index for a debug URL that names a game, after the common start: nothing shows until it is here.
 * A file that is not there is a crash of init and not of this.
 */
export async function loadDebugGame(): Promise<void> {
  if (!DEBUG_PATH.test(window.location.pathname)) return;
  const gameId = getParam("game_id");
  if (gameId !== null) gameFile = await fetchJson(legacyCdnUrl(`${gameId}/json/game.json`));
}

function debugData(): LegacyModuleData {
  const gameId = getParam("game_id");
  if (gameId === null) return defaultLegacyModuleData();
  const paths = unwrapOkJi(tryDecode({ decode: slidePaths }, unwrapOkJi(unwrapJi(gameFile)), "0.6.5"));
  return { game_id: gameId, slide_id: index(paths, getParamIndex("slide_index") ?? 0).replace(/^\/+|\/+$/g, "") };
}

/**
 * Legacy behavior: entry/module/legacy/play/src/debug.rs:82-84 (PB-T105-debug-second-url): called once per page; a second
 * player URL in the same page is a crash (OnceCell::set). The running player stays.
 */
export function init(assetId: AssetId): void {
  const settings: DebugSettings = assetIdUuid(assetId) === NIL_UUID ? { data: debugData(), skipLoadJig: true } : { skipLoadJig: false };
  unwrapOkJi(current === undefined ? { ok: true, value: undefined } : { ok: false, error: "debug settings are already set" });
  current = settings;
}

export function settings(): DebugSettings {
  return unwrapJi(current);
}
