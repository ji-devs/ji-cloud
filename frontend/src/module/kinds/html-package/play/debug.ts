// The debug fixture of the player: an activity without a package on the nil asset, without any request for a JIG.
//
// Its URL is /module/html-package/play/jig/00000000-0000-0000-0000-000000000000/<module id>. ?package=<id> plays that
// package. Consumers: index.ts.
import type { AssetId } from "../../../../contract/index";
import { assetIdUuid } from "../../../../lib/asset-id";
import { getParam } from "../../../../lib/routes";
import { htmlPackageBody, type RawData } from "../body";

const NIL_UUID = "00000000-0000-0000-0000-000000000000";
const PACKAGE_PARAM = "package";

export interface DebugSettings {
  readonly data?: RawData;
  readonly skipLoadJig: boolean;
}

export function debugSettings(assetId: AssetId): DebugSettings {
  if (assetIdUuid(assetId) !== NIL_UUID) return { skipLoadJig: false };
  const data = htmlPackageBody.newWithModeAndTheme(null, "Chalkboard");
  const id = getParam(PACKAGE_PARAM);
  if (data.content !== null && id !== null) data.content.package = { id, name: id };
  return { data, skipLoadJig: true };
}
