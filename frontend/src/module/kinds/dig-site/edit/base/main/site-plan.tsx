// The third step: how big the site is and how much a round hides, beside a drawing of one such round.
//
// Consumers: ./main.tsx. Cases: ../../editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import { DIG_SITE_GRID_SIZE, DIG_SITE_MAX_PER_ROUND, DIG_SITE_POINTS_EACH, digSiteHiddenCount } from "../../../../../../lib/module-body/dig-site";
import { ArtifactPicture } from "../../../common/artifact-picture";
import { hiddenCount, updateSettings, type Base } from "../state";
import styles from "./main.module.css";
import { UnfinishedNote } from "./unfinished-note";

const STR_TITLE = "Set up the dig";
const STR_GRID = "Size of the site";
const STR_HIDDEN = "Artifacts hidden in each round";
const STR_FEWER = "Fewer";
const STR_MORE = "More";
const STR_ALL = "Every round uses the whole set.";
const STR_FULL = "There are no empty squares, so every square holds something.";
const STR_ADD_MORE = "To hide more, add artifacts to your set.";
const STR_MOST = `${DIG_SITE_MAX_PER_ROUND} is the most in a round.`;
const STR_ONE_ROUND = "One possible round";

const GRID_SIZES = Array.from({ length: DIG_SITE_GRID_SIZE.max - DIG_SITE_GRID_SIZE.min + 1 }, (_, at) => DIG_SITE_GRID_SIZE.min + at);

const squaresOf = (size: number): readonly number[] => Array.from({ length: size ** 2 }, (_, square) => square);

/** The squares in an order that looks random and is always the same, so that the drawing changes no more than the settings do. */
const scattered = (size: number): readonly number[] => {
  const rank = (square: number): number => (square * 7 + 3) % 17;
  return squaresOf(size).toSorted((a, b) => rank(a) - rank(b));
};

export function SitePlan(props: { readonly base: Base }): JSX.Element {
  const base = untrack(() => props.base);
  const size = (): number => base.playSettings.signal().grid_size;
  const setSize = (): number => base.artifacts.signal().length;
  const hidden = (): number => hiddenCount(base);
  const most = (): number => digSiteHiddenCount({ ...base.playSettings.signal(), artifacts_per_round: DIG_SITE_MAX_PER_ROUND }, setSize());
  const step = (by: -1 | 1): void => {
    const next = untrack(hidden) + by;
    if (next >= 1 && next <= untrack(most)) updateSettings(base, { artifacts_per_round: next });
  };
  const emptyText = (): string => {
    const empty = size() ** 2 - hidden();
    return empty === 0 ? STR_FULL : `${empty} of the ${size() ** 2} squares ${empty === 1 ? "is" : "are"} empty.`;
  };
  const limitText = (): string => (hidden() < most() ? "" : hidden() === DIG_SITE_MAX_PER_ROUND ? STR_MOST : hidden() === setSize() ? STR_ADD_MORE : "");
  const inSquare = (square: number) => base.artifacts.signal()[scattered(size()).slice(0, hidden()).indexOf(square)];
  return (
    <>
      <h2 class={styles["title"]}>{STR_TITLE}</h2>
      <UnfinishedNote base={base} />
      <div class={styles["plan"]}>
        <div class={styles["choices"]}>
          <section aria-label={STR_GRID}>
            <h3 class={styles["heading"]}>{STR_GRID}</h3>
            <div class={styles["sizes"]}>
              <For each={GRID_SIZES}>
                {(each) => (
                  <button
                    type="button"
                    class={styles["size"]}
                    aria-pressed={size() === each ? "true" : "false"}
                    data-testid="digSite.gridSize"
                    onClick={() => {
                      if (base.playSettings.get().grid_size !== each) updateSettings(base, { grid_size: each });
                    }}
                  >
                    <span class={styles["sizeDrawing"]} style={{ "grid-template-columns": `repeat(${each}, 1fr)` }}>
                      <For each={squaresOf(each)}>{() => <span />}</For>
                    </span>
                    {`${each} × ${each}`}
                  </button>
                )}
              </For>
            </div>
          </section>
          <section aria-label={STR_HIDDEN}>
            <h3 class={styles["heading"]}>{STR_HIDDEN}</h3>
            <div class={styles["stepper"]}>
              <button type="button" aria-label={STR_FEWER} aria-disabled={hidden() <= 1 ? "true" : "false"} data-testid="digSite.fewer" onClick={() => step(-1)}>
                −
              </button>
              <output data-testid="digSite.hidden">{String(hidden())}</output>
              <button type="button" aria-label={STR_MORE} aria-disabled={hidden() >= most() ? "true" : "false"} data-testid="digSite.more" onClick={() => step(1)}>
                +
              </button>
            </div>
            <p class={styles["text"]}>{hidden() === setSize() ? STR_ALL : `Each round picks ${hidden()} of your ${setSize()} artifacts at random.`}</p>
            <p class={styles["text"]}>{`${emptyText()} A full round is ${hidden() * DIG_SITE_POINTS_EACH} points.`}</p>
            <Show when={limitText()}>{(text) => <p class={styles["text"]}>{text()}</p>}</Show>
          </section>
        </div>
        <figure class={styles["sample"]}>
          <div class={styles["site"]} style={{ "grid-template-columns": `repeat(${size()}, 1fr)` }} aria-hidden="true">
            <For each={squaresOf(size())}>
              {(square) => (
                <span class={styles["square"]}>
                  <Show when={inSquare(square)}>{(artifact) => <ArtifactPicture artifact={artifact()} class={styles["buried"]} />}</Show>
                </span>
              )}
            </For>
          </div>
          <figcaption>{STR_ONE_ROUND}</figcaption>
        </figure>
      </div>
    </>
  );
}
