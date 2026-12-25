// The stage of the Listen & Learn editor, under the design grid: the stickers to edit, or in the third step the areas over the
// stickers, with the preview of an area.
//
// Owns: entry/module/tapping-board/edit/src/base/main/dom.rs.
// Consumers: ../../state.ts. Cases: main.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import { emitted, routedMemo } from "../../../../../../lib/routed";
import { ImgUi } from "../../../../../../ui/img-ui/img-ui";
import { OverlayContainer } from "../../../../../../ui/overlay-container/overlay-container";
import { Backgrounds } from "../../../../../systems/backgrounds/backgrounds";
import { checkStickersShown } from "../../../../../systems/stickers/embed/shown-host";
import { EDITOR_EMBED_TAGS } from "../../../../../systems/stickers/embed/tags";
import { stickersToRaw } from "../../../../../systems/stickers/state";
import { Stickers } from "../../../../../systems/stickers/stickers";
import { StickersRaw } from "../../../../../systems/stickers/stickers-raw";
import { TraceBubble } from "../../../../../systems/traces/bubble/bubble";
import { TracesEdit } from "../../../../../systems/traces/edit/edit";
import type { Base } from "../state";
import styles from "./main.module.css";
import { phase } from "./state";

export interface MainProps {
  /** Read once. */
  readonly base: Base;
}

export function Main(props: MainProps): JSX.Element {
  const base = untrack(() => props.base);
  const shown = routedMemo(() => phase(base));
  return (
    <span class={styles["main"]}>
      <ImgUi path="jig/play/design-grid-jig.svg" host={{ class: styles["grid"], "data-testid": "tappingBoard.grid" }} />
      <Show when={emitted(shown)} keyed>
        {(current) => (current === "Trace" ? <TracePhase base={base} /> : <Stickers stickers={base.stickers} embedTags={EDITOR_EMBED_TAGS} />)}
      </Show>
    </span>
  );
}

function TracePhase(props: MainProps): JSX.Element {
  const base = untrack(() => props.base);
  // Legacy behavior: edit/src/base/main/dom.rs:38-39 (PB-Q-tapping-board-19): as they are when the step opens.
  const [stickers, themeId] = [stickersToRaw(base.stickers), base.themeId.get()];
  // Legacy behavior: edit/src/base/main/dom.rs:41-52 (PB-Q-shared-board-508): a sticker that cannot be shown is one crash of the
  // whole view, so no sticker and no area appears.
  const canShow = routedMemo(() => {
    checkStickersShown(stickers);
    return true;
  });
  return (
    <Show when={emitted(canShow)}>
      <StickersRaw stickers={stickers} themeId={themeId} embedTags={EDITOR_EMBED_TAGS} />
      <TracesEdit state={base.traces} />
      <OverlayContainer>
        <For each={base.tracesMeta.signal()}>
          {(meta) => (
            <Show when={meta.bubble.signal()} keyed>
              {(bubble) => <TraceBubble state={bubble} />}
            </Show>
          )}
        </For>
      </OverlayContainer>
    </Show>
  );
}

/** render_bg. */
export function MainBackground(props: MainProps): JSX.Element {
  return <Backgrounds state={props.base.backgrounds} />;
}
