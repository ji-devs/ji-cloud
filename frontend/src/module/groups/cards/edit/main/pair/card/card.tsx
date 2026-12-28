// One card of a pair in the editor: its text or image, its audio button, its menu, and the back it turns to in the
// design step.
//
// Owns: components/src/module/_groups/cards/edit/main/pair/card/dom.rs and
// elements/src/module/_groups/cards/edit/main/card-pair/card.ts. The players have a card of their own: this one is
// sized in px and has one size.
// Consumers: ../pair.tsx.
// Cases: card.test.tsx.
import type { JSX } from "@solidjs/web";
import { Match, Show, Switch } from "solid-js";
import { CARDS_MODES } from "../../../../../../../lib/module-body/cards";
import { audioMixer, audioPathLib } from "../../../../../../../lib/audio/index";
import { onCapture } from "../../../../../../../lib/listen";
import { themeIdStr } from "../../../../../../../lib/themes";
import { ButtonIcon } from "../../../../../../../ui/button-icon/button-icon";
import { hostAttrs } from "../../../../../../../ui/host";
import { ImgUi } from "../../../../../../../ui/img-ui/img-ui";
import { InputTextareaContent } from "../../../../../../../ui/input-textarea-content/input-textarea-content";
import { MenuKebab } from "../../../../../../../ui/menu-kebab/menu-kebab";
import { ModalConfirm } from "../../../../../../../ui/modal-confirm/modal-confirm";
import { OverlayHandle } from "../../../../../../../ui/overlay/overlay-handle";
import { cardBackFullPath, getContentStyleConfig } from "../../../../helpers";
import { getCardFontSize } from "../../../../lookup";
import { CARD_TEXT_LIMIT_HEIGHT, CARD_TEXT_LIMIT_WIDTH } from "../../../config";
import { textOf, type CardsRawData } from "../../../state";
import { closeMenu, replaceCardText, toggleSelection } from "./actions";
import { CardImage } from "./card-image";
import { CardMenu } from "./card-menu";
import styles from "./card.module.css";
import { pairIndex, type MainCard } from "./state";

/** The longest text that the players' cards were measured with (longTextScale). */
const CARD_TEXT_LIMIT = 80;
/** How much the left card covers of the right one, in px; .host[data-side="right"] keeps the text clear of it. */
const COVERED_WIDTH = 18;
/** The largest size of a text in the editor; a longer text gets smaller until it fits. */
const TEXT_FONT_SIZE = getCardFontSize(0, null);

export interface CardProps<RawData extends CardsRawData, Extra> {
  /** Read once. */
  state: MainCard<RawData, Extra>;
}

export function Card<RawData extends CardsRawData, Extra>(props: CardProps<RawData, Extra>): JSX.Element {
  const root = hostAttrs("Card", styles["host"], () => undefined);
  const { state } = props;
  const { base, step, side, card } = state;
  const { audio, content } = card;
  let kebab: HTMLElement | undefined;

  const theme = (): string => themeIdStr(base.themeId.signal());
  const contentStyle = () => getContentStyleConfig(theme(), CARDS_MODES.asStrId(base.mode), side);
  const themeStyle = (): JSX.CSSProperties => {
    const style = contentStyle();
    return {
      "--theme-color": style.color,
      "--theme-border-color": style.borderColor,
      "--theme-border-color-light": style.borderColorLight,
      "--theme-background-color": style.backgroundColor,
      "--theme-font-family": style.fontFamily,
    };
  };
  // The pair's place is read when the selection changes, not when pairs before it go: a selection made by its number then
  // stays drawn on this card (card/dom.rs:117).
  const isSelected = (): boolean => {
    const selection = base.selectedPair.signal();
    if (selection === null || selection.index !== pairIndex(state)) return false;
    return selection.side === "both" || selection.side.one === side;
  };
  // The menu and the audio button lie on the card; a click on them does not select it. The card hears it before they do.
  const onClick = (event: { readonly target: EventTarget | null }): void => {
    const target = event.target;
    if (target instanceof Element && target.closest('[data-component="MenuKebab"], [data-component="ButtonIcon"]') !== null) return;
    toggleSelection(state);
  };

  return (
    <span
      {...root}
      style={themeStyle()}
      data-testid="cards.card"
      data-side={side}
      data-flippable={step === "Two" ? "" : undefined}
      data-editing={step === "One" ? "" : undefined}
      data-selected={isSelected() ? "" : undefined}
      data-drag-over={state.editingActive.signal() ? "" : undefined}
      ref={onCapture("click", onClick)}
    >
      <section class={styles["card"]}>
        <div class={styles["front"]}>
          <Switch>
            <Match when={content.kind === "Text"}>
              <InputTextareaContent
                value={textOf(card).signal()}
                fontSize={TEXT_FONT_SIZE}
                fontFamily={contentStyle().fontFamily}
                maxLength={CARD_TEXT_LIMIT}
                editing={state.editingActive.signal()}
                readOnly={step !== "One"}
                clickMode="none"
                constrainWidth={state.side === "right" ? CARD_TEXT_LIMIT_WIDTH - COVERED_WIDTH : CARD_TEXT_LIMIT_WIDTH}
                constrainHeight={CARD_TEXT_LIMIT_HEIGHT}
                testId="cards.cardTextarea"
                onInput={({ value }) => {
                  if (base.mode === "Duplicate") textOf(state.other).setNeq(value);
                }}
                onChange={({ value }) => replaceCardText(state, value)}
                onToggle={({ value }) => state.editingActive.setNeq(value)}
              />
            </Match>
            <Match when={content.kind === "Image"}>
              <CardImage state={state} />
            </Match>
          </Switch>
        </div>
        <div class={styles["back"]}>
          <ImgUi path={cardBackFullPath(theme())} host={{ class: styles["backImage"] }} />
        </div>
        <Show when={audio}>
          {(audio) => (
            <ButtonIcon
              icon="audio"
              host={{
                class: styles["audio"],
                "data-testid": "cards.audioButton",
                ref: onCapture("click", () => audioMixer.playOneshot(audioPathLib(audio()))),
              }}
            />
          )}
        </Show>
        <Show when={step === "One"}>
          <MenuKebab
           
            customContainer={state.menuContainer.signal()}
            visible={state.menuOpen.signal()}
            onOpen={() => state.menuOpen.setNeq(true)}
            onClose={() => closeMenu(state)}
            testId="cards.kebab"
            host={{
              class: styles["menu"],
              "data-testid": "cards.menu",
              ref: (element) => {
                kebab = element;
              },
            }}
          />
          <Show when={state.menuOpen.signal()}>
            <OverlayHandle>
              <CardMenu state={state} target={kebab} />
            </OverlayHandle>
          </Show>
        </Show>
      </section>
      <Show when={state.confirmAction.signal()} keyed>
        {(action) => (
          <OverlayHandle>
            <ModalConfirm
              dangerous
              title={action.title}
              content={action.content}
              cancelText={action.cancel}
              confirmText={action.confirm}
              confirmIcon="core/menus/delete-white.svg"
              host={{ "data-testid": "cards.confirm" }}
              onCancel={() => state.confirmAction.set(null)}
              onConfirm={() => {
                state.confirmAction.set(null);
                action.handler();
              }}
            />
          </OverlayHandle>
        )}
      </Show>
    </span>
  );
}
