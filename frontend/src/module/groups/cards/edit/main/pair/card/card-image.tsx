// The image of a card, and the drop target for the images of the sidebar's image search.
//
// Owns: the image part of components/src/module/_groups/cards/edit/main/pair/card/dom.rs.
// Consumers: ./card.tsx.
// Cases: card.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { onCapture } from "../../../../../../../lib/listen";
import { imageProps } from "../../../../../../systems/backgrounds/image-props";
import {
  IMAGE_SEARCH_DATA_TRANSFER,
  imageDataTransferToImage,
  STR_WEB_IMAGE_FAILED,
  parseImageDataTransfer,
  type ImageDataTransfer,
} from "../../../../../../systems/image-search/types";
import { ImgJi } from "../../../../../../../ui/img-ji/img-ji";
import { ImgUi } from "../../../../../../../ui/img-ui/img-ui";
import { error as toastError } from "../../../../../../../ui/toasts/toasts";
import { imageOf, type CardsRawData } from "../../../state";
import { replaceCardImage } from "./actions";
import type { MainCard } from "./state";

const IMAGE_SIZE = "124px";

export interface CardImageProps<RawData extends CardsRawData, Extra> {
  /** Read once. */
  state: MainCard<RawData, Extra>;
}

export function CardImage<RawData extends CardsRawData, Extra>(props: CardImageProps<RawData, Extra>): JSX.Element {
  const { state } = props;

  // A web image is copied to the library first; the pair may move meanwhile.
  // Legacy behavior: components/src/module/_groups/cards/edit/main/pair/card/dom.rs:313 (PB-T070-cards-drop-deleted-pair): when
  // the pair is deleted meanwhile, the image goes to the first pair.
  const placeImage = async (data: ImageDataTransfer): Promise<void> => {
    const image = await imageDataTransferToImage(data);
    if (image.ok) replaceCardImage(state, image.value);
    else toastError(STR_WEB_IMAGE_FAILED);
  };
  const onDragOver = (event: DragEvent): void => {
    if (event.dataTransfer?.types.includes(IMAGE_SEARCH_DATA_TRANSFER) !== true) return;
    event.preventDefault();
    state.editingActive.setNeq(true);
  };
  const onDrop = (event: DragEvent): void => {
    event.preventDefault();
    // Legacy behavior: card/dom.rs:327-329 (PB-C9-cards-plain-drag-drop-panic): a drop of something else, which has no such
    // data, is a crash.
    if (event.dataTransfer !== null) {
      void placeImage(parseImageDataTransfer(event.dataTransfer.getData(IMAGE_SEARCH_DATA_TRANSFER)));
    }
    state.editingActive.setNeq(false);
  };

  return (
    <div
      ref={[
        onCapture("dragover", onDragOver, { passive: false }),
        onCapture("dragleave", () => state.editingActive.setNeq(false)),
        onCapture("drop", onDrop, { passive: false }),
      ]}
    >
      <Show
        when={imageOf(state.card).signal()}
        fallback={<ImgUi path="core/_common/image-empty.svg" host={{ "data-testid": "cards.cardImage" }} />}
      >
        {(image) => (
          <ImgJi
            {...imageProps(image())}
            size="full"
            host={{
              style: { height: IMAGE_SIZE, width: IMAGE_SIZE, "object-fit": "contain" },
              "data-testid": "cards.cardImage",
            }}
          />
        )}
      </Show>
    </div>
  );
}
