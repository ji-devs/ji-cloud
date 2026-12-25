// The sidebar's header: collapse, gallery and picker links, the asset's name, a JIG's settings and the preview
// (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/header/dom.rs). Consumer: ../sidebar.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { AssetType, Route } from "../../../../../../contract/index";
import { defaultAssetPlayerOptions, type AssetPlayerOptions } from "../../../../../../lib/asset";
import { panic } from "../../../../../../lib/crash";
import { onCapture } from "../../../../../../lib/listen";
import { goToUrl, routeToString } from "../../../../../../lib/routes";
import { ButtonRect } from "../../../../../../ui/button-rect/button-rect";
import { FaButton } from "../../../../../../ui/fa-button/fa-button";
import { ImgUi } from "../../../../../../ui/img-ui/img-ui";
import { InputWrapper } from "../../../../../../ui/input-wrapper/input-wrapper";
import { setRouteJig } from "../../actions";
import { isPickerRoute, updateDisplayName } from "../actions";
import { getPlayerOptions } from "../jig/actions";
import { JigSettings } from "../jig/settings/jig-settings";
import type { Sidebar } from "../state";
import { EditSidebarCloseButton } from "./edit-sidebar-close-button";
import { EditSidebarHeader } from "./edit-sidebar-header";
import { EditSidebarPreviewButton } from "./edit-sidebar-preview-button";

const STR_MY_1 = "My ";
const STR_MY_ASSETS_2 = "s";
const STR_NAME_PLACEHOLDER_2 = "’s name";
/** AssetType::display_name and sidebar_header, which are the same. */
const STR_ASSET_NAME: Readonly<Record<AssetType, string>> = { jig: "JIG", resource: "resource", playlist: "playlist", course: "course" };

function galleryRoute(assetType: AssetType): Route {
  switch (assetType) {
    case "jig":
      return { Asset: "JigGallery" };
    case "playlist":
      return { Asset: "PlaylistGallery" };
    case "resource":
      return panic("not implemented");
    case "course":
      return { Asset: "CourseGallery" };
  }
}

/** The preview plays the draft, a JIG with the settings as they are on this page. */
function previewOptions({ editor, settings }: Sidebar): AssetPlayerOptions {
  if (settings !== undefined) return { Jig: getPlayerOptions(settings.jig) };
  const options = defaultAssetPlayerOptions("Draft");
  return editor.asset.kind === "playlist" ? { Playlist: options } : { Course: options };
}

export interface HeaderProps {
  /** Read once. */
  readonly sidebar: Sidebar;
}

export function Header(props: HeaderProps): JSX.Element {
  const { sidebar } = props;
  const { editor, collapsed, settings } = sidebar;
  const { asset } = editor;
  const assetName = STR_ASSET_NAME[asset.kind];
  const attachTitle = (input: HTMLInputElement): void => onCapture("input", () => updateDisplayName(sidebar, input.value))(input);
  return (
    <EditSidebarHeader
      host={{ "data-slot": "header" }}
      hasSettings={settings !== undefined}
      collapsed={collapsed.signal()}
      isModulePage={isPickerRoute(editor.route.signal())}
      settings={
        <Show when={settings} keyed>
          {(jigSettings) => <JigSettings settings={jigSettings} />}
        </Show>
      }
      close={
        <EditSidebarCloseButton
          testId="jigEditor.sidebarToggle"
          host={{ "data-slot": "close", ref: onCapture("click", () => { collapsed.update((isCollapsed) => !isCollapsed); }) }}
        />
      }
      gallery={
        <ButtonRect
          kind="text"
          color="blue"
          testId="jigEditor.galleryLink"
          host={{ "data-slot": "gallery", ref: onCapture("click", () => goToUrl(routeToString(galleryRoute(asset.kind)))) }}
        >
          {STR_MY_1 + assetName + STR_MY_ASSETS_2}
        </ButtonRect>
      }
      modules={
        <Show when={asset.kind === "jig"}>
          <FaButton
            icon="fa-light fa-grid"
            host={{
              "data-slot": "modules",
              ref: onCapture("click", () => {
                setRouteJig(editor, "Landing");
                goToUrl(routeToString({ Asset: { Edit: { Jig: [editor.jigId, "Landing"] } } }));
              }),
            }}
          />
        </Show>
      }
      input={
        <InputWrapper
          host={{ "data-slot": "input" }}
          icon={<ImgUi path="core/inputs/pencil-blue-darker.svg" host={{ "data-slot": "icon" }} />}
        >
          <input
            ref={attachTitle}
            data-testid="jigEditor.title"
            placeholder={STR_MY_1 + assetName + STR_NAME_PLACEHOLDER_2}
            value={asset.displayName.signal()}
          />
        </InputWrapper>
      }
      preview={
        <EditSidebarPreviewButton
          assetDisplayName={assetName}
          host={{ "data-slot": "preview", ref: onCapture("click", () => editor.playJig.set(previewOptions(sidebar))) }}
        />
      }
    />
  );
}
