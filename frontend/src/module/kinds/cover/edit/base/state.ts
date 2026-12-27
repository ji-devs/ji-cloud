// The state of a Cover while it is edited: its stickers, its background, its audio, its instructions and what comes after it.
//
// Owns: entry/module/cover/edit/src/base/state.rs.
// Consumers: ../state.ts, sidebar. Cases: state.test.ts.
import type { AfterLink, Audio, CoverNext, ModuleAssist, ThemeId } from "../../../../../contract/index";
import { unwrapJi } from "../../../../../lib/crash";
import { stickerLink } from "../../../../../lib/module-body/design";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import type { DesignExt } from "../../../../groups/design/edit/design-ext";
import { createContinueNext, type ContinueNext } from "../../../../groups/design/edit/kind/base/continue-next";
import type { BaseExt, BaseInitFromRawArgs } from "../../../../shell/edit/entry/strategy";
import type { HistoryState } from "../../../../shell/edit/history/state";
import { createBackgrounds, type Backgrounds } from "../../../../systems/backgrounds/state";
import { addText, leaveCurrentText, setCurrentTextValue } from "../../../../systems/stickers/actions";
import { createStickerLinks, type StickerLinks } from "../../../../systems/stickers/link/state";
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
  readonly playSettings: { readonly next: Mutable<CoverNext>; readonly afterLink: Mutable<AfterLink> };
  /** The links of a page that works as a menu; null outside a JIG. */
  readonly links: StickerLinks | null;
}

/** Base::new. */
export function createBase(args: BaseInitFromRawArgs<RawData, Step>): Base {
  const { history, step, themeId, assetId, moduleId } = args;
  const content = unwrapJi(args.raw.content);

  const textEditor = createTextEditor(themeId.signal, null, {
    onNewText: (value) => addText(stickers, value),
    onChange: (value) => setCurrentTextValue(stickers, value),
    onBlur: () => leaveCurrentText(stickers),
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

  const links = createStickerLinks(assetId, moduleId, args.asset);
  // The JIG may have changed since the editor loaded it, and undo comes through here too.
  if (content.base.stickers.some((sticker) => stickerLink(sticker) !== undefined)) links?.refresh();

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
    playSettings: { next: createMutable(content.play_settings.next), afterLink: createMutable(content.play_settings.after_link ?? "Return") },
    links,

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
