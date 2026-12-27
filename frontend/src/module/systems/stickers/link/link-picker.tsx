// The popup in which an author picks the activity that a click on a sticker opens.
//
// Consumers: groups/design/edit/kind/base/main/main-cover-poster.tsx. Cases: links.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import type { LiteModule, StickerLink } from "../../../../contract/index";
import { onCapture } from "../../../../lib/listen";
import { ButtonRect } from "../../../../ui/button-rect/button-rect";
import { Dialog } from "../../../../ui/dialog/dialog";
import { FaButton } from "../../../../ui/fa-button/fa-button";
import { FaIcon } from "../../../../ui/fa-icon/fa-icon";
import { holdFocus } from "../../../../ui/keyboard";
import { ModuleThumbnail } from "../../../../ui/module-thumbnail/module-thumbnail";
import { PopupBody } from "../../../../ui/popup-body/popup-body";
import type { Stickers } from "../state";
import styles from "./link-picker.module.css";
import { activityName, STR_FINISH } from "./names";
import { setLink, type LinkedSticker, type StickerLinks } from "./state";

const STR_HEADING = "Where should a click go?";
const STR_CLOSE = "Close";
const STR_REMOVE = "Remove link";
const STR_NO_ACTIVITIES = "This JIG has no other activities yet. Add one in the sidebar, then link to it here.";

export interface LinkPickerProps<T> {
  /** Both are read once. */
  stickers: Stickers<T>;
  links: StickerLinks;
}

/** Shows itself while a sticker is being linked. */
export function LinkPicker<T>(props: LinkPickerProps<T>): JSX.Element {
  const { stickers, links } = untrack(() => ({ stickers: props.stickers, links: props.links }));
  return (
    <Show when={links.picking.signal()} keyed>
      {(sticker) => (
        <Dialog onClose={() => links.picking.set(null)}>
          <Choices stickers={stickers} links={links} sticker={sticker} />
        </Dialog>
      )}
    </Show>
  );
}

function Choices<T>(props: LinkPickerProps<T> & { readonly sticker: LinkedSticker }): JSX.Element {
  const { stickers, links, sticker } = untrack(() => ({ stickers: props.stickers, links: props.links, sticker: props.sticker }));
  let root: HTMLElement | undefined;
  holdFocus(() => root);
  const close = (): void => links.picking.set(null);
  const pick = (link: StickerLink | undefined): void => {
    setLink(stickers, sticker, link);
    close();
  };
  const isPicked = (module: LiteModule): boolean => {
    const link = sticker.link.signal();
    return typeof link === "object" && link.Module === module.stable_id;
  };
  /** With their places in the JIG, which the page itself counts for. */
  const others = () => links.modules.signal().map((module, index) => ({ module, index })).filter(({ module }) => module.id !== links.moduleId);

  return (
    <div class={styles["host"]} ref={(element) => { root = element; }} tabindex={-1} role="dialog" aria-modal="true" aria-label={STR_HEADING} data-testid="linkPicker">
      <PopupBody
        host={{ class: styles["popup"] }}
        close={<FaButton icon="fa-regular fa-xmark" host={{ "data-slot": "close", "aria-label": STR_CLOSE, ref: onCapture("click", close) }} />}
        heading={<h3 data-slot="heading">{STR_HEADING}</h3>}
        body={
          <div class={styles["body"]} data-slot="body">
            <Show when={others().length > 0} fallback={<p class={styles["empty"]}>{STR_NO_ACTIVITIES}</p>}>
              <div class={styles["grid"]}>
                <For each={others()}>
                  {({ module, index }) => (
                    <button type="button" class={styles["choice"]} aria-pressed={isPicked(module) ? "true" : "false"} data-testid="linkPicker.activity" onClick={() => pick({ Module: module.stable_id })}>
                      <ModuleThumbnail assetId={links.assetId} module={module} fallback="Module" draftOrLive="draft" host={{ class: styles["thumbnail"] }} />
                      {activityName(module, index)}
                    </button>
                  )}
                </For>
              </div>
            </Show>
            <button type="button" class={[styles["choice"], styles["finish"]]} aria-pressed={sticker.link.signal() === "Finish" ? "true" : "false"} data-testid="linkPicker.finish" onClick={() => pick("Finish")}>
              <FaIcon icon="fa-solid fa-flag-checkered" />
              {STR_FINISH}
            </button>
            <Show when={sticker.link.signal() !== undefined}>
              <ButtonRect kind="text" color="blue" host={{ class: styles["remove"], "data-testid": "linkPicker.remove", ref: onCapture("click", () => pick(undefined)) }}>
                {STR_REMOVE}
              </ButtonRect>
            </Show>
          </div>
        }
      />
    </div>
  );
}
