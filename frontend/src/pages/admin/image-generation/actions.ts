// Loading and saving the settings of "Generate with AI"
// (frontend/apps/crates/entry/admin/src/image_generation/actions.rs).
// Consumers: image-generation.tsx. Cases: image-generation.test.tsx.
import type { ImageGenerationSettingsResponse } from "../../../contract/index";
import { createAsyncLoader } from "../../../lib/async-loader";
import { fetchErrorMessage, success } from "../../../ui/toasts/toasts";
import { whole } from "../whole-answer";
import type { ImageGenerationState } from "./state";

const STR_LOAD_FAILED = "Couldn't load the settings: ";
const STR_SAVE_FAILED = "Couldn't save the settings: ";
const STR_SAVED = "Settings saved";

const isSettings = ({ model, maxTotalDollars, dayCostMicroUsd, recentCount, recentCostMicroUsd }: Partial<ImageGenerationSettingsResponse>): boolean =>
  typeof model === "string" &&
  [maxTotalDollars, dayCostMicroUsd, recentCount, recentCostMicroUsd].every((value) => typeof value === "number");

export function load(state: ImageGenerationState): void {
  createAsyncLoader().load(async (run, client) => {
    const answer = whole(await run(client.withAuth("admin.GetImageGenerationSettings", {})), isSettings);
    if (answer.ok) applyResponse(state, answer.value);
    else state.error.set(STR_LOAD_FAILED + fetchErrorMessage(answer.error));
  });
}

function applyResponse(state: ImageGenerationState, settings: ImageGenerationSettingsResponse): void {
  state.model.set(settings.model);
  state.loaded.set(settings);
}

export function save(state: ImageGenerationState): void {
  if (state.saving.replace(true)) return;
  state.error.set(null);
  createAsyncLoader().load(async (run, client) => {
    const answer = whole(await run(client.withAuth("admin.UpdateImageGenerationSettings", {}, { model: state.model.get() })), isSettings);
    if (answer.ok) {
      applyResponse(state, answer.value);
      success(STR_SAVED);
    } else {
      state.error.set(STR_SAVE_FAILED + fetchErrorMessage(answer.error));
    }
    state.saving.set(false);
  });
}
