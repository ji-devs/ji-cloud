// The state of a Talking Poster while it is edited: its board, its audio and what comes after it.
//
// Owns: entry/module/poster/edit/src/base/state.rs.
// Consumers: ../state.ts, sidebar. Cases: state.test.ts.
//
// Differs from cover: entry/module/cover/edit/src/base/state.rs:60-67: a poster always has content here, because its mode
// is chosen first.
import type { AfterLink, AssetId, Audio, ModuleAssist, ModuleId, PosterNext, ThemeId } from "../../../../../contract/index";
import { unwrapJi } from "../../../../../lib/crash";
import { stickerLink } from "../../../../../lib/module-body/design";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import type { DesignExt } from "../../../../groups/design/edit/design-ext";
import { createContinueNext, type ContinueNext } from "../../../../groups/design/edit/kind/base/continue-next";
import type { BaseExt, BaseInitFromRawArgs } from "../../../../shell/edit/entry/strategy";
import type { HistoryState } from "../../../../shell/edit/history/state";
import { createBackgrounds, type Backgrounds } from "../../../../systems/backgrounds/state";
import { ImageTag } from "../../../../systems/image-search/tag";
import { addText, leaveCurrentText, setCurrentTextValue } from "../../../../systems/stickers/actions";
import { createStickerLinks, type StickerLinks } from "../../../../systems/stickers/link/state";
import { createPlainStickers, createSticker, replaceAll, stickerToRaw, type Stickers } from "../../../../systems/stickers/state";
import { createTextEditor, type TextEditor } from "../../../../systems/text/state";
import { posterBody, type Mode, type RawData, type Step } from "../../body";

export interface Base extends BaseExt<Step>, DesignExt {
  readonly history: HistoryState<RawData>;
  readonly step: Pick<Mutable<Step>, "get" | "signal">;
  readonly themeId: Mutable<ThemeId>;
  readonly instructions: Mutable<ModuleAssist>;
  readonly audio: Mutable<Audio | null>;
  readonly continueNextFn: ContinueNext;
  readonly backgrounds: Backgrounds;
  readonly stickers: Stickers;
  readonly textEditor: TextEditor;
  readonly playSettings: { readonly next: Mutable<PosterNext>; readonly afterLink: Mutable<AfterLink> };
  /** The links of a page that works as a menu; null outside a JIG. */
  readonly links: StickerLinks | null;
}

// Legacy behavior: entry/module/poster/edit/src/base/state.rs:196-206 (PB-Q-poster-05): two modes have an empty list, which
// searches like no list.
const IMAGE_TAG_PRIORITIES: Readonly<Record<Mode, readonly ImageTag[]>> = {
  Printables: [ImageTag.Printables],
  TalkingPictures: [],
  TeachAWord: [ImageTag.Boards],
  StoryTime: [ImageTag.Book, ImageTag.Stage],
  Map: [ImageTag.Map],
  Poster: [],
  HearASong: [ImageTag.Music],
};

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
      history.pushModify((raw) => {
        if (raw.content !== null) raw.content.base.backgrounds = changed;
      }),
  });

  const stickers: Stickers = createPlainStickers(textEditor, {
    onChange: (list) =>
      history.pushModify((raw) => {
        if (raw.content !== null) raw.content.base.stickers = list.map(stickerToRaw);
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
    continueNext: () => (["Two", "Three"].includes(step.get()) ? continueNextFn.run() : false),
    getAssetId: (): AssetId => assetId,
    getModuleId: (): ModuleId => moduleId,

    getBackgrounds: () => backgrounds,
    getTheme: () => themeId,
    setTheme: (theme) => {
      themeId.set(theme);
      history.pushModify((raw) => posterBody.setTheme(raw, theme));
    },
    getImageTagPriorities: () => {
      const mode = posterBody.mode(history.getCurrent());
      return mode === undefined ? null : IMAGE_TAG_PRIORITIES[mode];
    },
  };
}
