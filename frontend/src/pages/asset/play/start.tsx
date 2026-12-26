// The start of the asset player's bundle (frontend/apps/crates/entry/asset/play/src/lib.rs).
//
// Consumers: entries/asset/play. Cases: the browser cases of the asset player.
import { render } from "@solidjs/web";
import { blockContextMenuGlobally } from "../../../lib/block-context-menu";
import { unwrapJi } from "../../../lib/crash";
import { useFirebaseScreenshots } from "../../../lib/firebase-sdk";
import { init } from "../../../lib/init";
import { CrashBoundary } from "../../../ui/crash-boundary";
import { loadFontAwesome } from "../../../ui/fa-icon/fa-icon";
import { AssetPlayRouter } from "./router";

/** Renders the page once the user is known. */
export async function startAssetPlay(): Promise<void> {
  loadFontAwesome();
  useFirebaseScreenshots();
  await init();
  render(
    () => (
      <CrashBoundary>
        <AssetPlayRouter />
      </CrashBoundary>
    ),
    unwrapJi(document.getElementById("root")),
  );
  blockContextMenuGlobally({ selectText: true });
}
