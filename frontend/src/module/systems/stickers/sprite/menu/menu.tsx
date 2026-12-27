// The menu of a selected picture: duplicate, reorder, effects, animations and delete, and the pages of the animations.
//
// Owns: components/src/stickers/sprite/menu/dom.rs. Consumers: ../sprite.tsx hands it to the transform box.
// Cases: sprite.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Match, Switch } from "solid-js";
import type { HoverAnimation, ShowHideAnimation, StickerHidden } from "../../../../../contract/index";
import { onCapture } from "../../../../../lib/listen";
import { createMutable } from "../../../../../lib/mutable";
import { ButtonRect } from "../../../../../ui/button-rect/button-rect";
import { FaIcon } from "../../../../../ui/fa-icon/fa-icon";
import { deleteIndex, duplicate, moveBackward, moveForward, moveToBack, moveToFront } from "../../actions";
import { LinkMenuLines } from "../../link/link-menu-lines";
import type { StickerLinks } from "../../link/state";
import { callChange, type Stickers } from "../../state";
import { StickerMenuLine } from "../../sticker-menu-line";
import { StickerMenuOption } from "../../sticker-menu-option";
import { isSameHidden } from "../../text/state";
import { toggleFlipHorizontal, toggleFlipVertical, toggleRemoveWhite } from "../actions";
import type { SpriteSticker } from "../state";

const STR_BACK = "Back";
const STR_HIDE_ON_CLICK = "Hide on click";
const STR_SHOW_ON_CLICK = "Show on click";
const STR_HOVER_EFFECT = "Hover effect";
const STR_BRING_BACK_WHITE = "Bring back white";
const STR_NO_EFFECT = "No effect";

const HOVER_OPTIONS: readonly { readonly label: string; readonly value: HoverAnimation | null }[] = [
  { label: "Hover grow", value: "Grow" },
  { label: "Hover tilt", value: "Tilt" },
  { label: "Hover buzz", value: "Buzz" },
  { label: STR_NO_EFFECT, value: null },
];

type HiddenOption = { readonly label: string; readonly value: ShowHideAnimation | null };
const ON_CLICK_OPTIONS: readonly HiddenOption[] = [
  { label: "Disappear", value: "Appear" },
  { label: "Exit bottom", value: "FadeInBottom" },
  { label: "Exit top", value: "FadeInTop" },
  { label: "Exit left", value: "FadeInLeft" },
  { label: "Exit right", value: "FadeInRight" },
  { label: STR_NO_EFFECT, value: null },
];
const UNTIL_CLICK_OPTIONS: readonly HiddenOption[] = [
  { label: "Appear", value: "Appear" },
  { label: "Enter bottom", value: "FadeInBottom" },
  { label: "Enter top", value: "FadeInTop" },
  { label: "Enter left", value: "FadeInLeft" },
  { label: "Enter right", value: "FadeInRight" },
  { label: STR_NO_EFFECT, value: null },
];

type MenuPhase = "main" | "animations" | "hover-animation" | "on-click" | "until-click";

export interface SpriteMenuProps<T> {
  /** Everything here is read once. */
  stickers: Stickers<T>;
  index: () => number | null;
  sprite: SpriteSticker;
  /** Whether there is an "Animations" line. */
  animations: boolean;
  /** With them there are the lines for a link and a sound. */
  links?: StickerLinks | null | undefined;
}

