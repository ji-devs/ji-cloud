// The sidebar of the editor of a JIG, a playlist or a course (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/dom.rs).
//
// Owns: the rows and their reordering, the header, the publish window, the links of an Assess & Review JIG, and
// listening to the module editors' messages. Consumer: ../asset-edit.tsx. Cases: sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { dropZoneRef } from "../../../../../lib/drag";
import { useIframeListener } from "../../../../../lib/iframe";
import { onCapture } from "../../../../../lib/listen";
import { createReorder } from "../../../../../lib/reorder";
import { emitted, routedEffect, routedMemo, routedOnSettled } from "../../../../../lib/routed";
import { ButtonEmpty } from "../../../../../ui/button-empty/button-empty";
import { ImgUi } from "../../../../../ui/img-ui/img-ui";
import { MenuKebab } from "../../../../../ui/menu-kebab/menu-kebab";
import { MenuLine } from "../../../../../ui/menu-line/menu-line";
import { AssessReviewLinks } from "../assess-review/assess-review-links";
import type { AssetEditState } from "../state";
import { isLandingRoute, isPublishRoute, onPublishClick, setHighlight } from "./actions";
import { EditSidebar } from "./edit-sidebar";
import { EditSidebarPublish } from "./edit-sidebar-publish";
import { Header } from "./header/header";
import { onJigEditorMessage } from "./jig/actions";
import { ProblemTooltip } from "./problem-tooltip";
import { dropOnPanel, moveTo } from "./spot/actions";
import { SidebarSpot } from "./spot/sidebar-spot";
import { createSpotState, emptySpotFor, rebuildRows, type SpotState } from "./spot/state";
import { createSidebar } from "./state";

const STR_NO_CONTENT = { jig: "Your JIG has no content.", playlist: "Your playlist has no content.", course: "Your course has no content.", resource: "" };

export interface SidebarProps {
  /** Read once. */
  readonly editor: AssetEditState;
}

export function Sidebar(props: SidebarProps): JSX.Element {
  const { editor } = props;
  const { asset } = editor;
  const sidebar = createSidebar(editor);
  const { collapsed, highlight, loader } = sidebar;
  const reorder = createReorder((from, to) => {
    const spots = editor.spots.get();
    const spot = spots[from];
    if (spot !== undefined) moveTo(createSpotState(sidebar, spots, from, spot), to);
  });

  useIframeListener("jig-editor-sidebar", () => editor.moduleFrame, (message) => onJigEditorMessage(sidebar, message));
  routedOnSettled(() => reorder.listen());
  routedEffect(
    () => loader.isLoading() || collapsed.signal(),
    (disabled) => reorder.setDisabled(disabled),
  );
  // Every route, also the one already shown, opens or collapses the sidebar again.
  routedEffect(
    () => editor.route.signal(),
    (route) => collapsed.set(!isLandingRoute(route)),
  );
  // A request made while the sidebar is mounted opens it over the page; the count it finds at mount does not.
  let seenRequests = editor.sidebarRequests.get();
  routedEffect(
    () => editor.sidebarRequests.signal(),
    (requests) => {
      if (requests === seenRequests) return;
      seenRequests = requests;
      collapsed.setNeq(false);
    },
  );
  let seenPublishRequests = editor.publishRequests.get();
  routedEffect(
    () => editor.publishRequests.signal(),
    (requests) => {
      if (requests === seenPublishRequests) return;
      seenPublishRequests = requests;
      onPublishClick(sidebar);
    },
  );

  const rows = routedMemo<readonly SpotState[]>((previous) => rebuildRows(sidebar, previous, editor.spots.signal()));
  const isAssessReview = routedMemo(() => asset.kind === "jig" && asset.assessReview.signal() !== null);
  let publishElement: HTMLElement | undefined;
  // An activity can be dropped anywhere on the panel, not only on the empty window.
  const panelZone = dropZoneRef({
    onDragEnter: (dragged) => sidebar.dropTarget.set(emptySpotFor(editor.spots.get(), dragged === "Cover") ?? null),
    onDragLeave: () => sidebar.dropTarget.setNeq(null),
    onDrop: (data) => {
      sidebar.dropTarget.setNeq(null);
      dropOnPanel(sidebar, data);
    },
  });

  return (
    <EditSidebar
      host={{ "data-slot": "sidebar" }}
      panelRef={panelZone}
      assetType={asset.kind}
      collapsed={collapsed.signal()}
      isModulePage={isLandingRoute(editor.route.signal())}
      sideHead={
        <ButtonEmpty host={{ "data-slot": "side-head", ref: onCapture("click", () => collapsed.set(false)) }}>
          <ImgUi path="entry/jig/jiggling/yellow/face-small.png" host={{ style: { height: "60px" } }} />
        </ButtonEmpty>
      }
      header={<Header sidebar={sidebar} />}
      coverModule={<For each={emitted(rows)?.slice(0, 1)}>{(row) => <SidebarSpot state={row} reorder={reorder} />}</For>}
      modules={<For each={emitted(rows)?.slice(1)}>{(row) => <SidebarSpot state={row} reorder={reorder} />}</For>}
      publish={
        <>
          <Show when={emitted(isAssessReview) === true}>
            <AssessReviewLinks editor={editor} collapsed={collapsed.signal()} />
          </Show>
          <EditSidebarPublish
            host={{
              // The capture phase: before the menu inside opens.
              ref: [(element) => { publishElement = element; }, onCapture("click", () => onPublishClick(sidebar))],
              "data-slot": "publish",
              "data-testid": "jigEditor.publishLink",
            }}
            assetType={asset.kind}
            collapsed={collapsed.signal()}
            selected={isPublishRoute(editor.route.signal())}
            published={asset.publishedAt.signal() !== null}
            menu={
              <MenuKebab host={{ "data-slot": "menu" }}>
                <MenuLine icon="edit" />
              </MenuKebab>
            }
          />
          <ProblemTooltip
            shown={highlight.signal()?.kind === "Publish"}
            text={STR_NO_CONTENT[asset.kind]}
            target={() => publishElement}
            onClose={() => setHighlight(sidebar, null)}
          />
        </>
      }
    />
  );
}
