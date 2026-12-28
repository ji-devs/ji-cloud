// The settings of "Generate with AI" in the image picker, as the admin page shows them
// (frontend/apps/crates/entry/admin/src/image_generation/state.rs).
// Consumers: image-generation.tsx and actions.ts. Cases: image-generation.test.tsx.
import type { ImageGenerationModel, ImageGenerationSettingsResponse } from "../../../contract/index";
import { createMutable, type Mutable } from "../../../lib/mutable";

export interface ImageGenerationState {
  /** As last returned by the server; null until loaded. */
  readonly loaded: Mutable<ImageGenerationSettingsResponse | null>;
  /** Of a load or a save. */
  readonly error: Mutable<string | null>;
  readonly saving: Mutable<boolean>;
  /** The model chosen in the form. */
  readonly model: Mutable<ImageGenerationModel>;
  /** How often a day, as typed; empty for no limit. */
  readonly maxPerDay: Mutable<string>;
  /** The dollars a day for everybody, as typed. */
  readonly maxTotalDollars: Mutable<string>;
}

export function createImageGenerationState(): ImageGenerationState {
  return {
    loaded: createMutable<ImageGenerationSettingsResponse | null>(null),
    error: createMutable<string | null>(null),
    saving: createMutable(false),
    model: createMutable<ImageGenerationModel>("Standard"),
    maxPerDay: createMutable(""),
    maxTotalDollars: createMutable(""),
  };
}
