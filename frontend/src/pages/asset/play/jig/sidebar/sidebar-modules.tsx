// The modules of the JIG in the sidebar, with live thumbnails; a click opens one
// (frontend/apps/crates/entry/asset/play/src/jig/sidebar/dom/mod.rs:72-116). Consumers: sidebar.
// Cases: ../jig-player.test.tsx.
//
// Legacy behavior: a click only changes the open module. The timer and its indicator, the end popup, the pause and who
// handles back and forward stay (frontend/apps/crates/entry/asset/play/src/jig/sidebar/dom/mod.rs:96-98,
// PB-Q-asset-play-06).
// Legacy behavior: when the last module is skipped, no visible one is drawn as the last
// (frontend/apps/crates/entry/asset/play/src/jig/sidebar/dom/mod.rs:83,92-95, PB-Q-asset-play-49).
import type { JSX } from "@solidjs/web";
import type { LiteModule } from "../../../../../contract/index";
import { onCapture } from "../../../../../lib/listen";
import { MODULE_KIND_STR } from "../../../../../lib/module-kind";
import { emitted, routedMemo } from "../../../../../lib/routed";
import { ModuleThumbnail } from "../../../../../ui/module-thumbnail/module-thumbnail";
import { SidebarModule } from "../../../../../ui/sidebar-module/sidebar-module";
import { skipsIndex } from "../actions";
import type { JigPlayerState } from "../state";

export interface SidebarModulesProps {
  /** Read once. */
  player: JigPlayerState;
  /** Read once. */
  modules: readonly LiteModule[];
}

export function SidebarModules(props: SidebarModulesProps): JSX.Element {
  const { player, modules } = props;
  const item = (module: LiteModule, index: number): JSX.Element => {
    const isSkipped = routedMemo(() => {
      player.assessReviewVersion.signal();
      return skipsIndex(player, index);
    });
    return (
      <SidebarModule
        module={MODULE_KIND_STR[module.kind]}
        index={index}
        isLastModule={index === modules.length - 1}
        selected={player.activeModule.signal() === index}
        window={
          <ModuleThumbnail
            assetId={{ jigId: player.jigId }}
            module={module}
            fallback="Module"
            draftOrLive={player.draftOrLive}
            live={true}
            host={{ "data-slot": "window" }}
          />
        }
        host={{
          style: { display: emitted(isSkipped) === true ? "none" : undefined },
          ref: onCapture("click", () => player.activeModule.set(index)),
        }}
      />
    );
  };
  return (
    <span data-slot="modules">
      {modules.map(item)}
    </span>
  );
}
