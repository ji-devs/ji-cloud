// The state of a Resource Cover while it is edited: its theme, its backgrounds and its stickers.
//
// Owns: entry/module/resource-cover/edit/src/base/state.rs.
// Consumers: ../state.ts, main and sidebar. Cases: state.test.ts.
import type { AssetId, ModuleId, ThemeId } from "../../../../../contract/index";
import { unwrapJi } from "../../../../../lib/crash";
import type { Mutable } from "../../../../../lib/mutable";
import type { DesignExt } from "../../../../groups/design/edit/design-ext";
import type { BaseExt, BaseInitFromRawArgs } from "../../../../shell/edit/entry/strategy";
import type { HistoryState } from "../../../../shell/edit/history/state";
import { createBackgrounds, type Backgrounds } from "../../../../systems/backgrounds/state";
import { addText, setCurrentTextValue, stopCurrentTextEditing } from "../../../../systems/stickers/actions";
import { createPlainStickers, createSticker, replaceAll, stickerToRaw, type Stickers } from "../../../../systems/stickers/state";
import { createTextEditor, type TextEditor } from "../../../../systems/text/state";
import { resourceCoverBody, type RawData, type Step } from "../../body";

export interface Base extends BaseExt<Step>, DesignExt {
  readonly history: HistoryState<RawData>;
  readonly step: Pick<Mutable<Step>, "get" | "signal">;
  readonly themeId: Mutable<ThemeId>;
  readonly backgrounds: Backgrounds;
  readonly stickers: Stickers;
  readonly textEditor: TextEditor;
}

/** Base::new. */
export function createBase({ raw, history, step, themeId, assetId, moduleId }: BaseInitFromRawArgs<RawData, Step>): Base {
  // Legacy behavior: entry/module/resource-cover/edit/src/base/state.rs:50 (PB-C5-resource-cover-without-content): a stored
  // cover without content crashes the editor. Cover makes its content here.
  const { base: content } = unwrapJi(raw.content);

  const textEditor = createTextEditor(themeId.signal, null, {
    onNewText: (value) => addText(stickers, value),
    onChange: (value) => setCurrentTextValue(stickers, value),
    onBlur: () => stopCurrentTextEditing(stickers),
  });

  const backgrounds = createBackgrounds(content.backgrounds, themeId.signal, {
    onChange: (changed) => modifyBase(history, (base) => void (base.backgrounds = changed)),
  });

  const stickers: Stickers = createPlainStickers(textEditor, {
    onChange: (list) => modifyBase(history, (base) => void (base.stickers = list.map(stickerToRaw))),
  });
  replaceAll(stickers, content.stickers.map((sticker) => createSticker(stickers, sticker)));

  return {
    history,
    step,
    themeId,
    backgrounds,
    stickers,
    textEditor,

    allowedStepChange: () => true,
    canContinueNext: () => true,
    // Differs from cover: entry/module/resource-cover/edit/src/base/state.rs:147-152: Continue never goes through the tabs
    // of a step, it always opens the next step.
    continueNext: () => false,
    getAssetId: (): AssetId => assetId,
    getModuleId: (): ModuleId => moduleId,

    getBackgrounds: () => backgrounds,
    getTheme: () => themeId,
    setTheme: (theme) => {
      themeId.set(theme);
      history.pushModify((data) => resourceCoverBody.setTheme(data, theme));
    },
    getImageTagPriorities: () => null,
  };
}

type BaseContent = NonNullable<RawData["content"]>["base"];

/** Changes the module's board, as a step of the history that is also saved. */
function modifyBase(history: HistoryState<RawData>, modify: (base: BaseContent) => void): void {
  history.pushModify(({ content }) => {
    if (content !== null) modify(content.base);
  });
}
