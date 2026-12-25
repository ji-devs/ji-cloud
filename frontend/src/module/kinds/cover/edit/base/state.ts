// The state of a Cover while it is edited: its stickers, its background, its audio, its instructions and what comes after it.
//
// Owns: entry/module/cover/edit/src/base/state.rs.
// Consumers: ../state.ts, sidebar. Cases: state.test.ts.
import type { Audio, CoverNext, ModuleAssist, ThemeId } from "../../../../../contract/index";
import { unwrapJi } from "../../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import type { DesignExt } from "../../../../groups/design/edit/design-ext";
import { createContinueNext, type ContinueNext } from "../../../../groups/design/edit/kind/base/continue-next";
import { assetTheme } from "../../../../shell/edit/entry/choose/state";
import type { BaseExt, BaseInitFromRawArgs } from "../../../../shell/edit/entry/strategy";
import type { HistoryState } from "../../../../shell/edit/history/state";
import { createBackgrounds, type Backgrounds } from "../../../../systems/backgrounds/state";
import { addText, setCurrentTextValue, stopCurrentTextEditing } from "../../../../systems/stickers/actions";
import { createPlainStickers, createSticker, replaceAll, stickerToRaw, type Sticker, type Stickers } from "../../../../systems/stickers/state";
import { createTextEditor, type TextEditor } from "../../../../systems/text/state";
import { coverBody, type RawData, type Step } from "../../body";

export interface Base extends BaseExt<Step>, DesignExt {
  readonly history: HistoryState<RawData>;
  readonly step: Pick<Mutable<Step>, "get" | "signal">;
  readonly themeId: Mutable<ThemeId>;
  readonly instructions: Mutable<ModuleAssist>;
  readonly audio: Mutable<Audio | null>;
  readonly continueNextFn: ContinueNext;
  readonly backgrounds: Backgrounds;
  readonly stickers: Stickers<Sticker>;
  readonly textEditor: TextEditor;
  readonly playSettings: { readonly next: Mutable<CoverNext> };
}

/** Base::new. */
export function createBase(args: BaseInitFromRawArgs<RawData, Step>): Base {
  const { history, step, themeId, assetId, moduleId, asset } = args;
  let raw = args.raw;
  if (raw.content === null) {
    // Legacy behavior: edit/src/base/state.rs:60-67 (PB-Q-cover-04): a new cover has no mode to choose, so opening it
    // makes its content and saves it, and the author can undo that.
    raw = coverBody.newWithModeAndTheme(null, assetTheme(asset));
    const { content } = raw;
    history.pushModify((current) => {
      current.content = content;
    });
    themeId.set(assetTheme(asset));
  }
  const content = unwrapJi(raw.content);

  const textEditor = createTextEditor(themeId.signal, null, {
    onNewText: (value) => addText(stickers, value),
    onChange: (value) => setCurrentTextValue(stickers, value),
    onBlur: () => stopCurrentTextEditing(stickers),
  });

  const backgrounds = createBackgrounds(content.base.backgrounds, themeId.signal, {
    onChange: (changed) =>
      history.pushModify(({ content }) => {
        if (content !== null) content.base.backgrounds = changed;
      }),
  });

  const stickers: Stickers<Sticker> = createPlainStickers(textEditor, {
    onChange: (list) =>
      history.pushModify(({ content }) => {
        if (content !== null) content.base.stickers = list.map(stickerToRaw);
      }),
  });
  replaceAll(stickers, content.base.stickers.map((sticker) => createSticker(stickers, sticker)));

  const continueNextFn = createContinueNext();
  return {
    history,
    step,
    themeId,
    instructions: createMutable(content.base.instructions),
    audio: createMutable(content.audio),
    continueNextFn,
    backgrounds,
    stickers,
    textEditor,
    playSettings: { next: createMutable(content.play_settings.next) },

    allowedStepChange: () => true,
    canContinueNext: () => true,
    continueNext: () => (step.get() === "Two" || step.get() === "Three" ? continueNextFn.run() : false),
    getAssetId: () => assetId,
    getModuleId: () => moduleId,

    getBackgrounds: () => backgrounds,
    getTheme: () => themeId,
    setTheme: (theme) => {
      themeId.set(theme);
      history.pushModify((current) => coverBody.setTheme(current, theme));
    },
    getImageTagPriorities: () => null,
  };
}
