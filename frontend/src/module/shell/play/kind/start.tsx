// Starts the bundle of a module player.
//
// Owns: main_js of every entry/module/<kind>/play/src/lib.rs, and the `iframe_audio` feature those crates have.
// Consumers: module/kinds/<kind>/play/index.ts. Cases: router.test.tsx.
import { render } from "@solidjs/web";
import { enableIframeAudio } from "../../../../lib/audio";
import { blockContextMenuGlobally } from "../../../../lib/block-context-menu";
import { unwrapSome } from "../../../../lib/crash";
import { init } from "../../../../lib/init";
import { CrashBoundary } from "../../../../ui/crash-boundary";
import { loadFontAwesome } from "../../../../ui/fa-icon/fa-icon";
import { applyThemeRootVars } from "../../../../ui/styles/theme-vars";
import type { PlayBase, PlayKind } from "../entry/state";
import { PlayRouter } from "./router";

/** `prepare` is what a kind loads after the common start and before anything shows (Legacy's debug route). */
export async function startPlayer<RawData, Mode, Step, Base extends PlayBase>(kind: PlayKind<RawData, Mode, Step, Base>, prepare?: () => Promise<void>): Promise<void> {
  loadFontAwesome();
  applyThemeRootVars();
  enableIframeAudio();
  await init();
  if (prepare !== undefined) await prepare();
  render(
    () => (
      <CrashBoundary>
        <PlayRouter kind={kind} />
      </CrashBoundary>
    ),
    unwrapSome(document.getElementById("root")),
  );
  blockContextMenuGlobally({ selectText: false });
}
