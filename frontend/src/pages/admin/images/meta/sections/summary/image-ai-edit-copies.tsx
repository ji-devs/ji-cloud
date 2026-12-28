// "AI copies of this image": the copies being edited, and the images saved from them (render_ai_copies of
// admin/src/images/meta/sections/summary/dom.rs, elements/src/entry/admin/images/meta/sections/ai-edit-copies.ts).
// Consumer: summary.tsx, which leaves it out when there are none. Cases: ../../meta.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { ImageAiSessionId, ImageAiSessionListResponse } from "../../../../../../contract/index";
import { onCapture } from "../../../../../../lib/listen";
import { goToUrl, routeToString } from "../../../../../../lib/routes";
import { ButtonRect } from "../../../../../../ui/button-rect/button-rect";
import { CardBlue } from "../../../../../../ui/card-blue/card-blue";
import { hostAttrs } from "../../../../../../ui/host";
import { copyDate } from "./dates";
import styles from "./image-ai-edit-copies.module.css";

const STR_TITLE = "AI copies of this image";
const STR_AI_SESSIONS = "Copies being edited";
const STR_AI_SAVED = "Saved as new images";
const STR_AI_CONTINUE = "Continue editing";
const STR_AI_OPEN = "Open";
const STR_NO_NAME = "(no name)";
const strVariations = (count: number): string => `${count} variation${count === 1 ? "" : "s"}`;
const STR_IS_UNPUBLISHED = " · unpublished";

const ROW = "aiBoundary.imageCopyRow";

export interface ImageAiEditCopiesProps {
  copies: ImageAiSessionListResponse;
  onContinue: (id: ImageAiSessionId) => void;
}

export function ImageAiEditCopies(props: ImageAiEditCopiesProps): JSX.Element {
  const root = hostAttrs("ImageAiEditCopies", styles["host"], () => ({ "data-slot": "ai-copies", "data-testid": "aiBoundary.imageCopies" }));
  const title = (slot: string, text: string): JSX.Element => <div data-slot={slot} data-testid={ROW} style={{ "font-weight": "500" }}>{text}</div>;
  return (
    <span {...root}>
      <header role="banner" class={styles["header"]}>{STR_TITLE}</header>
      <CardBlue>
        <div>
          <div class={styles["rows"]}>
            <Show when={props.copies.sessions.length > 0}>{title("sessions", STR_AI_SESSIONS)}</Show>
            <For each={props.copies.sessions}>
              {(session) => (
                <div data-slot="sessions" data-testid={ROW}>
                  {/* The API's count includes the source. */}
                  <span>{`${copyDate(session.updated_at)} · ${strVariations(session.variation_count - 1)}`}</span>
                  <ButtonRect kind="text" color="blue" testId="aiBoundary.imageContinue" host={{ ref: onCapture("click", () => props.onContinue(session.id)) }}>{STR_AI_CONTINUE}</ButtonRect>
                </div>
              )}
            </For>
          </div>
        </div>
        <div class={styles["groupAfter"]}>
          <div class={styles["rows"]}>
            <Show when={props.copies.derived_images.length > 0}>{title("saved", STR_AI_SAVED)}</Show>
            <For each={props.copies.derived_images}>
              {(image) => (
                <div data-slot="saved" data-testid={ROW}>
                  <span>{`${image.name === "" ? STR_NO_NAME : image.name} · ${copyDate(image.created_at)}${image.publish_at === null ? STR_IS_UNPUBLISHED : ""}`}</span>
                  <ButtonRect kind="text" color="blue" host={{ ref: onCapture("click", () => goToUrl(routeToString({ Admin: { ImageMeta: [image.id, false] } }))) }}>{STR_AI_OPEN}</ButtonRect>
                </div>
              )}
            </For>
          </div>
        </div>
      </CardBlue>
    </span>
  );
}
