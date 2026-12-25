// The content step of the Talking Poster: its open tab, texts, images or the audio.
//
// Owns: entry/module/poster/edit/src/base/sidebar/step_2/state.rs.
// Consumers: ./step-2.tsx. Cases: state.test.ts, ../sidebar.test.tsx.
import { expectJi, panic } from "../../../../../../../lib/crash";
import { createMutable } from "../../../../../../../lib/mutable";
import type { MenuTabKind } from "../../../../../../../ui/tabs/state";
import { setAudio } from "../../../../../../groups/design/edit/kind/base/sidebar/step-2/actions";
import type { CoverPosterStep2, CoverPosterTab } from "../../../../../../groups/design/edit/kind/base/sidebar/step-2/step-2-cover-poster";
import type { SidebarState } from "../../../../../../groups/design/edit/kind/base/sidebar/state";
import { createAudioInput } from "../../../../../../systems/audio-input/state";
import { createImageSearch } from "../../../../../../systems/image-search/state";
import { addSprite } from "../../../../../../systems/stickers/actions";
import { settings as debugSettings } from "../../../debug";
import type { Base } from "../../state";

/** Tab::new. */
export function createTab(base: Base, kind: MenuTabKind): CoverPosterTab {
  switch (kind) {
    case "text":
      return { kind };
    case "image":
      return {
        kind,
        // Differs from cover: entry/module/cover/edit/src/base/sidebar/step_2/state.rs:51-54: the images for the poster's mode
        // come first.
        images: createImageSearch(
          { kind: "Sticker", tagsPriority: base.getImageTagPriorities(), keepAlive: true },
          { onSelect: (image) => addSprite(base.stickers, expectJi(image, "ImageSearchKind::Sticker should never call on_select with `None`")) },
        ),
      };
    case "audio":
      return {
        kind,
        audio: createAudioInput({ extAudio: base.audio.signal, onAdd: (audio) => setAudio(base, audio), onDelete: () => setAudio(base, null) }),
      };
    default:
      return panic("not implemented: unsupported tab kind!");
  }
}

/** Step2::new. */
export function createStep2(sidebar: SidebarState<Base>): CoverPosterStep2 {
  const tab = createMutable(createTab(sidebar.base, debugSettings().contentTab ?? "text"));
  return {
    sidebar,
    tab,
    createTab: (kind) => createTab(sidebar.base, kind),
    // Legacy behavior: entry/module/poster/edit/src/base/sidebar/step_2/state.rs:31-37 (PB-Q-poster-04): Continue on the images
    // leaves the step, past the audio.
    nextKind: () => (tab.get().kind === "text" ? "image" : undefined),
  };
}
