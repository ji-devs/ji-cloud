// One row of the sidebar: the spot's window, its drag handle, menu, add button and the "delete" question
// (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/spot/dom.rs). Consumer: ../sidebar.tsx.
// Cases: spot.test.ts, asset-spots.test.ts.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { onCapture } from "../../../../../../lib/listen";
import type { Reorder } from "../../../../../../lib/reorder";
import { emitted, routedEffect, routedMemo, routedOnSettled } from "../../../../../../lib/routed";
import { ButtonIcon } from "../../../../../../ui/button-icon/button-icon";
import { ModalConfirm } from "../../../../../../ui/modal-confirm/modal-confirm";
import { OverlayHandle } from "../../../../../../ui/overlay/overlay-handle";
import { ReorderGrip } from "../../../../../../ui/reorder-grip/reorder-grip";
import { SidebarModule } from "../../../../../../ui/sidebar-module/sidebar-module";
import { setHighlight } from "../actions";
import { CourseMenu } from "../course/course-menu";
import { loadGame } from "../jig/actions";
import { JigMenu } from "../jig/menu/jig-menu";
import { PlaylistMenu } from "../playlist/playlist-menu";
import { ProblemTooltip } from "../problem-tooltip";
import { addEmptyModuleAfter, assignToEmptySpot, deleteSpot, onSpotClick } from "./actions";
import { EditSidebarModuleWindow } from "./edit-sidebar-module-window";
import { SpotThumbnail, type ThumbnailItem } from "./spot-thumbnail";
import { isSelected, movableIndex, spotKind, unitName, windowState, type SpotState } from "./state";
import { UnitTile } from "./unit-tile";

const STR_DELETE_TITLE = "Warning";
const STR_DELETE_ACTIVITY = "Are you sure you want to delete this activity?";
const STR_DELETE_ITEM = "Are you sure you want to remove this item?";
const STR_DELETE_CONFIRM = "Yes, delete";
const STR_DELETE_CANCEL = "Don't delete";
const STR_NEEDS_ATTENTION_1 = "This part of your ";
const STR_NEEDS_ATTENTION_2 = " needs attention. Add content or delete.";

export interface SidebarSpotProps {
  /** Read once: a changed row is a new state. */
  readonly state: SpotState;
  readonly reorder: Reorder;
}

export function SidebarSpot(props: SidebarSpotProps): JSX.Element {
  const { state, reorder } = props;
  const { sidebar, spot, index, confirmDelete } = state;
  const { editor } = sidebar;
  const { asset } = editor;
  const { item } = spot;
  const kind = spotKind(state);
  const row = reorder.row(
    () => movableIndex(state),
    () => item !== null && !sidebar.collapsed.get(),
  );
  let rowElement: HTMLElement | undefined;
  let windowElement: HTMLElement | undefined;
  routedOnSettled(() => (rowElement === undefined ? undefined : row.attach(rowElement)));
  routedOnSettled(() => {
    if (spot.game.get() === undefined) void loadGame(editor, spot);
  });

  const highlighted = routedMemo(() => {
    const highlight = sidebar.highlight.signal();
    return highlight?.kind === "Module" && highlight.index === index;
  });
  // Every route builds the thumbnail or the unit's tile again, so it loads its picture again; the open module has none.
  const thumbnailFor = routedMemo<{ readonly item: ThumbnailItem } | undefined>(() => {
    const route = editor.route.signal();
    if (item === null || "unit" in item) return undefined;
    return "module" in item && isSelected(state, route) ? undefined : { item };
  });
  // An incomplete cover of a course is scrolled into view, without a tooltip (spot/dom.rs:342-355).
  routedEffect(
    () => {
      const highlight = sidebar.highlight.signal();
      return highlight?.kind === "Unit" && highlight.index === index;
    },
    (isHighlighted) => {
      if (isHighlighted) windowElement?.scrollIntoView({ behavior: "smooth" });
    },
  );

  const menu = (): JSX.Element => {
    switch (asset.kind) {
      case "playlist":
        return <PlaylistMenu state={state} />;
      case "course":
        return <CourseMenu state={state} />;
      default:
        return <JigMenu state={state} />;
    }
  };

  return (
    <span data-slot={index === 0 ? "cover-module" : "modules"}>
      <Show when={confirmDelete.signal()}>
        {/* Not here in the sidebar, where parts of the page beside it would lie over it. */}
        <OverlayHandle>
          <ModalConfirm
            dangerous
            title={STR_DELETE_TITLE}
            content={asset.kind === "playlist" || asset.kind === "course" ? STR_DELETE_ITEM : STR_DELETE_ACTIVITY}
            cancelText={STR_DELETE_CANCEL}
            confirmText={STR_DELETE_CONFIRM}
            confirmIcon="core/menus/delete-white.svg"
            onCancel={() => confirmDelete.setNeq(false)}
            onConfirm={() => {
              confirmDelete.setNeq(false);
              deleteSpot(state);
            }}
          />
        </OverlayHandle>
      </Show>
      <SidebarModule
        host={{
          ref: (element) => { rowElement = element; },
          style: { display: "block" },
          // A row that a capture listener inside it replaced takes no click: the old one lost its listener with its
          // place, while Solid still walks the event's path. The add button does that, so the picker stays.
          onClick: (event) => {
            if (event.currentTarget.isConnected) onSpotClick(state);
          },
        }}
        assetType={asset.kind}
        module={kind}
        name={spot.game.signal() ?? unitName(state)}
        index={index}
        collapsed={sidebar.collapsed.signal()}
        selected={isSelected(state, editor.route.signal())}
        reorder={
          <Show when={index > 0 && item !== null}>
            <ReorderGrip row={row} slot="reorder" />
          </Show>
        }
        window={
          <>
            <EditSidebarModuleWindow
              host={{
                ref: (element) => { windowElement = element; },
                "data-slot": "window",
                "data-testid": index === 0 ? "jigEditor.coverSlot" : "jigEditor.spot",
              }}
              state={windowState(state, editor.route.signal())}
              incomplete={spot.isIncomplete.signal() && sidebar.highlight.signal() !== null}
              activeModuleKind={kind}
              coverOnly={index === 0}
              isPlaylist={asset.kind === "playlist"}
              isDropTarget={sidebar.dropTarget.signal() === spot}
              onDrop={(data) => assignToEmptySpot(state, data)}
              thumbnail={
                <Show when={emitted(thumbnailFor)} keyed>
                  {(shown) => <SpotThumbnail assetId={editor.assetId} item={shown.item} />}
                </Show>
              }
              unit={
                <Show when={item !== null && "unit" in item ? item.unit : undefined} keyed>
                  {(unit) => (
                    <Show when={editor.route.signal()} keyed>
                      {(_route) => <UnitTile unit={unit} index={index} />}
                    </Show>
                  )}
                </Show>
              }
            />
            <ProblemTooltip
              shown={emitted(highlighted) === true}
              text={STR_NEEDS_ATTENTION_1 + (asset.kind === "jig" ? "JIG" : asset.kind) + STR_NEEDS_ATTENTION_2}
              target={() => windowElement}
              marginX={75}
              onClose={() => setHighlight(sidebar, null)}
            />
          </>
        }
        menu={menu()}
        add={
          <Show when={state.showAdd}>
            <ButtonIcon icon="gears" host={{ "data-slot": "add", ref: onCapture("click", () => addEmptyModuleAfter(state)) }} />
          </Show>
        }
      />
    </span>
  );
}
