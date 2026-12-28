// The stage of the Drag & Drop editor: the stickers and the areas as the open step shows them, under the design grid.
//
// Owns: entry/module/drag-drop/edit/src/base/main/dom.rs (its render_bg is in ../init.ts).
// Consumers: ../init.ts. Cases: main.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { EDITOR_EMBED_TAGS } from "../../../../../systems/stickers/embed/tags";
import { StickersRaw } from "../../../../../systems/stickers/stickers-raw";
import { Stickers } from "../../../../../systems/stickers/stickers";
import { stickersToRaw } from "../../../../../systems/stickers/state";
import { TracesEdit } from "../../../../../systems/traces/edit/edit";
import { tracesToRaw } from "../../../../../systems/traces/edit/state";
import { createTracesShowState } from "../../../../../systems/traces/show/state";
import { TracesShow } from "../../../../../systems/traces/show/show";
import { ImgUi } from "../../../../../../ui/img-ui/img-ui";
import type { StickerPhase, TracePhase } from "../sidebar/state";
import type { Base } from "../state";
import { MainDragView } from "./drag/drag";
import styles from "./main.module.css";
import { MainSelectView } from "./select/select";
import type { MainState } from "./state";

export function Main(props: { readonly state: MainState }): JSX.Element {
  const { base, sidebar } = untrack(() => props.state);
  // Legacy behavior: edit/src/base/main/dom.rs:17,45-48 (PB-C3-drag-drop-stale-theme): read once, so the settings step keeps
  // showing its texts in the theme that the module had when the editor opened.
  const themeId = base.themeId.get();

  const stickers = (phase: StickerPhase): JSX.Element => {
    switch (phase.kind) {
      case "Scene":
        return <Stickers stickers={base.stickers} embedTags={EDITOR_EMBED_TAGS} />;
      case "Select":
        return <MainSelectView state={phase.state} />;
      case "Drag":
        return <MainDragView state={phase.state} />;
      case "Static":
        return <StickersRaw stickers={stickersToRaw(base.stickers)} themeId={themeId} embedTags={EDITOR_EMBED_TAGS} />;
    }
  };

  return (
    <span class={styles["main"]}>
      <ImgUi path="jig/play/design-grid-jig.svg" host={{ class: styles["grid"], "data-testid": "dragDrop.grid" }} />
      <Show when={sidebar.stickerPhase.signal()} keyed>
        {(phase) => stickers(phase)}
      </Show>
      <Show when={sidebar.tracePhase.signal()} keyed>
        {(phase) => <Traces base={base} phase={phase} />}
      </Show>
    </span>
  );
}

function Traces(props: { readonly base: Base; readonly phase: TracePhase }): JSX.Element {
  const { base, phase } = untrack(() => ({ ...props }));
  return phase === "Edit" ? <TracesEdit state={base.traces} /> : <TracesShow state={createTracesShowState(tracesToRaw(base.traces), { kind: "solid" })} />;
}
