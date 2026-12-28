// The Find the Answer player's view: the backgrounds, the stickers, and over them the areas of the question.
//
// Owns: entry/module/find-answer/play/src/base/dom.rs. Consumers: ../index.ts (the kind's View).
// Cases: base.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, untrack } from "solid-js";
import type { GroupsDesignSticker } from "../../../../../contract/index";
import { BackgroundsRaw } from "../../../../systems/backgrounds/backgrounds";
import { PLAYER_EMBED_TAGS } from "../../../../systems/stickers/embed/tags";
import { withCurrentTags } from "../../../../systems/stickers/legacy-tags";
import { StickerRaw } from "../../../../systems/stickers/stickers-raw";
import { StickerTextRaw } from "../../../../systems/stickers/text/text-raw";
import styles from "./base.module.css";
import { Game } from "./game/game";
import { createGame } from "./game/state";
import type { Base } from "./state";

export function FindAnswerView(props: { readonly base: Base }): JSX.Element {
  const base = untrack(() => props.base);
  return (
    <span class={styles["contents"]} data-slot="main">
      <BackgroundsRaw backgrounds={base.backgrounds} themeId={base.themeId} />
      <span>
        <For each={base.stickers}>{(sticker, index) => <Sticker base={base} sticker={sticker} index={index()} />}</For>
      </span>
      <Game game={createGame(base)} />
    </span>
  );
}

interface StickerProps {
  /** All read once. */
  readonly base: Base;
  readonly sticker: GroupsDesignSticker;
  readonly index: number;
}

function Sticker(props: StickerProps): JSX.Element {
  const { base, sticker, index } = untrack(() => ({ ...props }));
  const current = withCurrentTags(sticker);
  if (!("Text" in current)) return <StickerRaw sticker={sticker} themeId={base.themeId} embedTags={PLAYER_EMBED_TAGS} />;
  const refs = base.stickerRefs[index];
  // The question's sticker is empty until the activity plays; its size stays that of its own text until then.
  const isField = "Text" in base.questionField && base.questionField.Text === index;
  return (
    <StickerTextRaw
      text={current.Text}
      themeId={base.themeId}
      opts={{
        handle: (api) => {
          if (isField) api.setTextValue(" ");
          if (refs !== undefined) refs.renderer = api;
        },
        measurerHandle: (api) => {
          if (refs !== undefined) refs.measurer = api;
        },
      }}
    />
  );
}
