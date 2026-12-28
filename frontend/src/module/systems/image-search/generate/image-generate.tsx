// "Generate with AI" in the image picker: describe a picture, then pick one of the results
// (components/src/image/search/generate/dom.rs).
//
// Owns: the form, the waiting and the results, with the old element image-generate
// (elements/src/module/_common/edit/widgets/image-search/image-generate.ts). Consumer: image-search.tsx, which shows it in
// place of the search while it is open.
// Cases: image-generate.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Match, Repeat, Show, Switch, untrack } from "solid-js";
import type { ImageGenerateResponse } from "../../../../contract/index";
import { onCapture } from "../../../../lib/listen";
import { routedOnSettled } from "../../../../lib/routed";
import { trim } from "../../../../lib/trim";
import { ButtonRect } from "../../../../ui/button-rect/button-rect";
import { FaButton } from "../../../../ui/fa-button/fa-button";
import { FaIcon } from "../../../../ui/fa-icon/fa-icon";
import { hostAttrs } from "../../../../ui/host";
import { InputSwitch } from "../../../../ui/input-switch/input-switch";
import type { ImageMode } from "../image-select";
import type { ImageSearchState } from "../state";
import { generate, goBack, showStep, usePicked } from "./actions";
import { ImageGenerateChip } from "./image-generate-chip";
import { ImageGenerateOption } from "./image-generate-option";
import styles from "./image-generate.module.css";
import { IMAGE_SHAPES, MAX_PROMPT_CHARS, OPTION_COUNT, STR_SHAPE_LABELS, STR_STYLE_LABELS, STYLES, type ImageGenerateState } from "./state";

const STR_BACK = "Back";
const STR_AI = "AI · Recraft";
const STR_STYLE = "Style";
const STR_SHAPE = "Shape";
const STR_TRANSPARENT = "Transparent background";
const STR_BACKGROUND_SIZE = "Background size · 16:9";
const STR_BACKGROUND_SIZE_HINT = "Same size as all Jigzi backgrounds";
const STR_CHECKED = "Descriptions and images are checked for classroom-safe content.";
const STR_PICK = "Pick one to use";
const STR_TOO_LONG = "That's the longest a description can be: 1,000 characters.";
const STR_SAVING = "Saving…";
const STR_CANCEL = "Cancel";
const STR_TRY_AGAIN = "Try again";
const STR_EDIT = "Edit";

type Texts = Readonly<Record<ImageMode, string>>;
const STR_TITLE: Texts = { image: "Generate image", background: "Generate background" };
const STR_DESCRIBE: Texts = { image: "Describe your image", background: "Describe your background" };
const STR_TIP: Texts = {
  image: "Tip: say what's in it, the mood and the colors.",
  background: "Tip: keep the middle calm so game pieces stand out.",
};
const STR_TRANSPARENT_HINT: Texts = { image: "Best for game pieces and stickers", background: "Off: a full scene fills the screen" };
const STR_DRAWING: Texts = {
  image: "Drawing 4 images. This usually takes 10 to 30 seconds…",
  background: "Drawing 4 backgrounds. This usually takes 10 to 30 seconds…",
};
const STR_GENERATE: Texts = { image: "Generate 4 images", background: "Generate 4 backgrounds" };
const STR_USE: Texts = { image: "Use this image", background: "Use as background" };

export interface ImageGenerateProps {
  state: ImageGenerateState;
  search: ImageSearchState;
}

export function ImageGenerate(props: ImageGenerateProps): JSX.Element {
  const state = untrack(() => props.state);
  const { mode } = state;
  const isDescribing = (): boolean => state.step.signal() === "Describe";
  const root = hostAttrs("ImageGenerate", styles["host"], () => undefined);
  // Both parts stay in the page, so the description keeps its size and the pictures are not loaded again.
  return (
    <span {...root}>
      {/* A banner to screen readers, as the old one was in its shadow root; inside the sidebar a header alone is none. */}
      <header role="banner" class={styles["header"]}>
        <FaButton icon="fa-regular fa-chevron-left" label={STR_BACK} host={{ "data-slot": "back", title: STR_BACK, style: { padding: "12px" }, ref: onCapture("click", () => goBack(state)) }} />
        <h2 class={styles["title"]}>{STR_TITLE[mode]}</h2>
        <span class={styles["badge"]}>{STR_AI}</span>
      </header>
      <Show when={state.error.signal()} keyed>
        {(error) => <ErrorText text={error} />}
      </Show>
      <div class={[styles["part"], { [styles["hidden"] ?? ""]: !isDescribing() }]}>
        <Description state={state} />
      </div>
      <div class={[styles["part"], { [styles["hidden"] ?? ""]: isDescribing() }]}>
        <Pictures state={state} />
      </div>
      <div class={styles["actions"]}>
        <Actions state={state} search={props.search} />
      </div>
      <Show when={isDescribing()}>
        <p class={[styles["hint"], styles["checked"]]}>{STR_CHECKED}</p>
      </Show>
    </span>
  );
}

function ErrorText(props: { text: string }): JSX.Element {
  let element: HTMLElement | undefined;
  routedOnSettled(() => element?.scrollIntoView(false));
  return (
    <p ref={(p) => { element = p; }} data-slot="error" role="alert">
      {props.text}
    </p>
  );
}

