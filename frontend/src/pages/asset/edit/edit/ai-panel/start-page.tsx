// The AI Creator from the home page and the studio, /asset/edit/ai-creator, and its debug page, /asset/edit/ai-creator/debug
// (render_start, frontend/apps/crates/entry/asset/edit/src/edit/ai_panel.rs:274-300): the editor of a JIG that does not exist
// yet, so that looking around does not use up a free JIG. Its sidebar is only a picture. The first answer creates the JIG and
// moves the chat to its editor. "Build it myself" and "Play and Learn Alef-Bet" create one too, and open its picker.
//
// Legacy behavior: on release only the ways to this page are hidden (ui/ai-creator); its address works
// (entry/asset/edit/src/router.rs:46-50, PB-Q-ai-creator-27).
// Consumer: ../../router.tsx. Cases: ai-panel.test.tsx.
import type { JSX } from "@solidjs/web";
import type { JigId } from "../../../../../contract/index";
import { EditPage } from "../edit-page";
import { Sidebar } from "../sidebar/sidebar";
import { createAssetEditState, createSpot } from "../state";
import { AiPanel } from "./ai-panel";
import { createStartPanel } from "./state";

const NO_JIG: JigId = "00000000-0000-0000-0000-000000000000";

/** `debug` is read once. */
export function StartPage(props: { readonly debug: boolean }): JSX.Element {
  const editor = createAssetEditState({ jigId: NO_JIG }, { Jig: [NO_JIG, "AiCreator"] });
  editor.spots.set([createSpot(null), createSpot(null)]);
  return (
    <EditPage
      sidebar={
        <div data-slot="sidebar" inert>
          <Sidebar editor={editor} />
        </div>
      }
      main={<AiPanel state={createStartPanel(editor, props.debug)} />}
    />
  );
}
