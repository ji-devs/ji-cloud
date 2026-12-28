// Loading and saving the settings of "Generate with AI"
// (frontend/apps/crates/entry/admin/src/image_generation/actions.rs).
// Consumers: image-generation.tsx. Cases: image-generation.test.tsx.
import type { ImageGenerationSettingsResponse, UpdateImageGenerationSettingsRequest } from "../../../contract/index";
import { createAsyncLoader } from "../../../lib/async-loader";
import { fetchErrorMessage, success } from "../../../ui/toasts/toasts";
import { parseLimit } from "../limit-field";
import { whole } from "../whole-answer";
import type { ImageGenerationState } from "./state";

const STR_LOAD_FAILED = "Couldn't load the settings: ";
const STR_SAVE_FAILED = "Couldn't save the settings: ";
const STR_SAVED = "Settings saved";

/** MAX_IMAGE_GENERATION_LIMIT (shared/rust/src/domain/admin.rs). */
const MAX_LIMIT = 10_000;

const isSettings = ({ model, maxPerDay, maxTotalDollars, dayCostMicroUsd, recentCount, recentCostMicroUsd }: Partial<ImageGenerationSettingsResponse>): boolean =>
  typeof model === "string" &&
  (maxPerDay === null || typeof maxPerDay === "number") &&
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
  state.maxPerDay.set(settings.maxPerDay === null ? "" : String(settings.maxPerDay));
  state.maxTotalDollars.set(String(settings.maxTotalDollars));
  state.loaded.set(settings);
}

/** The limits typed, or null if a part of them can't be saved. */
export function typedLimits(state: ImageGenerationState): Pick<ImageGenerationSettingsResponse, "maxPerDay" | "maxTotalDollars"> | null {
  const isUnlimited = state.maxPerDay.signal().trim() === "";
  const maxPerDay = parseLimit(state.maxPerDay.signal(), MAX_LIMIT);
  const maxTotalDollars = parseLimit(state.maxTotalDollars.signal(), MAX_LIMIT);
  return (maxPerDay === null && !isUnlimited) || maxTotalDollars === null ? null : { maxPerDay, maxTotalDollars };
}

export function save(state: ImageGenerationState): void {
  const limits = typedLimits(state);
  if (limits === null) return;
  const request: UpdateImageGenerationSettingsRequest = { model: state.model.get(), ...limits };
  if (state.saving.replace(true)) return;
  state.error.set(null);
  createAsyncLoader().load(async (run, client) => {
    const answer = whole(await run(client.withAuth("admin.UpdateImageGenerationSettings", {}, request)), isSettings);
    if (answer.ok) {
      applyResponse(state, answer.value);
      success(STR_SAVED);
    } else {
      state.error.set(STR_SAVE_FAILED + fetchErrorMessage(answer.error));
    }
    state.saving.set(false);
  });
}