function Description(props: { state: ImageGenerateState }): JSX.Element {
  const state = untrack(() => props.state);
  const { mode } = state;
  let textarea: HTMLTextAreaElement | undefined;
  routedOnSettled(() => {
    if (state.step.get() === "Describe") textarea?.focus();
  });
  const onInput = (): void => {
    const prompt = textarea?.value ?? "";
    state.error.setNeq(prompt.length >= MAX_PROMPT_CHARS ? STR_TOO_LONG : null);
    state.prompt.setNeq(prompt);
  };
  return (
    <>
      <section class={styles["section"]}>
        <h3 class={styles["heading"]}>{STR_DESCRIBE[mode]}</h3>
        <textarea
          data-slot="prompt"
          rows={3}
          dir="auto"
          maxlength={MAX_PROMPT_CHARS}
          aria-label={STR_DESCRIBE[mode]}
          value={state.prompt.signal()}
          ref={[(element) => { textarea = element; }, onCapture("input", onInput)]}
        />
        <p class={styles["hint"]}>{STR_TIP[mode]}</p>
      </section>
      <section class={styles["section"]}>
        <h3 class={styles["heading"]}>{STR_STYLE}</h3>
        <div class={styles["styles"]}>
          <For each={STYLES[mode]}>
            {(style) => <ImageGenerateChip label={STR_STYLE_LABELS[style]} selected={state.style.signal() === style} host={{ ref: onCapture("click", () => state.style.setNeq(style)) }} />}
          </For>
        </div>
      </section>
      {mode === "image" ? (
        <section class={styles["section"]}>
          <h3 class={styles["heading"]}>{STR_SHAPE}</h3>
          <div class={styles["shapes"]}>
            <For each={IMAGE_SHAPES}>
              {(shape) => <ImageGenerateChip label={STR_SHAPE_LABELS[shape]} shape={shape} selected={state.shape.signal() === shape} host={{ ref: onCapture("click", () => state.shape.setNeq(shape)) }} />}
            </For>
          </div>
        </section>
      ) : (
        <div class={styles["row"]}>
          <span class={styles["screen"]} />
          <div class={styles["rowText"]}>
            <h3 class={styles["heading"]}>{STR_BACKGROUND_SIZE}</h3>
            <p class={styles["hint"]}>{STR_BACKGROUND_SIZE_HINT}</p>
          </div>
        </div>
      )}
      <div class={styles["row"]}>
        <div class={styles["rowText"]}>
          <h3 class={styles["heading"]}>{STR_TRANSPARENT}</h3>
          <p class={styles["hint"]}>{STR_TRANSPARENT_HINT[mode]}</p>
        </div>
        <InputSwitch label={STR_TRANSPARENT} enabled={state.transparent.get()} onToggle={({ value }) => state.transparent.setNeq(value)} />
      </div>
    </>
  );
}

function Pictures(props: { state: ImageGenerateState }): JSX.Element {
  const state = untrack(() => props.state);
  const { mode } = state;
  /** The pictures to show: none while others are drawn. */
  const shown = (): ImageGenerateResponse | null => (state.step.signal() === "Drawing" ? null : state.made.signal());
  return (
    <>
      <div class={[styles["row"], styles["summary"]]}>
        <bdi>{shown() === null ? trim(state.prompt.signal()) : state.summary.signal()}</bdi>
      </div>
      <p class={styles["hint"]} role="status">
        {state.step.signal() === "Drawing" ? STR_DRAWING[mode] : STR_PICK}
      </p>
      <div class={styles["options"]}>
        <Show when={shown()} keyed fallback={<Repeat count={OPTION_COUNT}>{() => <ImageGenerateOption mode={mode} />}</Repeat>}>
          {(made) => (
            <For each={made.options}>
              {(url, index) => (
                <ImageGenerateOption
                  mode={mode}
                  src={url}
                  label={`Option ${index() + 1}`}
                  selected={state.picked.signal() === index()}
                  host={{
                    ref: onCapture("click", () => {
                      if (!state.saving.get()) state.picked.setNeq(untrack(index));
                    }),
                  }}
                />
              )}
            </For>
          )}
        </Show>
      </div>
    </>
  );
}

function Actions(props: ImageGenerateProps): JSX.Element {
  const { state, search } = untrack(() => ({ state: props.state, search: props.search }));
  return (
    <Switch>
      <Match when={state.step.signal() === "Describe"}>
        <ButtonRect color="blue" size="large" disabled={trim(state.prompt.signal()) === ""} host={{ "data-slot": "main-action", ref: onCapture("click", () => generate(state)) }}>
          <FaIcon icon="fa-solid fa-sparkles" />
          {STR_GENERATE[state.mode]}
        </ButtonRect>
      </Match>
      <Match when={state.step.signal() === "Drawing"}>
        <ButtonRect color="blue" kind="outline" host={{ "data-slot": "main-action", ref: onCapture("click", () => showStep(state, "Describe")) }}>
          {STR_CANCEL}
        </ButtonRect>
      </Match>
      <Match when={state.step.signal() === "Results"}>
        <ButtonRect color="blue" size="large" disabled={state.saving.signal()} host={{ "data-slot": "main-action", ref: onCapture("click", () => usePicked(state, search)) }}>
          {state.saving.signal() ? STR_SAVING : STR_USE[state.mode]}
        </ButtonRect>
        <ButtonRect color="blue" kind="outline" disabled={state.saving.signal()} host={{ ref: onCapture("click", () => generate(state)) }}>
          {STR_TRY_AGAIN}
        </ButtonRect>
        <ButtonRect color="blue" kind="outline" disabled={state.saving.signal()} host={{ ref: onCapture("click", () => showStep(state, "Describe")) }}>
          {STR_EDIT}
        </ButtonRect>
      </Match>
    </Switch>
  );
}
