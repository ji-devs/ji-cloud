// The menu of a playlist's sidebar row (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/playlist/menu/{dom,state}.rs).
// Consumer: ../spot/sidebar-spot.tsx. Cases: asset-spots.test.ts.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { LiteModule } from "../../../../../../contract/index";
import { onCapture } from "../../../../../../lib/listen";
import { MenuKebab, type MenuKebabHandle } from "../../../../../../ui/menu-kebab/menu-kebab";
import { MenuLine } from "../../../../../../ui/menu-line/menu-line";
import { pushRoute, setRoutePlaylist } from "../../actions";
import { moveIndex } from "../spot/actions";
import type { SpotState } from "../spot/state";

export interface PlaylistMenuProps {
  /** Read once. */
  readonly state: SpotState;
}

export function PlaylistMenu(props: PlaylistMenuProps): JSX.Element {
  const { state } = props;
  const { item } = state.spot;
  const { editor, collapsed } = state.sidebar;
  let kebab: MenuKebabHandle | undefined;
  const editCover = (cover: LiteModule): void => {
    // The menu stays open.
    setRoutePlaylist(editor, { Cover: cover.id });
    collapsed.set(true);
    pushRoute({ Playlist: [editor.playlistId, { Cover: cover.id }] });
  };
  const move = (target: "Up" | "Down"): void => {
    kebab?.setVisible(false);
    moveIndex(state, target);
  };
  const askToDelete = (): void => {
    state.confirmDelete.setNeq(true);
    kebab?.setVisible(false);
  };
  const cover = item !== null && "cover" in item ? item.cover : undefined;
  return (
    <MenuKebab handle={(api) => { kebab = api; }} host={{ "data-slot": "menu", onClick: (event) => event.stopPropagation() }}>
      {/* Legacy behavior: a plain inline element is around the lines, without the width, the spacing and the "Advanced"
          section of a JIG's menu (entry/asset/edit/src/edit/sidebar/playlist/menu/dom.rs:20, PB-AUD-002). */}
      <span>
        <Show
          when={cover}
          keyed
          fallback={
            <>
              {/* Legacy behavior: both lines are there at the ends of the list too, and do nothing
                  (entry/asset/edit/src/edit/sidebar/playlist/menu/dom.rs:47-55, PB-Q-asset-edit-41). */}
              <Show when={item !== null}>
                <MenuLine icon="move-up" host={{ ref: onCapture("click", () => move("Up")) }} />
                <MenuLine icon="move-down" host={{ ref: onCapture("click", () => move("Down")) }} />
              </Show>
              <MenuLine icon="delete" host={{ ref: onCapture("click", askToDelete) }} />
            </>
          }
        >
          {(module) => <MenuLine icon="edit" host={{ ref: onCapture("click", () => editCover(module)) }} />}
        </Show>
      </span>
    </MenuKebab>
  );
}
