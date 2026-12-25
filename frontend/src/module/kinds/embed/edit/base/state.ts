// The state of an Embed module while it is edited: its stickers, which of them is the embed, and its instructions.
//
// Owns: entry/module/embed/edit/src/base/state.rs. The stickers and the embed they hold are
// groups/design/edit/kind/base/stickers-embed-video.ts.
// Differs from video: the image searches put no tag first (entry/module/embed/edit/src/base/state.rs:250-252).
// Consumers: ../state.ts, sidebar/step-2. Cases: ../state.test.ts.
import type { ModuleAssist, ThemeId } from "../../../../../contract/index";
import { unwrapJi } from "../../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import type { DesignExt } from "../../../../groups/design/edit/design-ext";
import { createContinueNext, type ContinueNext } from "../../../../groups/design/edit/kind/base/continue-next";
import { createStickersWithEmbed } from "../../../../groups/design/edit/kind/base/stickers-embed-video";
import type { BaseExt, BaseInitFromRawArgs } from "../../../../shell/edit/entry/strategy";
import type { HistoryState } from "../../../../shell/edit/history/state";
import { createBackgrounds, type Backgrounds } from "../../../../systems/backgrounds/state";
import { addText, setCurrentTextValue, stopCurrentTextEditing } from "../../../../systems/stickers/actions";
import { stickerToRaw, type EmbedSticker, type Stickers } from "../../../../systems/stickers/state";
import { createTextEditor, type TextEditor } from "../../../../systems/text/state";
import { embedBody, type RawData, type Step } from "../../body";

export interface Base extends BaseExt<Step>, DesignExt {
  readonly history: HistoryState<RawData>;
  readonly step: Pick<Mutable<Step>, "get" | "signal">;
  readonly themeId: Mutable<ThemeId>;
  readonly instructions: Mutable<ModuleAssist>;
  /** can_continue_next: each step's sidebar sets it. */
  readonly canContinue: Mutable<boolean>;
  readonly continueNextFn: ContinueNext;
  readonly backgrounds: Backgrounds;
  readonly stickers: Stickers;
  readonly textEditor: TextEditor;
  /** The embed in the list of stickers. */
  readonly embed: Mutable<EmbedSticker | null>;
}

/** Base::new. */
export function createBase({ history, step, themeId, assetId, moduleId, raw }: BaseInitFromRawArgs<RawData, Step>): Base {
  const content = unwrapJi(raw.content).base;
  const modifyBase = (modify: (base: NonNullable<RawData["content"]>["base"]) => void): void =>
    history.pushModify(({ content }) => {
      if (content !== null) modify(content.base);
    });

  const textEditor = createTextEditor(themeId.signal, null, {
    onNewText: (value) => addText(stickers, value),
    onChange: (value) => setCurrentTextValue(stickers, value),
    onBlur: () => stopCurrentTextEditing(stickers),
  });
  const backgrounds = createBackgrounds(content.backgrounds, themeId.signal, {
    onChange: (changed) => modifyBase((base) => void (base.backgrounds = changed)),
  });
  const { stickers, embed } = createStickersWithEmbed(
    textEditor,
    { onChange: (list) => modifyBase((base) => void (base.stickers = list.map(stickerToRaw))) },
    content.stickers,
  );
  const canContinue = createMutable(false);
  const continueNextFn = createContinueNext();

  return {
    history,
    step,
    themeId,
    instructions: createMutable(content.instructions),
    canContinue,
    continueNextFn,
    backgrounds,
    stickers,
    textEditor,
    embed,

    // Legacy behavior: entry/module/embed/edit/src/base/state.rs:204-209 (PB-Q-embed-11): only the settings need an embed;
    // the preview opens without one.
    allowedStepChange: (_from, to) => to !== "Three" || embed.get() !== null,
    canContinueNext: () => canContinue.signal(),
    continueNext: () => (step.get() === "Two" || step.get() === "Three" ? continueNextFn.run() : false),
    getAssetId: () => assetId,
    getModuleId: () => moduleId,

    getBackgrounds: () => backgrounds,
    getTheme: () => themeId,
    setTheme: (theme) => {
      themeId.set(theme);
      history.pushModify((raw) => embedBody.setTheme(raw, theme));
    },
    getImageTagPriorities: () => null,
  };
}
