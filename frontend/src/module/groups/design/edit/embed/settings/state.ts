// The settings of the embed on the board (components/src/module/_groups/design/edit/embed/settings/state.rs).
//
// The edits are actions.ts, the view settings.tsx. Consumers: step 3 of module/kinds/{video,embed}.
// Cases: settings.test.tsx.
import type { Mutable } from "../../../../../../lib/mutable";
import type { EmbedSticker } from "../../../../../systems/stickers/embed/state";
import type { Sticker, Stickers } from "../../../../../systems/stickers/state";

export interface EmbedSettingsState<T = Sticker> {
  readonly stickers: Stickers<T>;
  readonly embed: Pick<Mutable<EmbedSticker | null>, "get" | "signal">;
  /** What the settings call it: the Embed activity takes more than videos. */
  readonly noun: "video" | "content";
}

/** EmbedSettings::new. */
export function createEmbedSettings<T>(stickers: Stickers<T>, embed: EmbedSettingsState["embed"], noun: EmbedSettingsState["noun"]): EmbedSettingsState<T> {
  return { stickers, embed, noun };
}
