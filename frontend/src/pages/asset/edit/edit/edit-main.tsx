// What a route of the asset editor shows beside the sidebar
// (frontend/apps/crates/entry/asset/edit/src/edit/dom.rs:51-117). Consumer: asset-edit.tsx, once per route.
import type { JSX } from "@solidjs/web";
import type { AssetEditRoute, CourseEditRoute, JigEditRoute, ModuleId, PlaylistEditRoute, ResourceEditRoute } from "../../../../contract/index";
import { AiPanel } from "./ai-panel/ai-panel";
import { createAiPanel } from "./ai-panel/state";
import { createQuestionBank } from "./assess-review/question-bank";
import { QuestionBankPage } from "./assess-review/question-bank-page";
import { SettingsPage } from "./assess-review/settings-page";
import { UnitEditor } from "./course/unit-editor/unit-editor";
import { ModuleSelection } from "./jig/module-selection/module-selection";
import { ModuleIframe } from "./module-iframe/module-iframe";
import { PlaylistSelection } from "./playlist/playlist-selection/playlist-selection";
import { Publish } from "./publish/publish";
import type { AssetEditState } from "./state";

export interface EditMainProps {
  /** Both read once. */
  readonly editor: AssetEditState;
  readonly route: AssetEditRoute;
}

export function EditMain(props: EditMainProps): JSX.Element {
  const { editor, route } = props;
  const frame = (moduleId: ModuleId): JSX.Element => (
    <ModuleIframe
      assetId={editor.assetId}
      moduleId={moduleId}
      createLoader={editor.deps.createLoader}
      onFrame={(element) => {
        editor.moduleFrame = element;
      }}
    />
  );
  const jigPage = (page: JigEditRoute): JSX.Element => {
    switch (page) {
      case "Landing":
        return <ModuleSelection editor={editor} />;
      case "Publish":
        return <Publish editor={editor} />;
      case "AiCreator":
        return <AiPanel state={createAiPanel(editor)} />;
      case "QuestionBank":
        return <QuestionBankPage state={createQuestionBank(editor)} />;
      case "AssessReview":
        return <SettingsPage editor={editor} picker={editor.openThemePicker.replace(false)} />;
      default:
        return frame(page.Module);
    }
  };
  const resourcePage = (page: ResourceEditRoute): JSX.Element => (page === "Landing" ? <Publish editor={editor} /> : frame(page.Cover));
  const playlistPage = (page: PlaylistEditRoute): JSX.Element => {
    if (page === "Landing") return <PlaylistSelection editor={editor} />;
    return page === "Publish" ? <Publish editor={editor} /> : frame(page.Cover);
  };
  const coursePage = (page: CourseEditRoute): JSX.Element => {
    if (page === "Landing") return <UnitEditor editor={editor} unitId={null} />;
    if (page === "Publish") return <Publish editor={editor} />;
    return "Unit" in page ? <UnitEditor editor={editor} unitId={page.Unit} /> : frame(page.Cover);
  };
  if ("Jig" in route) return jigPage(route.Jig[1]);
  if ("Resource" in route) return resourcePage(route.Resource[1]);
  return "Playlist" in route ? playlistPage(route.Playlist[1]) : coursePage(route.Course[1]);
}
