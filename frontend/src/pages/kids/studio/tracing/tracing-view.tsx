// Choosing what to trace (frontend/apps/crates/entry/kids/src/kidzone/studio/tracing.rs:22-60,90-108,121-158).
//
// Consumer: editor-view.tsx. Cases: tracing.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { BuiltInSet } from "../../../../contract/index";
import { onCapture } from "../../../../lib/listen";
import { emitted, routedMemo } from "../../../../lib/routed";
import { glyphSetForSource, isRtl } from "../../../../module/systems/tracing/glyphs";
import styles from "../../kidzone/styles.module.css";
import type { Studio } from "../state";
import { isSameGlyph, tapGlyph, type TracingEditor } from "./state";

const STR_TIP = "Choose what to trace. Up to 6.";
const STR_CHOSEN = "Chosen:";
const STR_HEBREW = "אבג";
const STR_ENGLISH = "ABC";
const STR_NUMBERS = "123";
const STR_SHAPES = "Shapes";

const SETS: readonly (readonly [label: string, set: BuiltInSet])[] = [
  [STR_HEBREW, "HebrewPrint"],
  [STR_ENGLISH, "English"],
  [STR_NUMBERS, "Numbers"],
  [STR_SHAPES, "Shapes"],
];

interface TracingViewProps {
  /** Both are read once. */
  editor: TracingEditor;
  studio: Studio;
}

export function TracingView(props: TracingViewProps): JSX.Element {
  const { editor, studio } = props;
  // Boxed: every change makes the list, and every choice of a set its signs, anew.
  const shownSet = routedMemo(() => ({ set: editor.set.signal() }));
  const chosen = routedMemo(() => {
    const items = editor.chosen.signal();
    return items.length === 0 ? undefined : { items };
  });
  return (
    <div class={styles["editor"]}>
      <p class={styles["tip"]}>{STR_TIP}</p>
      <div class={styles["choices"]}>
        <For each={SETS}>
          {([label, set]) => (
            <button class={styles["choice"]} type="button" aria-pressed={editor.set.signal() === set ? "true" : "false"} ref={onCapture("click", () => editor.set.set(set))}>
              {label}
            </button>
          )}
        </For>
      </div>
      <Show when={emitted(shownSet)} keyed>
        {({ set }) => <Glyphs editor={editor} studio={studio} set={set} />}
      </Show>
      <Show when={emitted(chosen)} keyed>
        {({ items }) => (
          <div class={styles["traced"]} role="status">
            {STR_CHOSEN}
            <For each={items}>
              {(item) => (
                <span title={item.label}>
                  <GlyphPicture label={item.label} strokes={item.strokes.map(({ path }) => path)} />
                </span>
              )}
            </For>
          </div>
        )}
      </Show>
    </div>
  );
}

function Glyphs(props: TracingViewProps & { set: BuiltInSet }): JSX.Element {
  const { editor, studio } = props;
  const set = glyphSetForSource(props.set, "Upper");
  return (
    <div class={[styles["signs"], styles["glyphs"]]} dir={isRtl(set) ? "rtl" : "ltr"}>
      <For each={set.glyphs}>
        {(glyph) => (
          <button
            type="button"
            aria-label={glyph.label}
            aria-pressed={editor.chosen.signal().some((item) => isSameGlyph(item, glyph)) ? "true" : "false"}
            ref={onCapture("click", () => tapGlyph(editor, studio, glyph))}
          >
            <GlyphPicture label={glyph.label} strokes={glyph.strokes} />
          </button>
        )}
      </For>
    </div>
  );
}

/** Letters and numbers as text, shapes as a drawing. */
function GlyphPicture(props: { label: string; strokes: readonly string[] }): JSX.Element {
  const { label, strokes } = props;
  if ([...label].length === 1) return <bdi>{label}</bdi>;
  return (
    <svg viewBox="0 0 1000 1000" aria-hidden="true">
      <For each={strokes}>{(stroke) => <path d={stroke} />}</For>
    </svg>
  );
}