export function SpriteMenu<T>(props: SpriteMenuProps<T>): JSX.Element {
  const { stickers, index, sprite, animations, links = null } = props;
  const phase = createMutable<MenuPhase>("main");

  const onPlace = (act: (stickers: Stickers<T>, at: number) => void) => (): void => {
    const at = index();
    if (at !== null) act(stickers, at);
  };
  const onPicture = (act: (sprite: SpriteSticker) => void) => (): void => {
    act(sprite);
    callChange(stickers);
  };
  const back = (to: MenuPhase): JSX.Element => (
    <ButtonRect kind="text" color="blue" host={{ "data-testid": "board.menuBack", ref: onCapture("click", () => phase.set(to)) }}>
      <FaIcon icon="fa-regular fa-chevron-left" />
      {STR_BACK}
    </ButtonRect>
  );
  const setHover = (value: HoverAnimation | null): void => {
    sprite.hoverAnimation.setNeq(value);
    callChange(stickers);
  };
  const setHidden = (value: StickerHidden | null): void => {
    if (!isSameHidden(sprite.hidden.get(), value)) sprite.hidden.set(value);
    // What a click hides or shows doesn't also lead away.
    if (value !== null) sprite.link.setNeq(undefined);
    callChange(stickers);
  };
  const isHidden = (kind: "OnClick" | "UntilClick"): boolean => {
    const hidden = sprite.hidden.signal();
    return hidden !== null && kind in hidden;
  };
  /** "No effect" is about its own page: hiding on a click and showing on a click are two effects. */
  const hiddenOptions = (kind: "OnClick" | "UntilClick", options: readonly HiddenOption[], toHidden: (value: ShowHideAnimation) => StickerHidden): JSX.Element => (
    <For each={options}>
      {({ label, value }) =>
        value === null ? (
          <StickerMenuOption label={label} checked={!isHidden(kind)} onChoose={() => { if (isHidden(kind)) setHidden(null); }} />
        ) : (
          <StickerMenuOption label={label} checked={isSameHidden(sprite.hidden.signal(), toHidden(value))} onChoose={() => setHidden(toHidden(value))} />
        )
      }
    </For>
  );

  return (
    <div style={{ display: "flex", "flex-direction": "column", gap: "10px", "align-items": "start" }}>
      <Switch>
        <Match when={phase.signal() === "main"}>
          <StickerMenuLine icon="duplicate" transform={sprite.transform} onChoose={onPlace(duplicate)} />
          <StickerMenuLine icon="move-to-front" transform={sprite.transform} onChoose={onPlace(moveToFront)} />
          <StickerMenuLine icon="move-forward" transform={sprite.transform} onChoose={onPlace(moveForward)} />
          <StickerMenuLine icon="move-backward" transform={sprite.transform} onChoose={onPlace(moveBackward)} />
          <StickerMenuLine icon="move-to-back" transform={sprite.transform} onChoose={onPlace(moveToBack)} />
          <StickerMenuLine
            icon="remove-white"
            label={sprite.effects.signal().includes("remove_white") ? STR_BRING_BACK_WHITE : undefined}
            transform={sprite.transform}
            onChoose={onPicture(toggleRemoveWhite)}
          />
          <StickerMenuLine icon="flip-horizontal" transform={sprite.transform} onChoose={onPicture(toggleFlipHorizontal)} />
          <StickerMenuLine icon="flip-vertical" transform={sprite.transform} onChoose={onPicture(toggleFlipVertical)} />
          {links === null ? undefined : <LinkMenuLines links={links} sticker={sprite} transform={sprite.transform} />}
          <StickerMenuLine icon="animations" isShown={animations} onChoose={() => phase.set("animations")} />
          <StickerMenuLine icon="delete" transform={sprite.transform} onChoose={onPlace(deleteIndex)} />
        </Match>
        <Match when={phase.signal() === "animations"}>
          {back("main")}
          <StickerMenuOption label={STR_HIDE_ON_CLICK} checked={isHidden("OnClick")} onChoose={() => phase.set("on-click")} />
          <StickerMenuOption label={STR_SHOW_ON_CLICK} checked={isHidden("UntilClick")} onChoose={() => phase.set("until-click")} />
          <StickerMenuOption label={STR_HOVER_EFFECT} checked={sprite.hoverAnimation.signal() !== null} onChoose={() => phase.set("hover-animation")} />
        </Match>
        <Match when={phase.signal() === "hover-animation"}>
          {back("animations")}
          <For each={HOVER_OPTIONS}>
            {({ label, value }) => <StickerMenuOption label={label} checked={sprite.hoverAnimation.signal() === value} onChoose={() => setHover(value)} />}
          </For>
        </Match>
        <Match when={phase.signal() === "on-click"}>
          {back("animations")}
          {hiddenOptions("OnClick", ON_CLICK_OPTIONS, (value) => ({ OnClick: value }))}
        </Match>
        <Match when={phase.signal() === "until-click"}>
          {back("animations")}
          {hiddenOptions("UntilClick", UNTIL_CLICK_OPTIONS, (value) => ({ UntilClick: value }))}
        </Match>
      </Switch>
    </div>
  );
}
