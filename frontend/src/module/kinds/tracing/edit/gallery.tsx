// ?debug=gallery: every glyph of every built-in set, with its lanes, numbered starts and arrows, to check the stroke data at a
// glance. ?set=english_upper shows one set.
//
// Owns: entry/module/tracing/edit/src/gallery.rs. Consumers: router.tsx. Cases: gallery.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import { getParam } from "../../../../lib/routes";
import { GLYPH_SETS, isRtl } from "../../../systems/tracing/glyphs";
import { TracingBoard } from "../components/tracing-board";
import styles from "./gallery.module.css";
import { STR_GALLERY_TITLE } from "./strings";

const GLYPH_SIZE = 176;

export function Gallery(): JSX.Element {
  const only = getParam("set");
  return (
    <main class={styles["gallery"]}>
      <h1>{STR_GALLERY_TITLE}</h1>
      <For each={GLYPH_SETS.filter(({ glyphSet }) => only === null || glyphSet.set === only)}>
        {({ title, glyphSet }) => (
          <section>
            <h2>{title}</h2>
            <div class={styles["grid"]} dir={isRtl(glyphSet) ? "rtl" : "ltr"}>
              <For each={glyphSet.glyphs}>
                {(glyph) => (
                  <figure class={styles["glyph"]}>
                    <TracingBoard
                      size={GLYPH_SIZE}
                      strokes={glyph.strokes}
                      laneWidth={glyph.lane_width}
                      starts
                      arrows
                      label={`${title} ${glyph.label}`}
                      host={{ class: styles["board"] }}
                    />
                    <figcaption>{glyph.label}</figcaption>
                  </figure>
                )}
              </For>
            </div>
          </section>
        )}
      </For>
    </main>
  );
}
