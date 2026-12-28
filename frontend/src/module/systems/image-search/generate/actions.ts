// What the buttons of "Generate with AI" do (components/src/image/search/generate/actions.rs).
//
// Owns: opening and closing, asking for pictures, and saving the picked one to the user's library. Consumers:
// image-generate.tsx, image-search.tsx.
// Ownership: a task that makes pictures keeps only the generate state alive, so with the picker gone its request goes on
// and nobody sees the answer; the one that saves a picture holds the image search too, and still selects the picture.
// Cases: actions.test.ts.
import type { ImageGenerateRequest } from "../../../../contract/index";
import { sideEffectStatusCode } from "../../../../lib/side-effect-status-code";
import { trim } from "../../../../lib/trim";
import { success } from "../../../../ui/toasts/toasts";
import { addOwn, loadHolding, setSelected } from "../actions";
import type { ImageSearchState } from "../state";
import { STR_SHAPE_LABELS, STR_STYLE_LABELS, type GenerateStep, type ImageGenerateState } from "./state";

const STR_UNSUITABLE = "We can't make that one for a classroom. Try describing something else.";
const STR_DAILY_LIMIT = "You've reached the limit for making images with AI today. Try again tomorrow, or search for an image.";
const STR_UNAVAILABLE = "Making images with AI isn't available right now.";
const STR_FAILED = "That didn't work. Please try again.";
const STR_USE_FAILED = "We couldn't save that image. Try again, or make new ones.";

const STR_BACKGROUND_APPLIED = "Background applied";
const STR_IMAGE_ADDED = "Image added, and saved in My recent";
const STR_IMAGE_SAVED = "Saved in My recent. Drag it to where you want it.";

/**
 * Opens the last pictures made, if none was used. Otherwise, or after a new search, opens the description, filled in from
 * what was searched for (unless it already was, so changes to it are kept).
 */
export function openGenerate(state: ImageGenerateState, searchQuery: string): void {
  const query = trim(searchQuery);
  if (query !== "" && state.promptQuery !== query) {
    state.promptQuery = query;
    state.prompt.set(query);
    state.made.set(null);
  }
  showStep(state, state.made.get() === null ? "Describe" : "Results");
}

/** From the description back to the last pictures made, if any, and otherwise to the search. */
export function goBack(state: ImageGenerateState): void {
  showStep(state, state.step.get() === "Describe" && state.made.get() !== null ? "Results" : "Closed");
}

/** Goes to a step, dropping whatever was loading. */
export function showStep(state: ImageGenerateState, step: GenerateStep): void {
  state.loader.cancel();
  state.saving.setNeq(false);
  state.error.setNeq(null);
  state.step.setNeq(step);
}

function failureText(status: number): string {
  if (status === 422) return STR_UNSUITABLE;
  if (status === 429) return STR_DAILY_LIMIT;
  if (status === 501) return STR_UNAVAILABLE;
  return STR_FAILED;
}

export function generate(state: ImageGenerateState): void {
  const request: ImageGenerateRequest = {
    prompt: state.prompt.get(),
    style: state.style.get(),
    shape: state.shape.get(),
    transparent: state.transparent.get(),
  };
  const summary = `“${trim(request.prompt)}” · ${STR_STYLE_LABELS[request.style]} · ${STR_SHAPE_LABELS[request.shape]}`;
  showStep(state, "Drawing");
  state.loader.load(async (run, client) => {
    const { result, status } = await run(client.withAuthStatus("image.generate.Generate", {}, request));
    await run(sideEffectStatusCode(status));
    if (result.ok) {
      state.picked.setNeq(0);
      state.summary.set(summary);
      state.made.set(result.value);
      state.step.set("Results");
    } else {
      state.error.set(failureText(status));
      state.step.set("Describe");
    }
  });
}

function usedText(state: ImageGenerateState, search: ImageSearchState): string {
  if (state.mode === "background") return STR_BACKGROUND_APPLIED;
  // The card games take images only by dragging.
  return search.callbacks.onSelect === undefined ? STR_IMAGE_SAVED : STR_IMAGE_ADDED;
}

/** Saves the picked image to the user's library and selects it in the picker. */
export function usePicked(state: ImageGenerateState, search: ImageSearchState): void {
  const made = state.made.get();
  if (made === null || state.saving.replace(true)) return;
  state.error.setNeq(null);
  const option = state.picked.get();
  loadHolding(search, state.loader, async (run, client) => {
    const answer = await run(client.withAuth("image.generate.Use", { image_generation_id: made.id }, { option }));
    state.saving.set(false);
    if (!answer.ok) {
      state.error.set(STR_USE_FAILED);
      return;
    }
    state.made.set(null);
    state.step.set("Closed");
    success(usedText(state, search));
    const image = { id: answer.value.id, lib: "User", kind: "png" } as const;
    addOwn(search, image);
    // Last: selecting may close the picker, and this with it.
    setSelected(search, image);
  });
}
