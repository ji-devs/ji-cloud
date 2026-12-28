// The modules of the JIG in the sidebar, with live thumbnails; a click opens one
// (frontend/apps/crates/entry/asset/play/src/jig/sidebar/dom/mod.rs:72-116). Consumers: sidebar.
// Cases: ../jig-player.test.tsx.
import type { JSX } from "@solidjs/web";
import { createSignal } from "solid-js";
import type { LiteModule } from "../../../../../contract/index";
import { onCapture } from "../../../../../lib/listen";
import { isWheel, wheelGame } from "../../../../../lib/module-body/wheel-game";
import { MODULE_KIND_STR } from "../../../../../lib/module-kind";
import { emitted, routedMemo, routedOnSettled } from "../../../../../lib/routed";
import { ModuleThumbnail } from "../../../../../ui/module-thumbnail/module-thumbnail";
import { SidebarModule } from "../../../../../ui/sidebar-module/sidebar-module";
import { jumpToIndex, playsBetween, skipsIndex } from "../actions";
import type { JigPlayerState } from "../state";

export interface SidebarModulesProps {
  /** Read once. */
  player: JigPlayerState;
  /** Read once. */
  modules: readonly LiteModule[];
}

/** Which game a wheel is; undefined when it cannot be read. */
async function loadGame({ env, draftOrLive }: JigPlayerState, { id }: LiteModule): Promise<string | undefined> {
  const answer = await env.api.noAuth(draftOrLive === "live" ? "module.GetLive" : "module.GetDraft", { asset_type: "jig", module_id: id });
  return answer.ok ? wheelGame(answer.value.module.body) : undefined;
}

export function SidebarModules(props: SidebarModulesProps): JSX.Element {
  const { player, modules } = props;
  const item = (module: LiteModule, index: number): JSX.Element => {
    const isSkipped = routedMemo(() => {
      player.assessReviewVersion.signal();
      return skipsIndex(player, index);
    });
    const isLast = routedMemo(() => {
      player.assessReviewVersion.signal();
      return !playsBetween(player, index + 1, modules.length);
    });
    const [game, setGame] = createSignal<string | undefined>(undefined);
    routedOnSettled(() => {
      if (isWheel(module.kind)) void loadGame(player, module).then(setGame);
    });
    return (
      <SidebarModule
        name={game()}
        module={MODULE_KIND_STR[module.kind]}
        index={index}
        isLastModule={emitted(isLast) === true}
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
          ref: onCapture("click", () => jumpToIndex(player, index)),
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
