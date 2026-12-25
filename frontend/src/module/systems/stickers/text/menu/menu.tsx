// The menu of a selected text: edit, duplicate, reorder, animations and delete, and the pages of the animations.
//
// Owns: components/src/stickers/text/menu/dom.rs.
// Consumers: ../text.tsx hands it to the transform box.
// Legacy behavior: components/src/stickers/text/menu/dom.rs:235-248 (PB-Q-text-24): a click on the box of the chosen option unticks it in
// the page while nothing changes, so it stays unticked.
// Legacy behavior: components/src/stickers/text/menu/dom.rs:324-327,400-401,510-511 (PB-Q-text-31): "Disappear" is OnClick(Appear), and "No effect" on
// either page clears the hiding whichever kind it was.
// Legacy behavior: components/src/stickers/text/menu/dom.rs:64-69 (PB-Q-text-25): deleting here leaves the selection on the index.
// Cases: ../text.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Match, Show, Switch, untrack } from "solid-js";
import type { HoverAnimation, ShowHideAnimation, StickerHidden } from "../../../../../contract/index";
import { onCapture } from "../../../../../lib/listen";
import { createMutable } from "../../../../../lib/mutable";
import { emitted, routedMemo } from "../../../../../lib/routed";
import { ButtonRect } from "../../../../../ui/button-rect/button-rect";
import { FaIcon } from "../../../../../ui/fa-icon/fa-icon";
import { MenuLine, type MenuLineIcon } from "../../../../../ui/menu-line/menu-line";
import { closeMenu } from "../../../transform/actions";
import { deleteIndex, duplicate, moveBackward, moveForward, moveToBack, moveToFront } from "../../actions";
import { callChange, getAsText, type Stickers } from "../../state";
import { isSameHidden, setHidden, type Text } from "../state";
import type { TextRenderOptions } from "../text";

const STR_BACK = "Back";
const STR_HIDE_ON_CLICK = "Hide on click";
const STR_SHOW_ON_CLICK = "Show on click";
const STR_HOVER_EFFECT = "Hover effect";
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

export interface TextMenuProps<T> {
  /** Everything here is read once. */
  stickers: Stickers<T>;
  index: () => number | null;
  text: Text;
  opts: TextRenderOptions;
}

export function TextMenu<T>(props: TextMenuProps<T>): JSX.Element {
  const { stickers, index, text, opts } = props;
  const phase = createMutable<MenuPhase>("main");
  // can_delete is looked at when the index or the page changes, not when it changes itself (menu/dom.rs:49-59).
  const canDelete = routedMemo(() => {
    const at = index();
    if (phase.signal() !== "main") return false;
    return at === null || (untrack(() => getAsText(stickers, at)?.canDelete.get()) ?? true);
  });

  /** A line that closes the menu and then acts on the sticker's place in the list. */
  const line = (icon: MenuLineIcon, act: (at: number) => void): JSX.Element => (
    <MenuLine
      icon={icon}
      host={{
        "data-testid": "board.menuLine",
        "data-icon": icon,
        ref: onCapture("click", () => {
          closeMenu(text.transform);
          const at = index();
          if (at !== null) act(at);
        }),
      }}
    />
  );
  const back = (to: MenuPhase): JSX.Element => (
    <ButtonRect kind="text" color="blue" host={{ "data-testid": "board.menuBack", ref: onCapture("click", () => phase.set(to)) }}>
      <FaIcon icon="fa-regular fa-chevron-left" />
      {STR_BACK}
    </ButtonRect>
  );
  const setHover = (value: HoverAnimation | null): void => {
    text.hoverAnimation.setNeq(value);
    callChange(stickers);
  };
  const changeHidden = (value: StickerHidden | null): void => {
    setHidden(text, value);
    callChange(stickers);
  };
  const hiddenOptions = (options: readonly HiddenOption[], toHidden: (value: ShowHideAnimation) => StickerHidden): JSX.Element => (
    <For each={options}>
      {({ label, value }) => {
        const hidden = value === null ? null : toHidden(value);
        return <Option label={label} checked={isSameHidden(text.hidden.signal(), hidden)} onChoose={() => changeHidden(hidden)} />;
      }}
    </For>
  );
  const isHidden = (kind: "OnClick" | "UntilClick"): boolean => {
    const hidden = text.hidden.signal();
    return hidden !== null && kind in hidden;
  };

  return (
    <div style={{ display: "flex", "flex-direction": "column", gap: "10px", "align-items": "start" }}>
      <Switch>
        <Match when={phase.signal() === "main"}>
          {line("edit", (at) => getAsText(stickers, at)?.isEditing.setNeq(true))}
          {line("duplicate", (at) => duplicate(stickers, at))}
          {line("move-to-front", (at) => moveToFront(stickers, at))}
          {line("move-forward", (at) => moveForward(stickers, at))}
          {line("move-backward", (at) => moveBackward(stickers, at))}
          {line("move-to-back", (at) => moveToBack(stickers, at))}
          <MenuLine
            icon="animations"
            host={{
              "data-testid": "board.menuLine",
              "data-icon": "animations",
              style: opts.base.animations ? undefined : { display: "none" },
              ref: onCapture("click", () => phase.set("animations")),
            }}
          />
        </Match>
        <Match when={phase.signal() === "animations"}>
          {back("main")}
          <Option label={STR_HIDE_ON_CLICK} checked={isHidden("OnClick")} onChoose={() => phase.set("on-click")} />
          <Option label={STR_SHOW_ON_CLICK} checked={isHidden("UntilClick")} onChoose={() => phase.set("until-click")} />
          <Option label={STR_HOVER_EFFECT} checked={text.hoverAnimation.signal() !== null} onChoose={() => phase.set("hover-animation")} />
        </Match>
        <Match when={phase.signal() === "hover-animation"}>
          {back("animations")}
          <For each={HOVER_OPTIONS}>
            {({ label, value }) => <Option label={label} checked={text.hoverAnimation.signal() === value} onChoose={() => setHover(value)} />}
          </For>
        </Match>
        <Match when={phase.signal() === "on-click"}>
          {back("animations")}
          {hiddenOptions(ON_CLICK_OPTIONS, (value) => ({ OnClick: value }))}
        </Match>
        <Match when={phase.signal() === "until-click"}>
          {back("animations")}
          {hiddenOptions(UNTIL_CLICK_OPTIONS, (value) => ({ UntilClick: value }))}
        </Match>
      </Switch>
      <Show when={emitted(canDelete) === true}>{line("delete", (at) => deleteIndex(stickers, at))}</Show>
    </div>
  );
}

function Option(props: { label: string; checked: boolean; onChoose: () => void }): JSX.Element {
  return (
    <span data-testid="board.menuOption" style={{ "white-space": "nowrap" }} ref={onCapture("click", () => props.onChoose())}>
      <input type="checkbox" checked={props.checked} />
      {props.label}
    </span>
  );
}
