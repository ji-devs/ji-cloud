// The content step of the Cover editor: its open tab, the texts, the images or the audio.
//
// Owns: entry/module/cover/edit/src/base/sidebar/step_2/state.rs.
// Consumers: ../sidebar.tsx. Cases: state.test.ts, ../sidebar.test.tsx.
import { expectJi, panic } from "../../../../../../../lib/crash";
import { createMutable } from "../../../../../../../lib/mutable";
import type { MenuTabKind } from "../../../../../../../ui/tabs/state";
import type { SidebarState } from "../../../../../../groups/design/edit/kind/base/sidebar/state";
import { setAudio } from "../../../../../../groups/design/edit/kind/base/sidebar/step-2/actions";
import type { CoverPosterStep2, CoverPosterTab } from "../../../../../../groups/design/edit/kind/base/sidebar/step-2/step-2-cover-poster";
import { createAudioInput } from "../../../../../../systems/audio-input/state";
import { createImageSearch } from "../../../../../../systems/image-search/state";
import { addSprite } from "../../../../../../systems/stickers/actions";
import { settings as debugSettings } from "../../../debug";
import type { Base } from "../../state";

/** Differs from poster: cover/edit/src/base/sidebar/step_2/state.rs:32-38 (PB-Q-poster-04): Continue also opens the Audio tab. */
const NEXT: Readonly<Record<CoverPosterTab["kind"], CoverPosterTab["kind"] | undefined>> = { text: "image", image: "audio", audio: undefined };

/** Step2::new. */
export function createStep2(sidebar: SidebarState<Base>): CoverPosterStep2 {
  const { base } = sidebar;
  const tab = createMutable(createTab(base, debugSettings().contentTab ?? "text"));
  return { sidebar, tab, createTab: (kind) => createTab(base, kind), nextKind: () => NEXT[tab.get().kind] };
}

/** Tab::new. */
export function createTab(base: Base, kind: MenuTabKind): CoverPosterTab {
  switch (kind) {
    case "text":
      return { kind };
    case "image":
      return {
        kind,
        images: createImageSearch(
          { kind: "Sticker", keepAlive: true },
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
