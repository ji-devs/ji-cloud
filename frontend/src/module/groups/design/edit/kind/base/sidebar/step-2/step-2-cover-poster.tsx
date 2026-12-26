// The content step's sidebar of Cover and Poster: tabs that add texts, images and the module's audio.
//
// Owns: entry/module/{cover,poster}/edit/src/base/sidebar/step_2/dom.rs.
// Consumers: the sidebar of those kinds. Cases: step-2.test.tsx.
import type { JSX } from "@solidjs/web";
import type { Mutable } from "../../../../../../../../lib/mutable";
import { AudioInput } from "../../../../../../../systems/audio-input/audio-input";
import type { AudioInputState } from "../../../../../../../systems/audio-input/state";
import { ImageSearch } from "../../../../../../../systems/image-search/image-search";
import { dropImageSearch, type ImageSearchState } from "../../../../../../../systems/image-search/state";
import type { TextEditor } from "../../../../../../../systems/text/state";
import { TextEditorControlsPanel } from "../../../../../../../systems/text/text-editor-controls/controls";
import type { ContinueNext } from "../../continue-next";
import type { SidebarState } from "../state";
import { StepTabs } from "../step-tabs";

export type CoverPosterTab =
  | { readonly kind: "text" }
  | { readonly kind: "image"; readonly images: ImageSearchState }
  | { readonly kind: "audio"; readonly audio: AudioInputState };

/** The tab that Continue opens; after the last one it goes on to the next step. */
const NEXT: Readonly<Record<CoverPosterTab["kind"], CoverPosterTab["kind"] | undefined>> = { text: "image", image: "audio", audio: undefined };

export interface CoverPosterStep2 {
  readonly sidebar: SidebarState<{ readonly textEditor: TextEditor; readonly continueNextFn: ContinueNext }>;
  readonly tab: Mutable<CoverPosterTab>;
  /** Tab::new. An image search is made with keepAlive; this file ends it. */
  createTab(kind: CoverPosterTab["kind"]): CoverPosterTab;
}

export interface Step2CoverPosterProps {
  /** Read once. */
  readonly state: CoverPosterStep2;
}

export function Step2CoverPoster(props: Step2CoverPosterProps): JSX.Element {
  const { state } = props;
  const { base, tabKind } = state.sidebar;
  const openTab = (kind: CoverPosterTab["kind"]): void => dropTab(state.tab.replace(state.createTab(kind)));
  base.continueNextFn.set(
    () => {
      const kind = NEXT[state.tab.get().kind];
      if (kind === undefined) return false;
      openTab(kind);
      return true;
    },
    () => dropTab(state.tab.get()),
  );
  return (
    <StepTabs tab={state.tab} tabKind={tabKind} kinds={["text", "image", "audio"]} sizeable={false} onOpenTab={openTab}>
      {(tab) => {
        if (tab.kind === "text") return <TextEditorControlsPanel editor={base.textEditor} />;
        return tab.kind === "image" ? <ImageSearch state={tab.images} /> : <AudioInput state={tab.audio} />;
      }}
    </StepTabs>
  );
}

function dropTab(tab: CoverPosterTab): void {
  if (tab.kind === "image") dropImageSearch(tab.images);
}
