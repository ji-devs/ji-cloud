// The Recraft models an admin can choose between, and what each costs
// (frontend/apps/crates/entry/admin/src/image_generation/dom.rs:23-52, shared/rust/src/domain/image/generate.rs:125-148).
// Consumers: image-generation.tsx. Cases: image-generation.test.tsx.
import type { ImageGenerationModel } from "../../../contract/index";
import { formatUsd } from "../search-settings/numbers";

export interface ModelChoice {
  readonly model: ImageGenerationModel;
  readonly name: string;
  readonly hint: string;
  /** price_micro_usd: of one picture, in micro-dollars. */
  readonly priceMicroUsd: number;
}

export const MODELS: readonly ModelChoice[] = [
  { model: "Fast", name: "Fast (V4.1 Flash)", hint: "Quickest and cheapest, with less detail", priceMicroUsd: 7_000 },
  { model: "Standard", name: "Standard (V4.1)", hint: "Good quality at the size Jigzi shows images", priceMicroUsd: 35_000 },
  { model: "Pro", name: "Pro (V4.1 Pro)", hint: "The most detail, at twice the size Jigzi needs", priceMicroUsd: 210_000 },
];

/** GENERATE_OPTION_COUNT (shared/rust/src/domain/image/generate.rs:16): the pictures made each time. */
export const PICTURES_EACH_TIME = 4;

export function dollars(microUsd: number): string {
  return formatUsd(microUsd / 1_000_000);
}

export function hintOf({ hint, priceMicroUsd }: ModelChoice): string {
  return `${hint}. About ${dollars(priceMicroUsd * PICTURES_EACH_TIME)} each time.`;
}
