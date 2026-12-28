// The admin page "AI images": which model draws the pictures of "Generate with AI", how often a day, and what they cost
// (frontend/apps/crates/entry/admin/src/image_generation/dom.rs). It has the look of the search settings.
//
// Consumers: pages/admin/router. Cases: image-generation.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import { onCapture } from "../../../lib/listen";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { LimitField, STR_NO_LIMIT } from "../limit-field";
import { formatCount } from "../search-settings/numbers";
import page from "../search-settings/search-settings.module.css";
import { load, save, typedLimits } from "./actions";
import styles from "./image-generation.module.css";
import { dollars, hintOf, MODELS, PICTURES_EACH_TIME } from "./models";
import { createImageGenerationState, type ImageGenerationState } from "./state";

const STR_TITLE = "AI images";
const STR_INTRO = 'Creators can make their own images and backgrounds with "Generate with AI" in the image picker. Each time, they get 4 images to choose from.';
const STR_MODEL_HEADING = "Recraft model";
const STR_LIMITS_HEADING = "Daily limits";
const STR_LIMITS_HINT = "These limits count the last 24 hours. Admins have no limits, except through an AI app.";
const STR_TIMES = "Times per person";
const STR_TIMES_HINT = `Each time makes ${String(PICTURES_EACH_TIME)} images, so 25 times is ${String(25 * PICTURES_EACH_TIME)} images. Leave empty for no limit.`;
const STR_BUDGET = "Cost of everybody's images, in dollars";
const STR_SPENT = "Spent in the last 24 hours: about ";
const STR_BAD_LIMIT = "Use whole numbers, up to 10,000.";
const STR_USE_HEADING = "Last 30 days";
const STR_USE_HINT = "Recraft's charges for these images, not including the safety checks.";
const STR_TIMES_USED = "Times used";
const STR_COST = "Cost";
const STR_SAVE = "Save";
const STR_SAVING = "Saving…";
const STR_LOADING = "Loading…";

export function ImageGenerationPage(): JSX.Element {
  const state = createImageGenerationState();
  load(state);
  return (
    <div data-component="ImageGenerationPage">
      <div class={page["main"]}>
        <h1 class={page["title"]}>{STR_TITLE}</h1>
        <p class={page["text"]}>{STR_INTRO}</p>
        <Show when={state.loaded.signal() !== null} fallback={<Show when={state.error.signal() === null}><p class={page["text"]}>{STR_LOADING}</p></Show>}>
          <SettingsForm state={state} />
        </Show>
        <Show when={state.error.signal()} keyed>
          {(error) => (
            <p class={[page["text"], page["error"]]} role="alert">
              {error}
            </p>
          )}
        </Show>
      </div>
    </div>
  );
}

function SettingsForm(props: { state: ImageGenerationState }): JSX.Element {
  const state = untrack(() => props.state);
  const times = (): string => {
    const loaded = state.loaded.signal();
    return loaded === null ? "" : formatCount(loaded.recentCount);
  };
  const cost = (): string => {
    const loaded = state.loaded.signal();
    return loaded === null ? "" : dollars(loaded.recentCostMicroUsd);
  };
  const spentToday = (): string => {
    const loaded = state.loaded.signal();
    return loaded === null ? "" : dollars(loaded.dayCostMicroUsd);
  };
  const isBadLimit = (): boolean => typedLimits(state) === null;
  return (
    <div style={{ display: "contents" }}>
      <section class={page["section"]}>
        <h2 class={page["heading"]}>{STR_MODEL_HEADING}</h2>
        <For each={MODELS}>
          {(choice) => (
            <label class={styles["model"]}>
              <input type="radio" name="model" checked={state.model.signal() === choice.model} ref={onCapture("change", () => state.model.setNeq(choice.model))} />
              <span class={styles["name"]}>{choice.name}</span>
              <span class={[page["hint"], styles["hint"]]}>{hintOf(choice)}</span>
            </label>
          )}
        </For>
      </section>
      <section class={page["section"]}>
        <h2 class={page["heading"]}>{STR_LIMITS_HEADING}</h2>
        <p class={[page["text"], page["hint"]]}>{STR_LIMITS_HINT}</p>
        <LimitField label={STR_TIMES} value={state.maxPerDay} placeholder={STR_NO_LIMIT} />
        <p class={[page["text"], page["hint"]]}>{STR_TIMES_HINT}</p>
        <LimitField label={STR_BUDGET} value={state.maxTotalDollars} />
        <p class={[page["text"], page["hint"]]}>{STR_SPENT + spentToday()}</p>
        <Show when={isBadLimit()}>
          <p class={[page["text"], page["error"]]}>{STR_BAD_LIMIT}</p>
        </Show>
      </section>
      <ButtonRect kind="filled" color="blue" disabled={state.saving.signal() || isBadLimit()} host={{ class: styles["save"], ref: onCapture("click", () => save(state)) }}>
        {state.saving.signal() ? STR_SAVING : STR_SAVE}
      </ButtonRect>
      <section class={page["section"]}>
        <h2 class={page["heading"]}>{STR_USE_HEADING}</h2>
        <dl class={page["stats"]}>
          <dt class={page["statName"]}>{STR_TIMES_USED}</dt>
          <dd class={page["statValue"]}>{times()}</dd>
          <dt class={page["statName"]}>{STR_COST}</dt>
          <dd class={page["statValue"]}>{cost()}</dd>
        </dl>
        <p class={[page["text"], page["hint"]]}>{STR_USE_HINT}</p>
      </section>
    </div>
  );
}
