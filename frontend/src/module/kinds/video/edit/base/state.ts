// The state of a Video module while it is edited: its stickers, which of them is the video, and its instructions.
//
// Owns: entry/module/video/edit/src/base/state.rs. The stickers and the embed they hold are
// groups/design/edit/kind/base/stickers-embed-video.ts.
// Differs from embed: the image searches put the tag of the mode first (entry/module/video/edit/src/base/state.rs:249-257).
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
import { ImageTag } from "../../../../systems/image-search/tag";
import { addText, setCurrentTextValue, stopCurrentTextEditing } from "../../../../systems/stickers/actions";
import { stickerToRaw, type EmbedSticker, type Stickers } from "../../../../systems/stickers/state";
import { createTextEditor, type TextEditor } from "../../../../systems/text/state";
import { videoBody, type Mode, type RawData, type Step } from "../../body";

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

const IMAGE_TAG_PRIORITIES: Readonly<Record<Mode, readonly ImageTag[]>> = {
  Introduction: [ImageTag.Video],
  Story: [ImageTag.Book],
  Song: [ImageTag.Music],
  Howto: [ImageTag.Boards],
};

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

    // Legacy behavior: entry/module/video/edit/src/base/state.rs:203-208 (PB-Q-video-11): only the settings need an embed;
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
      history.pushModify((raw) => videoBody.setTheme(raw, theme));
    },
    getImageTagPriorities: () => {
      const mode = videoBody.mode(history.getCurrent());
      return mode === undefined ? null : IMAGE_TAG_PRIORITIES[mode];
    },
  };
}
