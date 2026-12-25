// The menu of a card: edit its text, remove its image or audio, delete the pair. The last three ask first.
//
// Owns: the menu-items part of components/src/module/_groups/cards/edit/main/pair/card/dom.rs.
// Consumers: ./card.tsx, inside an OverlayHandle.
// Cases: card.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { onCapture } from "../../../../../../../lib/listen";
import { MenuItems } from "../../../../../../../ui/menu-items/menu-items";
import { MenuLine } from "../../../../../../../ui/menu-line/menu-line";
import { deletePair } from "../../../actions";
import type { CardsRawData } from "../../../state";
import { closeMenu, removeCardAudio, replaceCardImage } from "./actions";
import { pairIndex, type MainCard } from "./state";

const STR_CONFIRM_TITLE = "Warning";

const STR_REMOVE_IMAGE = "Remove image";
const STR_REMOVE_AUDIO = "Remove audio";
const STR_REMOVE_CONTENT_IMAGE = "Are you sure you want to remove this image?";
const STR_REMOVE_CONTENT_AUDIO = "Are you sure you want to remove this audio clip?";
const STR_REMOVE_CONFIRM = "Yes, remove";
const STR_REMOVE_CANCEL = "Don't remove";

const STR_DELETE_PAIR = "Delete pair";
const STR_DELETE_CONTENT_PAIR = "Are you sure you want to delete this pair?";
const STR_DELETE_CONFIRM = "Yes, delete";
const STR_DELETE_CANCEL = "Don't delete";

export interface CardMenuProps<RawData extends CardsRawData, Extra> {
  /** Read once. */
  state: MainCard<RawData, Extra>;
  /** The kebab button. */
  target: HTMLElement | undefined;
}

export function CardMenu<RawData extends CardsRawData, Extra>(props: CardMenuProps<RawData, Extra>): JSX.Element {
  const { state } = props;
  const { audio, content } = state.card;

  const ask = (text: string, confirm: string, cancel: string, handler: () => void): void => {
    closeMenu(state);
    state.confirmAction.set({ title: STR_CONFIRM_TITLE, content: text, confirm, cancel, handler });
  };
  const hasImage = (): boolean => content.kind === "Image" && content.image.signal() !== null;

  return (
    <MenuItems target={props.target} host={{ ref: (element) => state.menuContainer.set(element) }}>
      <Show when={content.kind === "Text"}>
        <MenuLine
          icon="text"
          host={{
            "data-testid": "cards.menuLine",
            ref: onCapture("click", () => {
              closeMenu(state);
              state.editingActive.setNeq(true);
            }),
          }}
        />
      </Show>
      <Show when={hasImage()}>
        <MenuLine
          icon="image"
          customLabel={STR_REMOVE_IMAGE}
          host={{
            "data-testid": "cards.menuLine",
            ref: onCapture("click", () => ask(STR_REMOVE_CONTENT_IMAGE, STR_REMOVE_CONFIRM, STR_REMOVE_CANCEL, () => replaceCardImage(state, null))),
          }}
        />
      </Show>
      <Show when={audio !== null}>
        <MenuLine
          icon="record-sound"
          customLabel={STR_REMOVE_AUDIO}
          host={{
            "data-testid": "cards.menuLine",
            ref: onCapture("click", () => ask(STR_REMOVE_CONTENT_AUDIO, STR_REMOVE_CONFIRM, STR_REMOVE_CANCEL, () => removeCardAudio(state))),
          }}
        />
      </Show>
      <MenuLine
        icon="delete"
        customLabel={STR_DELETE_PAIR}
        host={{
          "data-testid": "cards.menuLine",
          ref: onCapture("click", () => ask(STR_DELETE_CONTENT_PAIR, STR_DELETE_CONFIRM, STR_DELETE_CANCEL, () => deletePair(state.base, pairIndex(state)))),
        }}
      />
    </MenuItems>
  );
}
