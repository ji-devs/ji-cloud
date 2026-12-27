// Test help for the design editors: a base like a Cover's, over a real history, with everything that was saved.
//
// Consumers: the tests of groups/design/edit.
import { fixtures, type AfterLink, type AssetId, type Audio, type CoverModuleData, type CoverNext, type ModuleAssist, type ThemeId } from "../../../../contract/index";
import { defaultDesignBaseContent } from "../../../../lib/module-body/design";
import { createMutable } from "../../../../lib/mutable";
import { createHistoryState } from "../../../shell/edit/history/state";
import { JIG_ID } from "../../../shell/edit/testing";
import { createBackgrounds } from "../../../systems/backgrounds/state";
import type { ImageTag } from "../../../systems/image-search/tag";
import { createStickerLinks } from "../../../systems/stickers/link/state";
import { createPlainStickers, createSticker, replaceAll, stickerToRaw, type Stickers } from "../../../systems/stickers/state";
import { createTextEditor } from "../../../systems/text/state";
import { createContinueNext } from "./kind/base/continue-next";

const MODULE_ID = "00000000-0000-4000-8000-0000000000a0";

export interface TestBaseOptions {
  readonly assetId?: AssetId;
  readonly tags?: readonly ImageTag[] | null;
  readonly audio?: Audio | null;
}

export function createTestBase({ assetId = JIG_ID, tags = null, audio = null }: TestBaseOptions = {}) {
  const content = defaultDesignBaseContent();
  const raw: CoverModuleData = {
    content: { editor_state: { step: "One", steps_completed: [] }, base: { ...content, theme: "Chalkboard" }, audio, play_settings: { next: "Auto" } },
  };
  const saves: CoverModuleData[] = [];
  const history = createHistoryState(raw, (value) => saves.push(structuredClone(value)), () => undefined);
  const themeId = createMutable<ThemeId>("Chalkboard");
  const backgrounds = createBackgrounds(content.backgrounds, themeId.signal, {
    onChange: (changed) =>
      history.pushModify(({ content }) => {
        if (content !== null) content.base.backgrounds = changed;
      }),
  });
  const textEditor = createTextEditor(themeId.signal, null, {});
  const stickers: Stickers = createPlainStickers(textEditor, {
    onChange: (list) =>
      history.pushModify(({ content }) => {
        if (content !== null) content.base.stickers = list.map(stickerToRaw);
      }),
  });
  replaceAll(stickers, content.stickers.map((sticker) => createSticker(stickers, sticker)));
  const base = {
    history,
    backgrounds,
    stickers,
    textEditor,
    audio: createMutable<Audio | null>(audio),
    instructions: createMutable<ModuleAssist>(content.instructions),
    playSettings: { next: createMutable<CoverNext>("Auto"), afterLink: createMutable<AfterLink>("Return") },
    links: createStickerLinks(assetId, MODULE_ID, { jig: fixtures.jigResponse }),
    continueNextFn: createContinueNext(),
    getAssetId: () => assetId,
    getBackgrounds: () => backgrounds,
    getTheme: () => themeId,
    setTheme: (theme: ThemeId): void => {
      themeId.set(theme);
      history.pushModify(({ content }) => {
        if (content !== null) content.base.theme = theme;
      });
    },
    getImageTagPriorities: () => tags,
  };
  return { base, saves, saved: () => saves.at(-1)?.content?.base };
}
